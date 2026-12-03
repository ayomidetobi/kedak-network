<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import { useToast } from 'primevue/usetoast'
import BrandMark from '../components/BrandMark.vue'
import NoticePanel from '../components/NoticePanel.vue'
import TextLink from '../components/TextLink.vue'
import MarketingFaq from '../marketing/components/MarketingFaq.vue'
import SectionHeading from '../marketing/components/SectionHeading.vue'
import GiftBundleCard from '../marketing/gift/GiftBundleCard.vue'
import GiftCardVisual from '../marketing/gift/GiftCardVisual.vue'
import GiveConnectChooser from '../marketing/gift/GiveConnectChooser.vue'
import { giftPlanLabel, isGiftCode, normaliseGiftCode, planName } from '../marketing/gift/gift'
import type { FaqItem } from '../marketing/types'
import { useShopCart } from '../modules/shop/cart'
import {
  useGiftCodePreview,
  useGiftingSettings,
  useProducts,
  useRedeemGift,
} from '../modules/shop/queries'
import { GIFT_ERROR_COPY, giftErrorCopy } from '../modules/shop/services/gifting'
import type { GiftRedemption, Product } from '../modules/shop/types'
import { errorMessage, NotFoundError } from '../services/errors'
import { useAuthStore } from '../stores/auth'
import { formatDate } from '../utils/format'

/**
 * Public Gift page (/gift). Leads with "Give Kedak Connect" (phase 4: Pro/Team gift subscriptions
 * from GET /gifting `offers`, hidden when there are none; Continue -> /gift/checkout). Then, on
 * the shop's real data: gift bundles, only when there are some (published products with
 * `proMonths` > 0, priced in the store currency by the API), the gift option at checkout (only
 * mentioned as available when GET /gifting has it on), how it works, redeeming a Pro gift code
 * and the FAQ. Redeem: a complete code is previewed (GET /connect/gifts/{code}); signed in it is
 * redeemed (POST /connect/gifts/redeem); signed out, log in or sign up keeps the code
 * (/login?redirect=/gift?code=…).
 */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const auth = useAuthStore()
const cart = useShopCart()

// --- Data -----------------------------------------------------------------------------------------

const productsQuery = useProducts()
const bundles = computed(() =>
  (productsQuery.data.value ?? []).filter((product) => (product.proMonths ?? 0) > 0),
)
const bundlesError = computed(() =>
  productsQuery.isError.value
    ? errorMessage(productsQuery.error.value, 'Gift bundles couldn’t load.')
    : '',
)
const gifting = useGiftingSettings()
/** Gift subscriptions (phase 4): active offers, in display order. */
const offers = computed(() => gifting.data.value?.offers ?? [])
const offersLoading = computed(() => gifting.isPending.value)
const hasOffers = computed(() => offers.value.length > 0)
const hasTeamOffers = computed(() => offers.value.some((offer) => offer.plan === 'team'))
/** The bundles section only renders while loading or when there are bundles. */
const showBundles = computed(
  () => productsQuery.isPending.value || bundles.value.length > 0 || Boolean(bundlesError.value),
)
const giftingOn = computed(() => gifting.data.value?.giftingEnabled === true)
const giftingOff = computed(() => gifting.data.value?.giftingEnabled === false)
const validMonths = computed(() => gifting.data.value?.giftCodeValidMonths ?? null)

function addToCart(product: Product) {
  const added = cart.add({
    slug: product.slug,
    name: product.name,
    imageUrl: product.images[0]?.url ?? null,
    type: product.personalisation,
    personalisation: null,
    logo: null,
    quantity: 1,
    unitPrice: product.price,
  })
  if (!added) {
    toast.add({
      severity: 'warn',
      summary: 'Your cart is full',
      detail: 'Check out or remove something first.',
      life: 4000,
    })
    return
  }
  toast.add({ severity: 'success', summary: `${product.name} added to your cart`, life: 2400 })
  void router.push({ name: 'shop-cart' })
}

// --- Redeem ---------------------------------------------------------------------------------------

const redeemRef = ref<HTMLElement | null>(null)
const initialCode = typeof route.query.code === 'string' ? normaliseGiftCode(route.query.code) : ''
const code = ref(initialCode)
const touched = ref(Boolean(initialCode))
const complete = computed(() => isGiftCode(code.value))
const formatError = computed(() =>
  touched.value && code.value && !complete.value
    ? 'Gift codes look like KDG-AB23-CD45: KDG, then two groups of four letters and numbers.'
    : '',
)

const preview = useGiftCodePreview(() => (complete.value ? code.value : null))
const previewData = computed(() => (complete.value ? (preview.data.value ?? null) : null))
const previewChecking = computed(
  () => complete.value && preview.isFetching.value && !previewData.value,
)
const previewError = computed(() => {
  if (!complete.value || !preview.isError.value) return ''
  const error = preview.error.value
  if (error instanceof NotFoundError) return GIFT_ERROR_COPY.gift_not_found!
  return giftErrorCopy(error) || errorMessage(error, 'We couldn’t check that code.')
})
const STATUS_COPY: Record<string, { title: string; text: string }> = {
  redeemed: {
    title: 'This code has already been redeemed',
    text: 'Each code works once. If it was meant for you, ask the person who gave it to you.',
  },
  void: {
    title: 'This code is no longer valid',
    text: 'The order it came with was cancelled or refunded. Ask the person who gave it to you.',
  },
  expired: {
    title: 'This code has expired',
    text: 'Gift codes can be redeemed until their expiry date.',
  },
}
const unusable = computed(() =>
  previewData.value && previewData.value.status !== 'issued'
    ? (STATUS_COPY[previewData.value.status] ?? {
        title: 'This code can’t be redeemed',
        text: '',
      })
    : null,
)
const redeemable = computed(() => previewData.value?.status === 'issued')
/** "12 months of Kedak Connect Team · 5 seats" (codes without `plan` are Pro). */
const previewLabel = computed(() =>
  previewData.value
    ? giftPlanLabel(previewData.value.plan, previewData.value.proMonths, previewData.value.seats)
    : '',
)
const previewIsTeam = computed(() => previewData.value?.plan === 'team')

const redeem = useRedeemGift()
const redeemed = ref<GiftRedemption | null>(null)
const redeemError = ref('')

function onCodeInput(value: string | undefined) {
  code.value = normaliseGiftCode(value ?? '')
  redeemError.value = ''
  redeem.reset()
}

/** Where to come back after signing in or up: this page, with the code. */
const returnPath = computed(
  () =>
    router.resolve({ name: 'gift', query: complete.value ? { code: code.value } : {} }).fullPath,
)

async function submit() {
  touched.value = true
  if (!complete.value) return
  if (!auth.isSignedIn) {
    if (preview.isError.value) void preview.refetch()
    return
  }
  if (!redeemable.value) return
  redeemError.value = ''
  try {
    redeemed.value = await redeem.mutateAsync(code.value)
    if (route.query.code) void router.replace({ query: {}, hash: '#redeem' })
  } catch (error) {
    redeemError.value =
      giftErrorCopy(error) ||
      errorMessage(error, 'The code couldn’t be redeemed. Please try again.')
    void preview.refetch()
  }
}

/** Success copy: Pro until …, or "{team} is on Team until …". */
const redeemedTitle = computed(() => {
  const value = redeemed.value
  if (!value) return ''
  if (value.plan === 'team')
    return `${value.teamName || 'Your team'} is on Team until ${formatDate(value.proEndsAt)}.`
  return `Pro is active until ${formatDate(value.proEndsAt)}.`
})

function redeemAnother() {
  redeemed.value = null
  code.value = ''
  touched.value = false
  redeem.reset()
  void nextTick(() => document.getElementById('gift-code')?.focus())
}

// Opened for redeeming (?code= after sign-in, or #redeem): scroll there once the sections above
// (gift chooser, bundles) have rendered, so the section doesn't move away as they load.
let scrollPending = Boolean(initialCode) || route.hash === '#redeem'
function scrollToRedeem() {
  if (!scrollPending || productsQuery.isPending.value || gifting.isPending.value) return
  scrollPending = false
  void nextTick(() =>
    requestAnimationFrame(() => redeemRef.value?.scrollIntoView({ block: 'start' })),
  )
}
onMounted(scrollToRedeem)
watch(() => productsQuery.isPending.value || gifting.isPending.value, scrollToRedeem)
// Back from checkout to change the gift (#give): scroll there once the offers have loaded.
watch(
  () => gifting.isPending.value,
  (pending) => {
    if (pending || route.hash !== '#give') return
    void nextTick(() =>
      requestAnimationFrame(() =>
        document.getElementById('give')?.scrollIntoView({ block: 'start' }),
      ),
    )
  },
  { immediate: true },
)
watch(
  () => route.query.code,
  (value) => {
    if (typeof value === 'string' && normaliseGiftCode(value) !== code.value) {
      code.value = normaliseGiftCode(value)
      touched.value = true
    }
  },
)

// --- Content --------------------------------------------------------------------------------------

const steps = computed(() => [
  {
    icon: 'pi pi-shopping-bag',
    title: 'Choose',
    text: hasOffers.value
      ? 'Pick Pro or Team and how long, or a card bundle from the shop.'
      : 'Pick a gift bundle, or anything in the shop and tick “This order is a gift” at checkout.',
  },
  {
    icon: hasOffers.value ? 'pi pi-envelope' : 'pi pi-truck',
    title: hasOffers.value
      ? 'We send it with your message'
      : 'We ship it to them with your message',
    text: hasOffers.value
      ? 'Subscriptions arrive by email as soon as you pay. Cards ship with tracked delivery, prices left out.'
      : 'Tracked delivery to their address, with your note and the prices left out if you like.',
  },
  {
    icon: 'pi pi-bolt',
    title: 'They redeem the code',
    text: 'They enter the code on this page (or press the button in the email) and their plan starts that day.',
  },
])

const faq = computed<FaqItem[]>(() => [
  {
    question: 'How long is a gift code valid?',
    answer: validMonths.value
      ? `A code can be redeemed for ${validMonths.value} month${validMonths.value === 1 ? '' : 's'} from the day it is issued. Its expiry date is shown on your order.`
      : 'Each code has an expiry date, shown on your order next to the code.',
  },
  {
    question: 'When does the plan start?',
    answer:
      'On the day the code is redeemed, not the day you buy it. It runs for the months you chose, and nothing renews when it ends.',
  },
  {
    question: 'What if they already have Pro?',
    answer:
      'Gifts stack: a second gift code starts when the first one ends. If they already pay for Pro or Team, their subscription stays as it is.',
  },
  {
    question: 'Do they need a card to redeem it?',
    answer:
      'No. They only need a free Kedak Connect account. There is no card to enter and nothing renews when the gift ends.',
  },
  {
    question: 'Do I need an account to buy one?',
    answer:
      'Not for a Pro or Team gift: pay with your name and email and we send you the receipt. Card bundles and other shop items need a free account.',
  },
  {
    question: 'Where do I find the codes?',
    answer:
      'Pro and Team gifts are emailed straight to them, and the code is on your order page too, with a button to resend the email. Bundle codes are on your order page and in your receipt.',
  },
  {
    question: 'How does a Team gift work?',
    answer: hasTeamOffers.value
      ? 'They become the owner of a team on the Team plan, with the seats you chose, and invite their people. If they already own a team, it gets the gift. Someone who is a member of another team redeems with a different account.'
      : 'Team gifts aren’t on sale right now. For a whole team, see how Kedak Connect works for teams.',
  },
])
</script>

<template>
  <main class="mk-page gf-page">
    <section class="mk-hero gf-hero" aria-labelledby="gift-title">
      <div class="mk-hero-copy">
        <p class="mk-kicker">
          <span class="mk-kicker-dot" aria-hidden="true"></span>
          Gifts from Kedak
        </p>
        <h1 id="gift-title" class="mk-hero-title">Give Kedak Connect.</h1>
        <p class="mk-hero-intro">
          Months of Kedak Connect Pro for one person, or the Team plan for a whole team. We email
          your gift today, and it starts the day they redeem it. Or send a Kedak card with Pro
          included.
        </p>
        <div class="mk-actions">
          <Button
            v-if="hasOffers || offersLoading"
            as="a"
            href="#give"
            class="kedak-action mk-cta-button"
            label="Choose a gift"
          />
          <Button
            v-else
            as="router-link"
            :to="bundles.length ? { name: 'gift', hash: '#bundles' } : { name: 'shop' }"
            class="kedak-action mk-cta-button"
            :label="bundles.length ? 'See gift bundles' : 'Browse the shop'"
          />
          <TextLink :to="{ name: 'gift', hash: '#redeem' }">Redeem a gift code</TextLink>
        </div>
        <ul class="mk-trust" aria-label="Good to know">
          <li><i class="pi pi-check" aria-hidden="true"></i> Emailed with your message</li>
          <li><i class="pi pi-check" aria-hidden="true"></i> No account needed to buy</li>
          <li><i class="pi pi-check" aria-hidden="true"></i> Starts when they redeem it</li>
        </ul>
      </div>
      <div class="gf-hero-art"><GiftCardVisual /></div>
    </section>

    <GiveConnectChooser
      v-if="offersLoading || hasOffers"
      :offers="offers"
      :loading="offersLoading"
    />

    <section v-if="showBundles" id="bundles" class="mk-section" aria-labelledby="bundles-title">
      <SectionHeading
        id="bundles-title"
        eyebrow="GIFT BUNDLES"
        title="A card, with Pro included."
        intro="Kedak products that come with Kedak Connect Pro. You get one Pro code for each bundle, ready to pass on."
        center
      />
      <NoticePanel v-if="bundlesError" tone="warning" title="Gift bundles couldn’t load">
        <p>{{ bundlesError }}</p>
        <template #actions>
          <Button
            class="kedak-action"
            icon="pi pi-refresh"
            label="Try again"
            @click="productsQuery.refetch()"
          />
        </template>
      </NoticePanel>
      <div v-else-if="productsQuery.isPending.value" class="gf-options" aria-busy="true">
        <GiftBundleCard v-for="index in 3" :key="index" loading />
      </div>
      <div v-else class="gf-options" :class="`has-${Math.min(bundles.length, 3)}`">
        <GiftBundleCard
          v-for="(product, index) in bundles"
          :key="product.slug"
          :product="product"
          :featured="bundles.length > 1 && index === 0"
          @add="addToCart"
        />
      </div>
    </section>

    <section id="gift-anything" class="mk-section gf-anything" aria-labelledby="anything-title">
      <div>
        <SectionHeading
          id="anything-title"
          eyebrow="GIFT ANYTHING"
          title="Anything in the shop can be a gift."
          intro="Tick “This order is a gift” at checkout and we send it straight to them."
        />
        <div class="mk-actions">
          <Button
            as="router-link"
            :to="{ name: 'shop' }"
            class="kedak-action mk-cta-button"
            label="Browse the shop"
          />
          <TextLink :to="{ name: 'gift', hash: '#how' }">How it works</TextLink>
        </div>
      </div>
      <div class="gf-anything-panel">
        <ul class="mk-checks">
          <li>
            <i class="pi pi-check" aria-hidden="true"></i>
            <span>Their name and address, with tracked delivery</span>
          </li>
          <li>
            <i class="pi pi-check" aria-hidden="true"></i>
            <span>Your message, up to 300 characters</span>
          </li>
          <li>
            <i class="pi pi-check" aria-hidden="true"></i>
            <span>Prices hidden in the parcel (on unless you turn it off)</span>
          </li>
          <li>
            <i class="pi pi-check" aria-hidden="true"></i>
            <span>Add their email and we let them know once, when it ships</span>
          </li>
        </ul>
        <p v-if="giftingOff" class="settings-note gf-paused">
          <i class="pi pi-info-circle" aria-hidden="true"></i>
          <span
            >The gift option at checkout is paused right now. Gift bundles are still on sale: order
            one for yourself and pass the Pro code on.</span
          >
        </p>
        <p v-else-if="giftingOn" class="gf-fineprint">
          Your receipt and order page stay with you; the parcel carries no invoice.
        </p>
      </div>
    </section>

    <section id="how" class="mk-section" aria-labelledby="how-title">
      <SectionHeading
        id="how-title"
        eyebrow="HOW IT WORKS"
        title="Simple to give. Easy to enjoy."
        center
      />
      <ol class="mk-steps gf-steps">
        <li v-for="(step, index) in steps" :key="step.title" class="mk-step gf-step">
          <span class="mk-icon-tile" aria-hidden="true"><i :class="step.icon"></i></span>
          <span class="mk-step-number">Step {{ index + 1 }}</span>
          <h3>{{ step.title }}</h3>
          <p>{{ step.text }}</p>
        </li>
      </ol>
    </section>

    <section
      id="redeem"
      ref="redeemRef"
      class="mk-section gf-redeem"
      aria-labelledby="redeem-title"
    >
      <SectionHeading
        id="redeem-title"
        eyebrow="REDEEM A GIFT"
        title="Got a gift code?"
        intro="Enter the code from your email or gift box. Pro or Team starts the day you redeem it, and no card is needed."
      />

      <NoticePanel v-if="redeemed" icon="pi pi-check-circle" :title="redeemedTitle">
        <p v-if="redeemed.plan === 'team'">
          {{ giftPlanLabel('team', redeemed.proMonths, redeemed.seats) }} from {{ redeemed.code }}.
          You own the team: invite your people from the Team page.
        </p>
        <p v-else>
          {{ giftPlanLabel('pro', redeemed.proMonths) }} from {{ redeemed.code }}
          {{ redeemed.proMonths === 1 ? 'is' : 'are' }} now on your account. Enjoy it.
        </p>
        <template v-if="redeemed.plan === 'team'" #actions>
          <Button
            as="router-link"
            :to="{ name: 'team' }"
            class="kedak-action"
            label="Open your team"
          />
          <TextLink :to="{ name: 'plans' }">See your plan</TextLink>
        </template>
        <template v-else #actions>
          <Button
            as="router-link"
            :to="{ name: 'dashboard' }"
            class="kedak-action"
            label="Open your workspace"
          />
          <TextLink :to="{ name: 'plans' }">See your plan</TextLink>
        </template>
      </NoticePanel>

      <template v-else>
        <form class="gf-redeem-form" novalidate @submit.prevent="submit">
          <div class="people-field">
            <FloatLabel class="checkout-float-label" variant="in">
              <InputText
                id="gift-code"
                :model-value="code"
                autocomplete="off"
                autocapitalize="characters"
                spellcheck="false"
                maxlength="16"
                :invalid="Boolean(formatError)"
                :aria-describedby="formatError ? 'gift-code-error' : undefined"
                @update:model-value="onCodeInput"
                @blur="touched = true"
              />
              <label for="gift-code">Gift code (KDG-XXXX-XXXX)</label>
            </FloatLabel>
            <small v-if="formatError" id="gift-code-error" class="ops-field-error">{{
              formatError
            }}</small>
          </div>
          <Button
            v-if="auth.isSignedIn"
            type="submit"
            class="kedak-action"
            label="Redeem"
            icon="pi pi-gift"
            :loading="redeem.isPending.value"
            :disabled="!redeemable"
          />
          <Button
            v-else
            type="submit"
            class="kedak-action"
            label="Check code"
            :loading="previewChecking"
            :disabled="!complete"
          />
        </form>

        <div class="gf-redeem-result" aria-live="polite">
          <NoticePanel v-if="previewChecking" tone="progress" title="Checking your code…">
            <p>This only takes a moment.</p>
          </NoticePanel>
          <NoticePanel
            v-else-if="previewError"
            tone="warning"
            icon="pi pi-exclamation-circle"
            title="That code didn’t work"
          >
            <p>{{ previewError }}</p>
          </NoticePanel>
          <NoticePanel
            v-else-if="unusable"
            tone="warning"
            icon="pi pi-exclamation-circle"
            :title="unusable.title"
          >
            <p>{{ unusable.text }}</p>
          </NoticePanel>
          <NoticePanel
            v-else-if="previewData && redeemable"
            icon="pi pi-gift"
            :title="`${previewLabel}.`"
          >
            <p>
              Valid until {{ formatDate(previewData.expiresAt) }}.
              <template v-if="auth.isSignedIn"
                >Redeem it to start {{ planName(previewData.plan) }} on
                {{ auth.account?.email }} today.</template
              >
              <template v-else
                >Create an account or log in to redeem it. We keep your code for you.</template
              >
            </p>
            <p v-if="previewIsTeam" class="settings-note">
              <i class="pi pi-users" aria-hidden="true"></i>
              <span
                >You become the owner of a team on the Team plan (your own team if you already have
                one). If you’re a member of someone else’s team, use another account.</span
              >
            </p>
            <p v-if="redeemError" class="upload-error" role="alert">
              <i class="pi pi-exclamation-circle" aria-hidden="true"></i
              ><span>{{ redeemError }}</span>
            </p>
            <template v-if="!auth.isSignedIn" #actions>
              <Button
                as="router-link"
                :to="{ name: 'signup', query: { redirect: returnPath } }"
                class="kedak-action"
                label="Create an account"
              />
              <TextLink :to="{ name: 'login', query: { redirect: returnPath } }"
                >Log in to redeem</TextLink
              >
            </template>
          </NoticePanel>
          <p v-if="redeemError && !redeemable" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i
            ><span>{{ redeemError }}</span>
          </p>
        </div>
      </template>
      <button
        v-if="redeemed"
        type="button"
        class="gf-redeem-again text-link"
        @click="redeemAnother"
      >
        Redeem another code
      </button>
    </section>

    <section id="faq" class="mk-section mk-faq-section" aria-labelledby="faq-title">
      <SectionHeading
        id="faq-title"
        eyebrow="FAQ"
        title="Gifting, answered."
        intro="Anything else? Write to support@kedak.site and a person will reply."
      >
        <TextLink :to="{ name: 'teams-overview' }">Kedak Connect for teams</TextLink>
      </SectionHeading>
      <MarketingFaq :items="faq" />
    </section>

    <section class="mk-cta" aria-labelledby="gift-cta-title">
      <BrandMark class="mk-cta-mark" :size="40" />
      <h2 id="gift-cta-title" class="mk-title">Give someone a better first impression.</h2>
      <p class="mk-intro">A card they’ll keep, and a profile that makes it count.</p>
      <div class="mk-actions is-center">
        <Button
          v-if="hasOffers"
          as="a"
          href="#give"
          class="kedak-action mk-cta-button"
          label="Choose a gift"
        />
        <Button
          v-else-if="bundles.length"
          as="a"
          href="#bundles"
          class="kedak-action mk-cta-button"
          label="See gift bundles"
        />
        <TextLink :to="{ name: 'shop' }">Browse the shop</TextLink>
      </div>
    </section>
  </main>
</template>
