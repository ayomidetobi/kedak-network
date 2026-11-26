<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import BrandMark from '../components/BrandMark.vue'
import PendingIntegration from '../components/PendingIntegration.vue'
import TextLink from '../components/TextLink.vue'
import MarketingFaq from '../marketing/components/MarketingFaq.vue'
import SectionHeading from '../marketing/components/SectionHeading.vue'
import GiftCardVisual from '../marketing/gift/GiftCardVisual.vue'
import GiftOptionCard from '../marketing/gift/GiftOptionCard.vue'
import GiftSegmented from '../marketing/gift/GiftSegmented.vue'
import {
  BUNDLE_PRO_MONTHS,
  CURRENCIES,
  DELIVERY_REGIONS,
  GBP_NOTE,
  GIFT_MAILTO,
  PRO_DURATIONS,
  SHOP_URL,
  VOUCHER_AMOUNTS,
  VOUCHER_VALID_MONTHS,
  isGiftCode,
  money,
  normaliseGiftCode,
  proPrice,
  type GiftCurrency,
  type ProMonths,
  type VoucherFormat,
} from '../marketing/gift/gift'
import type { FaqItem } from '../marketing/types'
import { usePublicPlans } from '../queries/plans'

/** Public Gift page. Purchases and redemption need the API, so they explain that, never fake it. */

// --- Currency (remembered; defaults to GBP for en-GB browsers) ---
const STORAGE_KEY = 'kedak-gift-currency'
usePublicPlans() // gift prices follow the current Pro price

function initialCurrency(): GiftCurrency {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'EUR' || saved === 'GBP') return saved
  } catch {
    // Storage can be blocked; fall through to the browser language.
  }
  const language = typeof navigator === 'undefined' ? '' : navigator.language
  return language.toLowerCase() === 'en-gb' ? 'GBP' : 'EUR'
}

const currency = ref<GiftCurrency>(initialCurrency())
watch(currency, (value) => {
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // Not remembering is fine.
  }
})

const currencyOptions = CURRENCIES.map((c) => ({ value: c.code, label: c.label }))
const isGbp = computed(() => currency.value === 'GBP')

// --- Selections ---
const voucherIndex = ref(1)
const voucherFormat = ref<VoucherFormat>('digital')
const proMonths = ref<ProMonths>(12)
const bundleIndex = ref(1)

const amountOptions = computed(() =>
  VOUCHER_AMOUNTS[currency.value].map((amount, index) => ({
    value: index,
    label: money(amount, currency.value),
  })),
)
const formatOptions: { value: VoucherFormat; label: string }[] = [
  { value: 'digital', label: 'Digital' },
  { value: 'printed', label: 'Gift box' },
]
const durationOptions = PRO_DURATIONS.map((months) => ({
  value: months,
  label: `${months} months`,
}))

const voucherAmount = computed(() => VOUCHER_AMOUNTS[currency.value][voucherIndex.value]!)
const bundleVoucherAmount = computed(() => VOUCHER_AMOUNTS[currency.value][bundleIndex.value]!)
const proCost = computed(() => proPrice(proMonths.value, currency.value))
const bundleProCost = computed(() => proPrice(BUNDLE_PRO_MONTHS, currency.value))
const bundleTotal = computed(() => bundleVoucherAmount.value + bundleProCost.value)

const proPriceText = computed(
  () => `${isGbp.value ? '≈ ' : ''}${money(proCost.value, currency.value)}`,
)
const bundleTotalText = computed(
  () => `${isGbp.value ? '≈ ' : ''}${money(bundleTotal.value, currency.value)}`,
)

// --- Pending purchase explanation ---
const chosen = ref('')
const pendingRef = ref<HTMLElement | null>(null)

async function buy(summary: string) {
  chosen.value = summary
  await nextTick()
  pendingRef.value?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

const voucherSummary = computed(
  () =>
    `${money(voucherAmount.value, currency.value)} Kedak gift voucher (${
      voucherFormat.value === 'digital' ? 'digital' : 'printed in a gift box'
    })`,
)
const proSummary = computed(
  () => `${proMonths.value} months of Kedak Connect Pro (${proPriceText.value})`,
)
const bundleSummary = computed(
  () =>
    `${money(bundleVoucherAmount.value, currency.value)} voucher with ${BUNDLE_PRO_MONTHS} months of Pro (${bundleTotalText.value})`,
)

// --- Message preview (local only) ---
const recipient = ref('')
const sender = ref('')
const message = ref('')
const MAX_MESSAGE = 220
const previewMessage = computed(
  () => message.value.trim() || 'Happy birthday. Here is something to keep for years to come.',
)

// --- Redeem ---
const code = ref('')
const touched = ref(false)
const redeemRequested = ref(false)
const codeValid = computed(() => isGiftCode(code.value))
const codeError = computed(() => {
  if (!touched.value || !code.value || codeValid.value) return ''
  return 'Gift codes look like KDG-AB12-CD34.'
})

function onCodeInput(value: string | undefined) {
  const raw = value ?? ''
  code.value = raw ? normaliseGiftCode(raw) : ''
  redeemRequested.value = false
}

function redeem() {
  touched.value = true
  redeemRequested.value = codeValid.value
}

// --- Content ---
const steps = [
  {
    icon: 'pi pi-gift',
    title: 'Choose a gift',
    text: 'Pick a voucher, a stretch of Kedak Connect Pro, or both together.',
  },
  {
    icon: 'pi pi-pencil',
    title: 'Add a message and a date',
    text: 'Write a few words, then choose when the email arrives or send a gift box to their door.',
  },
  {
    icon: 'pi pi-credit-card',
    title: 'They redeem it',
    text: 'The voucher goes towards a metal card in the Kedak shop. Pro unlocks with a code in the app.',
  },
]

const benefits = [
  'Redeemable in the Kedak shop',
  'Tracked delivery from Lisbon',
  'Euro and pound pricing',
]

const faq: FaqItem[] = [
  {
    question: 'Why can’t I buy someone a card conversion directly?',
    answer:
      'A Kedak card is made from the recipient’s own bank card, so only they can start that order. A voucher gives them the money towards it, and they choose everything else themselves.',
  },
  {
    question: 'How long is a gift valid?',
    answer: `A voucher is valid for ${VOUCHER_VALID_MONTHS} months from the day it is issued. Pro gifts start when the recipient redeems the code, and the code itself stays valid for ${VOUCHER_VALID_MONTHS} months.`,
  },
  {
    question: 'Can the recipient choose the finish of their card?',
    answer:
      'Yes. The voucher is applied at checkout in the Kedak shop, so they pick the finish, artwork and options themselves and pay any difference.',
  },
  {
    question: 'What if they don’t have a compatible bank card?',
    answer:
      'The voucher works for any Kedak metal card, and the shop shows which cards can be converted before they order. If a voucher can’t be used, get in touch and we will look at it case by case; the shop’s refund policy applies.',
  },
  {
    question: 'Does Kedak Connect Pro need a Kedak card?',
    answer:
      'No. Pro works with a profile, a QR code or a link. The metal card simply makes sharing in person quicker, which is why the bundle pairs the two.',
  },
  {
    question: 'Are taxes included in the price?',
    answer:
      'Prices shown include VAT. Pounds are an indicative conversion for Pro; the amount you pay is confirmed when you order.',
  },
  {
    question: 'Can I buy gifts for a whole team?',
    answer:
      'For clients, staff or events, a team setup is a better fit than individual gifts. See how Kedak Connect works for teams.',
  },
]
</script>

<template>
  <main class="mk-page gf-page">
    <section class="mk-hero gf-hero" aria-labelledby="gift-title">
      <div class="mk-hero-copy">
        <p class="mk-kicker">
          <span class="mk-kicker-dot" aria-hidden="true"></span>
          Gifts across Europe and the UK
        </p>
        <h1 id="gift-title" class="mk-hero-title">Give the card people keep.</h1>
        <p class="mk-hero-intro">
          A Kedak gift turns a bank card into a metal one, and adds a digital profile that makes
          every introduction easier. Send it by email in a moment, or in a gift box to their door.
        </p>
        <div class="mk-actions">
          <Button as="a" href="#options" class="kedak-action mk-cta-button" label="Choose a gift" />
          <TextLink :to="{ name: 'gift', hash: '#how' }">How gifting works</TextLink>
        </div>
        <ul class="mk-trust" aria-label="Good to know">
          <li v-for="item in benefits" :key="item">
            <i class="pi pi-check" aria-hidden="true"></i> {{ item }}
          </li>
        </ul>
      </div>
      <div class="gf-hero-art"><GiftCardVisual /></div>
    </section>

    <section id="options" class="mk-section" aria-labelledby="options-title">
      <SectionHeading
        id="options-title"
        eyebrow="GIFT OPTIONS"
        title="Three ways to give."
        intro="A voucher for the card, Pro for the profile, or both together. Prices include VAT."
        center
      />
      <div class="gf-currency">
        <GiftSegmented v-model="currency" :options="currencyOptions" label="Currency" />
      </div>
      <div class="gf-options">
        <GiftOptionCard
          id="gift-voucher"
          eyebrow="VOUCHER"
          title="Kedak gift voucher"
          icon="pi pi-ticket"
          :price="money(voucherAmount, currency)"
          :price-note="
            voucherFormat === 'digital'
              ? 'Emailed on the date you choose'
              : 'Delivery shown when you order'
          "
          :includes="[
            'Towards a metal card conversion in the Kedak shop',
            `Valid for ${VOUCHER_VALID_MONTHS} months`,
            voucherFormat === 'digital'
              ? 'Digital: sent by email to the recipient'
              : 'Printed card in a gift box, tracked from Lisbon',
          ]"
          @buy="buy(voucherSummary)"
        >
          <div class="gf-control">
            <span class="gf-control-label">Amount</span>
            <GiftSegmented v-model="voucherIndex" :options="amountOptions" label="Voucher amount" />
          </div>
          <div class="gf-control">
            <span class="gf-control-label">Delivery</span>
            <GiftSegmented
              v-model="voucherFormat"
              :options="formatOptions"
              label="Voucher format"
            />
          </div>
        </GiftOptionCard>

        <GiftOptionCard
          id="gift-pro"
          eyebrow="KEDAK CONNECT"
          title="Pro gift"
          icon="pi pi-bolt"
          :price="proPriceText"
          :price-note="isGbp ? 'Indicative, priced in euros' : `For ${proMonths} months`"
          :includes="[
            'Up to 5 profiles, unlimited contacts and a photo gallery',
            'Emailed with a redeem code',
            'Starts when they redeem it',
          ]"
          @buy="buy(proSummary)"
        >
          <div class="gf-control">
            <span class="gf-control-label">Duration</span>
            <GiftSegmented v-model="proMonths" :options="durationOptions" label="Pro duration" />
          </div>
          <p v-if="isGbp" class="gf-fineprint">{{ GBP_NOTE }}</p>
        </GiftOptionCard>

        <GiftOptionCard
          id="gift-bundle"
          eyebrow="BUNDLE"
          title="Voucher and Pro"
          icon="pi pi-star"
          featured
          :price="bundleTotalText"
          :price-note="`${money(bundleVoucherAmount, currency)} voucher + ${BUNDLE_PRO_MONTHS} months of Pro`"
          :includes="[
            'A voucher towards their metal card',
            `${BUNDLE_PRO_MONTHS} months of Kedak Connect Pro`,
            'One email, one message, both gifts',
          ]"
          @buy="buy(bundleSummary)"
        >
          <div class="gf-control">
            <span class="gf-control-label">Voucher amount</span>
            <GiftSegmented
              v-model="bundleIndex"
              :options="amountOptions"
              label="Bundle voucher amount"
            />
          </div>
          <p v-if="isGbp" class="gf-fineprint">{{ GBP_NOTE }}</p>
        </GiftOptionCard>
      </div>

      <div v-if="chosen" ref="pendingRef" class="gf-pending">
        <PendingIntegration feature="Gift purchases">
          Paying for gifts needs the Kedak API, which isn’t connected yet, so nothing has been
          ordered. You were looking at: {{ chosen }}.
          <template #actions>
            <a class="text-link text-link--forward" :href="GIFT_MAILTO">
              <span class="text-link-label">Email us to order a gift</span>
              <svg
                class="text-link-arrow"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path d="M3 8h10M9 4l4 4-4 4" />
              </svg>
            </a>
          </template>
        </PendingIntegration>
      </div>
      <p v-else class="gf-options-note">
        Gifts can’t be paid for online yet.
        <a :href="GIFT_MAILTO">Email us to order a gift</a> and we will arrange it by hand.
      </p>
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

    <section id="delivery" class="mk-section gf-delivery" aria-labelledby="delivery-title">
      <div class="gf-delivery-copy">
        <SectionHeading
          id="delivery-title"
          eyebrow="DELIVERY"
          title="Across Europe and the UK."
          intro="Digital gifts arrive by email at any time, on the date you pick. Printed vouchers travel tracked from our base in Lisbon, in a gift box if you choose that option."
        />
        <ul class="mk-checks">
          <li>
            <i class="pi pi-check" aria-hidden="true"></i>
            <span>Tracking details are emailed once the gift box ships</span>
          </li>
          <li>
            <i class="pi pi-check" aria-hidden="true"></i>
            <span>Send it straight to the recipient or to yourself to hand over</span>
          </li>
          <li>
            <i class="pi pi-check" aria-hidden="true"></i>
            <span>Digital gifts can wait for a birthday or an anniversary</span>
          </li>
        </ul>
      </div>
      <div>
        <ul class="gf-regions">
          <li v-for="item in DELIVERY_REGIONS" :key="item.region">
            <span class="mk-icon-tile" aria-hidden="true"><i :class="item.icon"></i></span>
            <span class="gf-region-copy">
              <strong>{{ item.region }}</strong>
              <span>{{ item.detail }}</span>
            </span>
            <span class="gf-region-days">{{ item.days }}</span>
          </li>
        </ul>
        <p class="gf-fineprint">
          Times are approximate, counted from dispatch, and can vary with the carrier, customs and
          the season. They are estimates, not guarantees.
        </p>
      </div>
    </section>

    <section id="message" class="mk-section gf-message" aria-labelledby="message-title">
      <div>
        <SectionHeading
          id="message-title"
          eyebrow="PERSONAL TOUCH"
          title="Say it in your own words."
          intro="Write the note that arrives with the gift and preview it here. This is a preview only: nothing is saved or sent."
        />
        <div class="gf-form">
          <div class="people-field">
            <FloatLabel class="checkout-float-label" variant="in">
              <InputText
                id="gift-recipient"
                v-model="recipient"
                maxlength="40"
                autocomplete="off"
              />
              <label for="gift-recipient">Recipient’s name</label>
            </FloatLabel>
          </div>
          <div class="people-field">
            <FloatLabel class="checkout-float-label" variant="in">
              <InputText id="gift-sender" v-model="sender" maxlength="40" autocomplete="off" />
              <label for="gift-sender">Your name</label>
            </FloatLabel>
          </div>
          <div class="people-field">
            <FloatLabel class="checkout-float-label" variant="in">
              <Textarea
                id="gift-message"
                v-model="message"
                :maxlength="MAX_MESSAGE"
                rows="4"
                auto-resize
              />
              <label for="gift-message">Your message</label>
            </FloatLabel>
            <small class="gf-count">{{ message.length }} / {{ MAX_MESSAGE }}</small>
          </div>
        </div>
      </div>
      <div class="gf-note-wrap" aria-live="polite">
        <article class="gf-note" aria-label="Gift message preview">
          <GiftCardVisual variant="compact" :recipient="recipient.trim()" />
          <p class="gf-note-hello">
            {{ recipient.trim() ? `Dear ${recipient.trim()},` : 'Hello,' }}
          </p>
          <p class="gf-note-text">{{ previewMessage }}</p>
          <p class="gf-note-from">
            {{ sender.trim() ? `With love, ${sender.trim()}` : 'With love' }}
          </p>
        </article>
      </div>
    </section>

    <section id="redeem" class="mk-section gf-redeem" aria-labelledby="redeem-title">
      <SectionHeading
        id="redeem-title"
        eyebrow="REDEEM A GIFT"
        title="Got a gift code?"
        intro="Enter the code from your email or gift box. Redeeming opens with the Kedak API, so for now we only check that the code looks right."
      />
      <form class="gf-redeem-form" novalidate @submit.prevent="redeem">
        <div class="people-field">
          <FloatLabel class="checkout-float-label" variant="in">
            <InputText
              id="gift-code"
              :model-value="code"
              autocomplete="off"
              autocapitalize="characters"
              spellcheck="false"
              :invalid="Boolean(codeError)"
              :aria-describedby="codeError ? 'gift-code-error' : undefined"
              @update:model-value="onCodeInput"
              @blur="touched = true"
            />
            <label for="gift-code">Gift code (KDG-XXXX-XXXX)</label>
          </FloatLabel>
          <small v-if="codeError" id="gift-code-error" class="ops-field-error">{{
            codeError
          }}</small>
        </div>
        <Button type="submit" class="kedak-action" label="Redeem gift" :disabled="!codeValid" />
      </form>
      <PendingIntegration v-if="redeemRequested" feature="Gift redemption" compact>
        Redeeming <strong>{{ code }}</strong> needs the Kedak API, which isn’t connected yet, so the
        code hasn’t been used. Keep it safe: it will work when redemption launches.
      </PendingIntegration>
    </section>

    <section id="faq" class="mk-section mk-faq-section" aria-labelledby="faq-title">
      <SectionHeading
        id="faq-title"
        eyebrow="FAQ"
        title="Gifting, answered."
        intro="Anything else? Write to support@kedak.site and a person will reply."
      >
        <TextLink :to="{ name: 'teams-overview' }">Gifts for teams and clients</TextLink>
      </SectionHeading>
      <MarketingFaq :items="faq" />
    </section>

    <section class="mk-cta" aria-labelledby="gift-cta-title">
      <BrandMark class="mk-cta-mark" :size="40" />
      <h2 id="gift-cta-title" class="mk-title">Give someone a better first impression.</h2>
      <p class="mk-intro">
        Choose a gift today, or write to us and we will help you pick the right one.
      </p>
      <div class="mk-actions is-center">
        <Button as="a" href="#options" class="kedak-action mk-cta-button" label="Choose a gift" />
        <a class="text-link text-link--forward" :href="GIFT_MAILTO">
          <span class="text-link-label">Email us to order a gift</span>
          <svg
            class="text-link-arrow"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path d="M3 8h10M9 4l4 4-4 4" />
          </svg>
        </a>
      </div>
      <p class="mk-cta-note">
        Rather give a card of your own?
        <a :href="SHOP_URL" target="_blank" rel="noopener">Visit the Kedak shop</a>
      </p>
    </section>
  </main>
</template>
