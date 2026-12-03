<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import { useToast } from 'primevue/usetoast'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { giftPlanLabel, monthsLabel, planName, seatsLabel } from '../../../marketing/gift/gift'
import { COUPON_CODE_PATTERN, normaliseCouponCode } from '../cart'
import { EMAIL_PATTERN, loadGiftChoice, type GiftChoice } from '../../../marketing/gift/giftChoice'
import { errorMessage, fieldError, NotSignedInError, ServiceError } from '../../../services/errors'
import { useAuthStore } from '../../../stores/auth'
import CouponField from '../components/CouponField.vue'
import PaymentPicker from '../components/PaymentPicker.vue'
import TotalsCard from '../components/TotalsCard.vue'
import {
  useCartValidation,
  useGiftingSettings,
  usePaymentProviders,
  usePlaceOrder,
  useStartPayment,
} from '../queries'
import { providerName } from '../services/checkout'
import { GIFT_ORDER_ERROR_COPY } from '../services/gifting'
import {
  clearPaymentHandoff,
  pendingOrderFor,
  stashForPaymentRedirect,
} from '../services/orderAccess'
import { newIdempotencyKey } from '../services/orders'
import type { CartItemInput, Money, PaymentProviderId, PlaceOrderRequest } from '../types'
import { formatMoney } from '../utils'

/**
 * /gift/checkout: paying for a Kedak Connect Pro or Team gift subscription chosen on the Gift
 * page (kept in sessionStorage). No account needed: guests give their name and email
 * (the order contact the API requires); signed-in buyers get them prefilled. No delivery address.
 * POST /orders sends only the gift item, the `gift` block (recipient name + email, message) and the
 * coupon, then POST /orders/{id}/payments -> the provider -> /shop/checkout/return, which shows
 * the digital confirmation. A guest's order token crosses the redirect like the shop checkout's.
 * Nothing to pay (a full discount): the order is paid at placement and the gift emailed at once.
 */
const router = useRouter()
const toast = useToast()
const auth = useAuthStore()

const choice = ref<GiftChoice | null>(loadGiftChoice())
const gifting = useGiftingSettings()
const offer = computed(
  () => gifting.data.value?.offers?.find((item) => item.id === choice.value?.offerId) ?? null,
)
/** The saved choice's offer is no longer on sale. */
const offerGone = computed(
  () => Boolean(gifting.data.value) && Boolean(choice.value) && !offer.value,
)
const giftLabel = computed(() =>
  choice.value
    ? giftPlanLabel(choice.value.plan, offer.value?.months ?? 0, choice.value.seats)
    : '',
)

// --- Contact (kept for this tab) ----------------------------------------------------------------

const CONTACT_KEY = 'kedak-gift-checkout-contact'
interface Contact {
  email: string
  fullName: string
  couponCode: string | null
}
function savedContact(): Partial<Contact> {
  try {
    return JSON.parse(sessionStorage.getItem(CONTACT_KEY) ?? '{}') as Partial<Contact>
  } catch {
    return {}
  }
}
const form = reactive<Contact>({
  email: '',
  fullName: '',
  couponCode: null,
  ...savedContact(),
})
watch(
  form,
  (value) => {
    try {
      sessionStorage.setItem(CONTACT_KEY, JSON.stringify(value))
    } catch {
      // Storage blocked: nothing to keep.
    }
  },
  { deep: true },
)
watch(
  () => auth.account,
  (account) => {
    if (!account) return
    if (!form.email) form.email = account.email
    if (!form.fullName) form.fullName = account.name
  },
  { immediate: true },
)

const errors = ref<Record<string, string>>({})
function validate(): Record<string, string> {
  const next: Record<string, string> = {}
  if (!EMAIL_PATTERN.test(form.email.trim())) next.email = 'Enter a valid email address.'
  if (form.fullName.trim().length < 2) next.fullName = 'Enter your full name.'
  return next
}
watch(form, () => {
  if (!Object.keys(errors.value).length) return
  errors.value = validate()
  if (!Object.keys(errors.value).length) formError.value = ''
})

// --- Price (POST /cart/validate with the one gift item) -----------------------------------------

const items = computed<CartItemInput[]>(() =>
  choice.value
    ? [
        {
          giftSubscription: {
            offer: choice.value.offerId,
            ...(choice.value.plan === 'team' && choice.value.seats
              ? { seats: choice.value.seats }
              : {}),
          },
          quantity: 1,
        },
      ]
    : [],
)
const couponEmail = computed(() =>
  EMAIL_PATTERN.test(form.email.trim()) ? form.email.trim().toLowerCase() : null,
)
const validation = useCartValidation(items, () => ({
  couponCode: form.couponCode,
  email: couponEmail.value,
}))
const result = computed(() => validation.data.value ?? null)
const pricing = computed(() => validation.isPending.value && items.value.length > 0)
const itemIssues = computed(() => result.value?.items[0]?.issues ?? [])
const issueText = computed(() =>
  itemIssues.value.map((issue) => GIFT_ORDER_ERROR_COPY[issue.code] || issue.message),
)
const couponChecking = computed(
  () =>
    Boolean(form.couponCode) && (validation.isPlaceholderData.value || validation.isFetching.value),
)
const discount = computed<Money | null>(() =>
  form.couponCode ? (result.value?.discount ?? null) : null,
)
const total = computed<Money | null>(() => result.value?.total ?? null)
const free = computed(() => total.value?.amount === 0)
const couponError = ref('')

function applyCoupon(code: string) {
  const value = normaliseCouponCode(code)
  if (COUPON_CODE_PATTERN.test(value)) form.couponCode = value
  couponError.value = ''
}
function removeCoupon() {
  form.couponCode = null
  couponError.value = ''
  formError.value = ''
}

const provider = ref<PaymentProviderId | null>(null)
const providers = usePaymentProviders(() => (free.value ? null : (total.value?.amount ?? null)))
const available = computed(() => (free.value ? [] : (providers.data.value ?? [])))
const chosen = computed(() => available.value.find((item) => item.id === provider.value) ?? null)

// --- Pay and send -------------------------------------------------------------------------------

const placeOrder = usePlaceOrder()
const startPayment = useStartPayment()
const busy = computed(() => placeOrder.isPending.value || startPayment.isPending.value)
const redirecting = ref<{ provider: string; orderId: string } | null>(null)
const formError = ref('')
/** 422 on the gift block (/gift/recipientEmail...): fix it on the Gift page. */
const giftError = ref('')

let idempotencyKey = newIdempotencyKey()
watch([items, () => form.couponCode], () => (idempotencyKey = newIdempotencyKey()), { deep: true })

const canSubmit = computed(
  () =>
    Boolean(choice.value && offer.value) &&
    Boolean(result.value?.canCheckout) &&
    !validation.isFetching.value &&
    !busy.value &&
    !redirecting.value,
)
const submitLabel = computed(() => {
  if (free.value) return 'Send gift'
  return total.value ? `Pay and send gift · ${formatMoney(total.value)}` : 'Pay and send gift'
})

function scrollToError() {
  void nextTick(() =>
    document
      .querySelector('.gift-checkout-form [aria-invalid="true"], .gift-checkout-form .p-invalid')
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
  )
}

const CONTACT_FIELDS: Record<string, string> = {
  email: 'email',
  fullName: 'fullName',
}
const GIFT_FIELDS = ['recipientName', 'recipientEmail', 'message', 'gift']

async function submit() {
  formError.value = ''
  couponError.value = ''
  giftError.value = ''
  errors.value = validate()
  if (Object.keys(errors.value).length) {
    formError.value = 'Please complete the highlighted details.'
    scrollToError()
    return
  }
  if (!canSubmit.value || !choice.value) return
  if (available.value.length && !chosen.value) {
    formError.value = 'Choose how you’d like to pay.'
    return
  }
  const gift: NonNullable<PlaceOrderRequest['gift']> = {
    recipientName: choice.value.recipientName,
    recipientEmail: choice.value.recipientEmail,
    hidePrices: true,
  }
  if (choice.value.message) gift.message = choice.value.message
  const payload: PlaceOrderRequest = {
    contact: {
      email: form.email.trim(),
      fullName: form.fullName.trim(),
    },
    items: items.value,
    gift,
  }
  if (form.couponCode) payload.couponCode = form.couponCode
  // Paying again unchanged after a cancelled payment pays the order already created.
  const signature = JSON.stringify(payload)
  const reuse = pendingOrderFor(signature)
  let orderId = reuse
  try {
    if (!orderId) {
      const order = await placeOrder.mutateAsync({ payload, idempotencyKey })
      orderId = order.id
      idempotencyKey = newIdempotencyKey()
    }
  } catch (error) {
    if (error instanceof NotSignedInError) {
      formError.value = 'Please log in to buy this gift, then press the button again.'
      return
    }
    const couponProblem = fieldError(error, 'couponCode')
    if (couponProblem) {
      couponError.value = couponProblem
      void validation.refetch()
      return
    }
    if (error instanceof ServiceError) {
      const contact: Record<string, string> = {}
      for (const [field, message] of Object.entries(error.fields)) {
        if (CONTACT_FIELDS[field]) contact[CONTACT_FIELDS[field]] = message
        else if (GIFT_FIELDS.includes(field)) giftError.value = message
      }
      if (Object.keys(contact).length) {
        errors.value = contact
        scrollToError()
      }
      if (giftError.value) return
      if (GIFT_ORDER_ERROR_COPY[error.code]) {
        formError.value = GIFT_ORDER_ERROR_COPY[error.code]!
        void validation.refetch()
        void gifting.refetch()
        return
      }
    }
    formError.value = errorMessage(error, 'Your order couldn’t be placed. Please try again.')
    void validation.refetch()
    return
  }

  if (!chosen.value) {
    // Nothing to pay (paid at placement), or no online payment available (saved unpaid).
    clearPaymentHandoff()
    toast.add({
      severity: 'success',
      summary: free.value ? `Order ${orderId} placed: nothing to pay` : `Order ${orderId} placed`,
      life: 2400,
    })
    void router.push({ name: 'shop-checkout-return', query: { order: orderId } })
    return
  }

  redirecting.value = { provider: chosen.value.name || providerName(chosen.value.id), orderId }
  stashForPaymentRedirect(orderId, signature)
  try {
    await startPayment.mutateAsync({ orderId, provider: chosen.value.id })
  } catch (error) {
    redirecting.value = null
    if (reuse) {
      clearPaymentHandoff()
      formError.value = `${errorMessage(error, `Order ${reuse} can no longer be paid.`)} Press the button again to place a new order.`
      return
    }
    formError.value = `Order ${orderId} is saved, but we couldn’t open the payment page. Press the button again to retry.`
  }
}

function onPageShow(event: PageTransitionEvent) {
  if (event.persisted && redirecting.value) {
    redirecting.value = null
    choice.value = loadGiftChoice()
    toast.add({
      severity: 'info',
      summary: 'Payment not completed',
      detail: 'Your gift is saved. Pay when you’re ready.',
      life: 4000,
    })
  }
}
onMounted(() => window.addEventListener('pageshow', onPageShow))
onBeforeUnmount(() => window.removeEventListener('pageshow', onPageShow))

const changeLink = { name: 'gift', hash: '#give' }
const loginLink = computed(() => ({ name: 'login', query: { redirect: '/gift/checkout' } }))
</script>

<template>
  <main class="journey-main ops-main connect-page shop-page shop-checkout-page gift-checkout-page">
    <PageHeader
      eyebrow="KEDAK / GIFT / CHECKOUT"
      title="Pay for your gift."
      intro="We email the gift as soon as it’s paid. You’ll pay on the payment provider’s secure page."
    >
      <template #below>
        <TextLink :to="changeLink" direction="back">Change your gift</TextLink>
      </template>
    </PageHeader>

    <NoticePanel
      v-if="redirecting"
      tone="progress"
      :title="`Taking you to ${redirecting.provider}…`"
    >
      <p>
        Order {{ redirecting.orderId }} is saved. Complete your payment on
        {{ redirecting.provider }}’s secure page; you’ll come back here afterwards.
      </p>
    </NoticePanel>

    <NoticePanel v-else-if="!choice" :level="2" title="Choose a gift first" icon="pi pi-gift">
      <p>Pick Kedak Connect Pro or Team, how long, and who it’s for on the Gift page.</p>
      <template #actions>
        <Button as="router-link" :to="changeLink" class="kedak-action" label="Choose a gift" />
      </template>
    </NoticePanel>

    <NoticePanel v-else-if="offerGone" tone="warning" title="This gift isn’t on sale any more">
      <p>The plan or length you chose was changed. Choose another one: your recipient is kept.</p>
      <template #actions>
        <Button as="router-link" :to="changeLink" class="kedak-action" label="Choose again" />
      </template>
    </NoticePanel>

    <form v-else class="order-layout gift-checkout-form" novalidate @submit.prevent="submit">
      <div class="order-primary">
        <NoticePanel v-if="issueText.length" tone="warning" title="Your gift needs a change">
          <p v-for="text in issueText" :key="text">{{ text }}</p>
          <template #actions>
            <Button
              as="router-link"
              :to="changeLink"
              class="kedak-action"
              label="Change your gift"
            />
          </template>
        </NoticePanel>

        <section class="info-card ops-panel gift-summary" aria-labelledby="gift-summary-title">
          <div class="ops-panel-head">
            <h2 id="gift-summary-title">Your gift</h2>
            <TextLink :to="changeLink">Change</TextLink>
          </div>
          <div class="gift-summary-plan">
            <span class="icon-tile icon-tile--small" aria-hidden="true"
              ><i :class="choice.plan === 'team' ? 'pi pi-users' : 'pi pi-star'"></i
            ></span>
            <span>
              <strong>{{ planName(choice.plan) }}</strong>
              <small>
                <SkeletonText v-if="!offer" width="8rem" />
                <template v-else
                  >{{ monthsLabel(offer.months)
                  }}<template v-if="choice.plan === 'team' && choice.seats">
                    · {{ seatsLabel(choice.seats) }}</template
                  ></template
                >
              </small>
            </span>
          </div>
          <dl class="ops-facts shop-gift-facts">
            <div>
              <dt>For</dt>
              <dd>{{ choice.recipientName }}</dd>
            </div>
            <div>
              <dt>Sent to</dt>
              <dd>
                {{ choice.recipientEmail }}
                <small class="shop-gift-fact-note"
                  >As soon as it’s paid, with a button to redeem it. No prices.</small
                >
              </dd>
            </div>
            <div>
              <dt>From</dt>
              <dd>{{ form.fullName.trim() || 'You (your name below)' }}</dd>
            </div>
          </dl>
          <blockquote v-if="choice.message" class="shop-gift-message">
            <p>{{ choice.message }}</p>
          </blockquote>
          <p v-else class="settings-note">No message.</p>
          <p v-if="giftError" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i
            ><span>{{ giftError }} <RouterLink :to="changeLink">Change the gift</RouterLink></span>
          </p>
        </section>

        <section class="info-card ops-panel" aria-labelledby="gift-contact-title">
          <h2 id="gift-contact-title">Your details</h2>
          <p v-if="!auth.isSignedIn" class="settings-note">
            <i class="pi pi-user" aria-hidden="true"></i>
            <span
              >No account needed: we send your receipt here.
              <RouterLink :to="loginLink">Log in</RouterLink> to keep this order in your
              account.</span
            >
          </p>
          <div class="shop-fields-grid">
            <div class="people-field">
              <FloatLabel class="checkout-float-label" variant="in">
                <InputText
                  id="gift-checkout-email"
                  v-model="form.email"
                  type="email"
                  autocomplete="email"
                  :invalid="Boolean(errors.email)"
                  :aria-invalid="Boolean(errors.email)"
                />
                <label for="gift-checkout-email">Your email</label>
              </FloatLabel>
              <small v-if="errors.email" class="ops-field-error">{{ errors.email }}</small>
            </div>
            <div class="people-field">
              <FloatLabel class="checkout-float-label" variant="in">
                <InputText
                  id="gift-checkout-name"
                  v-model="form.fullName"
                  autocomplete="name"
                  :invalid="Boolean(errors.fullName)"
                  :aria-invalid="Boolean(errors.fullName)"
                />
                <label for="gift-checkout-name">Your full name</label>
              </FloatLabel>
              <small v-if="errors.fullName" class="ops-field-error">{{ errors.fullName }}</small>
            </div>
          </div>
        </section>

        <section class="info-card ops-panel" aria-labelledby="gift-payment-title">
          <h2 id="gift-payment-title">Payment</h2>
          <p v-if="free" class="settings-note">
            <i class="pi pi-check-circle" aria-hidden="true"></i>
            <span>Nothing to pay: your discount covers the whole gift.</span>
          </p>
          <PaymentPicker
            v-else
            v-model="provider"
            :available="available"
            :loading="providers.isPending.value || pricing"
            :currency="total?.currency ?? ''"
          />
        </section>
      </div>

      <aside class="order-secondary">
        <TotalsCard
          title="Summary"
          title-id="gift-totals-title"
          :subtotal="result?.subtotal"
          :discount="discount"
          :coupon-code="result?.coupon?.code ?? form.couponCode"
          :total="total"
          :loading="pricing"
          no-delivery
        >
          <template #before>
            <div class="gift-summary-line">
              <span>
                <strong>{{ giftLabel || planName(choice.plan) }}</strong>
                <small v-if="choice.plan === 'team' && offer && choice.seats"
                  >{{ seatsLabel(choice.seats) }} × {{ formatMoney(offer.price) }} per seat</small
                >
                <small v-else>Emailed to {{ choice.recipientName }}</small>
              </span>
              <strong class="price-text">
                <SkeletonText v-if="pricing || !result" width="3.5rem" />
                <template v-else>{{
                  formatMoney(result.items[0]?.lineTotal ?? result.subtotal)
                }}</template>
              </strong>
            </div>
            <CouponField
              detached
              :code="form.couponCode"
              :coupon="result?.coupon ?? null"
              :issue="result?.couponIssue ?? null"
              :checking="couponChecking"
              @apply="applyCoupon"
              @removed="removeCoupon"
            />
          </template>
          <p v-if="couponError" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i
            ><span>Code {{ form.couponCode }}: {{ couponError }}</span>
          </p>
          <p v-if="formError" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
          </p>
          <Button
            type="submit"
            class="kedak-action shop-checkout-button"
            :icon="free ? 'pi pi-send' : 'pi pi-lock'"
            :label="submitLabel"
            :loading="busy"
            :disabled="!canSubmit"
          />
          <p class="settings-note shop-totals-note">
            <i class="pi pi-shield" aria-hidden="true"></i>
            <span
              >One payment, nothing renews. By paying you agree to our
              <RouterLink :to="{ name: 'legal', params: { page: 'terms' } }">terms</RouterLink> and
              <RouterLink :to="{ name: 'legal', params: { page: 'refunds' } }"
                >refund policy</RouterLink
              >.</span
            >
          </p>
        </TotalsCard>
      </aside>
    </form>
  </main>
</template>
