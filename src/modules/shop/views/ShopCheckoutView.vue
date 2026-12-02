<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import ActionButton from '../../../components/ActionButton.vue'
import { errorMessage, fieldError, ServiceError } from '../../../services/errors'
import { useAuthStore } from '../../../stores/auth'
import { useShopCart } from '../cart'
import CartLineRow from '../components/CartLineRow.vue'
import CouponField from '../components/CouponField.vue'
import DeliveryQuoteLine from '../components/DeliveryQuoteLine.vue'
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
import {
  clearPaymentHandoff,
  pendingOrderFor,
  stashForPaymentRedirect,
} from '../services/orderAccess'
import { newIdempotencyKey } from '../services/orders'
import {
  GIFT_LIMITS,
  type DeliveryAddress,
  type GiftDetails,
  type Money,
  type PaymentProviderId,
  type PlaceOrderRequest,
  type ShippingQuote,
} from '../types'
import { COUNTRIES, countryName, formatMoney } from '../utils'

/**
 * /shop/checkout: contact, delivery address with the live delivery quote, payment provider and
 * the order summary. "Place order and pay" = POST /orders (Idempotency-Key, product items
 * only, plus the cart's `couponCode`) then POST /orders/{id}/payments → the provider's hosted
 * page. Guests are welcome; their order token crosses the redirect in sessionStorage
 * (services/orderAccess.ts). A code that can't apply at placement answers 422 `/couponCode`: its
 * message shows with "Remove code". A fully discounted order is paid at placement (no provider).
 * Gifting (phase 3): "This order is a gift" (hidden when GET /gifting says it's off) sends `gift`
 * (recipient, optional email and message, hide prices); the address is then the recipient's.
 */
const router = useRouter()
const toast = useToast()
const auth = useAuthStore()
const cart = useShopCart()
const { lines, items, couponCode } = storeToRefs(cart)

// --- Details (kept for this tab so a cancelled payment doesn't lose them) ----------------------

const DETAILS_KEY = 'kedak-shop-checkout-details'
interface Details {
  email: string
  fullName: string
  phone: string
  address: string
  city: string
  postcode: string
  countryCode: string
  /** Gift option (phase 3). */
  isGift: boolean
  recipientName: string
  recipientEmail: string
  giftMessage: string
  hidePrices: boolean
}
function savedDetails(): Partial<Details> {
  try {
    return JSON.parse(sessionStorage.getItem(DETAILS_KEY) ?? '{}') as Partial<Details>
  } catch {
    return {}
  }
}
const form = reactive<Details>({
  email: '',
  fullName: '',
  phone: '',
  address: '',
  city: '',
  postcode: '',
  countryCode: '',
  isGift: false,
  recipientName: '',
  recipientEmail: '',
  giftMessage: '',
  hidePrices: true,
  ...savedDetails(),
})

// --- Gift option (phase 3) ----------------------------------------------------------------------

const gifting = useGiftingSettings()
/** Only offered when the store has gifting on (the API refuses `gift` otherwise). */
const giftAvailable = computed(() => gifting.data.value?.giftingEnabled === true)
const isGift = computed(() => giftAvailable.value && form.isGift)
watch(
  form,
  (value) => {
    try {
      sessionStorage.setItem(DETAILS_KEY, JSON.stringify(value))
    } catch {
      // Storage blocked: nothing to keep.
    }
  },
  { deep: true },
)
// Signed in: start from the account's name and email (the sign-in check may finish later).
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
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
function validate(): Record<string, string> {
  const next: Record<string, string> = {}
  if (!EMAIL.test(form.email.trim())) next.email = 'Enter a valid email address.'
  if (form.fullName.trim().length < 2) next.fullName = 'Enter your full name.'
  if (!/^[0-9 +()-]{4,32}$/.test(form.phone.trim()))
    next.phone = 'Enter a phone number (digits, spaces, + ( ) -).'
  if (form.address.trim().length < 3) next.address = 'Enter your street address.'
  if (form.city.trim().length < 2) next.city = 'Enter your city.'
  if (form.postcode.trim().length < 3) next.postcode = 'Enter your postcode.'
  if (!form.countryCode) next.country = 'Choose your country.'
  if (isGift.value) {
    const name = form.recipientName.trim()
    if (name.length < 2) next.recipientName = 'Enter the recipient’s name.'
    else if (name.length > GIFT_LIMITS.recipientName)
      next.recipientName = `Up to ${GIFT_LIMITS.recipientName} characters.`
    if (form.recipientEmail.trim() && !EMAIL.test(form.recipientEmail.trim()))
      next.recipientEmail = 'Enter a valid email address, or leave it empty.'
    if (form.giftMessage.length > GIFT_LIMITS.message)
      next.giftMessage = `Up to ${GIFT_LIMITS.message} characters.`
  }
  return next
}
watch(form, () => {
  if (!Object.keys(errors.value).length) return
  errors.value = validate()
  if (!Object.keys(errors.value).length) formError.value = ''
})

// --- Cart, delivery and totals -----------------------------------------------------------------

// With a code, validate also gets the email (once it looks complete and typing pauses), so
// "once per customer" codes are checked before the order is placed.
const couponEmail = ref<string | null>(null)
let emailTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => form.email.trim().toLowerCase(),
  (email) => {
    clearTimeout(emailTimer)
    const next = EMAIL.test(email) ? email : null
    if (next === couponEmail.value) return
    emailTimer = setTimeout(() => (couponEmail.value = next), couponEmail.value ? 500 : 0)
  },
  { immediate: true },
)
onBeforeUnmount(() => clearTimeout(emailTimer))
const validation = useCartValidation(items, () => ({
  couponCode: couponCode.value,
  email: couponEmail.value,
}))
const result = computed(() => validation.data.value ?? null)
const couponChecking = computed(
  () =>
    Boolean(couponCode.value) &&
    (validation.isPlaceholderData.value || validation.isFetching.value),
)
/** 422 `/couponCode` from POST /orders. */
const couponError = ref('')
watch(couponCode, () => (couponError.value = ''))
function removeCoupon() {
  cart.removeCoupon()
  couponError.value = ''
  formError.value = ''
}
const cartLoading = computed(() => validation.isPending.value && lines.value.length > 0)

const address = computed<DeliveryAddress | null>(() => {
  const value = {
    address: form.address.trim(),
    city: form.city.trim(),
    postcode: form.postcode.trim(),
    country: form.countryCode ? countryName(form.countryCode) : '',
    countryCode: form.countryCode,
  }
  if (
    value.address.length < 3 ||
    value.city.length < 2 ||
    value.postcode.length < 3 ||
    !value.countryCode
  )
    return null
  return value
})
const quote = ref<ShippingQuote | null>(null)
const quoteChecking = ref(false)
const delivery = computed<Money | null>(
  () => quote.value?.delivery ?? result.value?.delivery ?? null,
)
// Just removed: don't keep showing the old discount while the cart is re-priced.
const discount = computed<Money | null>(() =>
  couponCode.value ? (result.value?.discount ?? null) : null,
)
const total = computed<Money | null>(() => {
  if (!result.value || !delivery.value) return null
  const off = Math.min(discount.value?.amount ?? 0, result.value.subtotal.amount)
  return {
    amount: result.value.subtotal.amount - off + delivery.value.amount,
    currency: result.value.subtotal.currency,
  }
})
/** Nothing to pay (the discount covers it all): the API marks the order paid at placement. */
const free = computed(() => total.value?.amount === 0)

const provider = ref<PaymentProviderId | null>(null)
const providers = usePaymentProviders(() => (free.value ? null : (total.value?.amount ?? null)))
const available = computed(() => (free.value ? [] : (providers.data.value ?? [])))
const chosen = computed(() => available.value.find((item) => item.id === provider.value) ?? null)

// --- Place order and pay ----------------------------------------------------------------------

const placeOrder = usePlaceOrder()
const startPayment = useStartPayment()
const busy = computed(() => placeOrder.isPending.value || startPayment.isPending.value)
const redirecting = ref<{ provider: string; orderId: string } | null>(null)
const formError = ref('')

// One key per checkout attempt: retrying after a lost response can't create a second order.
let idempotencyKey = newIdempotencyKey()
watch([items, couponCode], () => (idempotencyKey = newIdempotencyKey()), { deep: true })

/** Field errors from a 422, by JSON pointer (`/contact/email` -> `email`). */
const POINTER_FIELDS: Record<string, string> = {
  email: 'email',
  fullName: 'fullName',
  number: 'phone',
  countryCode: 'country',
  address: 'address',
  city: 'city',
  postcode: 'postcode',
  country: 'country',
  recipientName: 'recipientName',
  recipientEmail: 'recipientEmail',
  message: 'giftMessage',
}

const submitLabel = computed(() => {
  const amount = total.value ? ` · ${formatMoney(total.value)}` : ''
  if (free.value) return 'Place order'
  return chosen.value ? `Place order and pay${amount}` : `Place order${amount}`
})
const canSubmit = computed(
  () =>
    Boolean(result.value?.canCheckout) &&
    !validation.isFetching.value &&
    !busy.value &&
    !redirecting.value,
)

function scrollToError() {
  void nextTick(() =>
    document
      .querySelector('.shop-checkout-form [aria-invalid="true"], .shop-checkout-form .p-invalid')
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
  )
}

async function submit() {
  formError.value = ''
  couponError.value = ''
  errors.value = validate()
  if (Object.keys(errors.value).length) {
    formError.value = 'Please complete the highlighted details.'
    scrollToError()
    return
  }
  if (!canSubmit.value) return
  if (available.value.length && !chosen.value) {
    formError.value = 'Choose how you’d like to pay.'
    return
  }
  const payload: PlaceOrderRequest = {
    contact: {
      email: form.email.trim(),
      fullName: form.fullName.trim(),
      phone: { countryCode: form.countryCode, number: form.phone.trim() },
    },
    deliveryAddress: {
      address: form.address.trim(),
      city: form.city.trim(),
      postcode: form.postcode.trim(),
      country: countryName(form.countryCode),
      countryCode: form.countryCode,
    },
    items: items.value,
  }
  if (quote.value?.quoteToken) payload.shippingQuote = quote.value.quoteToken
  if (couponCode.value) payload.couponCode = couponCode.value
  if (isGift.value) payload.gift = giftPayload()
  // Checking out again unchanged after a cancelled payment pays the order already created.
  const signature = JSON.stringify({ ...payload, shippingQuote: undefined })
  const reuse = pendingOrderFor(signature)
  let orderId = reuse
  try {
    if (!orderId) {
      const order = await placeOrder.mutateAsync({ payload, idempotencyKey })
      orderId = order.id
      idempotencyKey = newIdempotencyKey()
    }
  } catch (error) {
    if (error instanceof ServiceError && Object.keys(error.fields).length) {
      const fieldErrors: Record<string, string> = {}
      for (const [field, message] of Object.entries(error.fields)) {
        const key = POINTER_FIELDS[field]
        if (key) fieldErrors[key] = message
      }
      errors.value = fieldErrors
      if (Object.keys(fieldErrors).length) scrollToError()
    }
    if (
      fieldError(error, 'gift') ||
      (error instanceof ServiceError && error.code === 'gifting_disabled')
    ) {
      // Gifting was switched off since the page loaded: drop the option and say so.
      form.isGift = false
      void gifting.refetch()
      formError.value =
        'Gift orders aren’t available right now, so the gift option has been removed. Check the address and place your order again.'
      return
    }
    const couponProblem = fieldError(error, 'couponCode')
    if (couponProblem) {
      // Shown with the code and "Remove code", not as a general error.
      couponError.value = couponProblem
      void validation.refetch()
      return
    }
    formError.value = errorMessage(error, 'Your order couldn’t be placed. Please try again.')
    void validation.refetch()
    return
  }

  if (!chosen.value) {
    // No online payment available: the order is saved unpaid; the order page explains.
    cart.clear()
    clearPaymentHandoff()
    toast.add({
      severity: 'success',
      summary: free.value ? `Order ${orderId} placed: nothing to pay` : `Order ${orderId} placed`,
      life: 2400,
    })
    void router.push({ name: 'shop-order', params: { reference: orderId } })
    return
  }

  redirecting.value = { provider: chosen.value.name || providerName(chosen.value.id), orderId }
  stashForPaymentRedirect(orderId, signature)
  try {
    await startPayment.mutateAsync({ orderId, provider: chosen.value.id })
  } catch (error) {
    redirecting.value = null
    if (reuse) {
      // The saved order can't be paid any more: forget it so the next attempt places a new one.
      clearPaymentHandoff()
      formError.value = `${errorMessage(error, `Order ${reuse} can no longer be paid.`)} Press the button again to place a new order.`
      return
    }
    formError.value = `Order ${orderId} is saved, but we couldn’t open the payment page. Press the button again to retry.`
  }
}

// Back button from the provider can restore this page from the browser cache.
function onPageShow(event: PageTransitionEvent) {
  if (event.persisted && redirecting.value) {
    redirecting.value = null
    toast.add({
      severity: 'info',
      summary: 'Payment not completed',
      detail: 'Your cart is saved. Pay when you’re ready.',
      life: 4000,
    })
  }
}
onMounted(() => window.addEventListener('pageshow', onPageShow))
onBeforeUnmount(() => window.removeEventListener('pageshow', onPageShow))

function giftPayload(): GiftDetails {
  const gift: GiftDetails = {
    recipientName: form.recipientName.trim(),
    hidePrices: form.hidePrices,
  }
  if (form.recipientEmail.trim()) gift.recipientEmail = form.recipientEmail.trim()
  if (form.giftMessage.trim()) gift.message = form.giftMessage.trim()
  return gift
}

const countryOptions = COUNTRIES
</script>

<template>
  <main class="journey-main ops-main connect-page shop-page shop-checkout-page">
    <PageHeader
      eyebrow="KEDAK / SHOP / CHECKOUT"
      title="Checkout."
      intro="Where should we send your order? You’ll pay on the payment provider’s secure page."
    >
      <template #below>
        <TextLink :to="{ name: 'shop-cart' }" direction="back">Back to cart</TextLink>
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

    <NoticePanel
      v-else-if="!lines.length"
      :level="2"
      title="Your cart is empty"
      icon="pi pi-shopping-bag"
    >
      <p>Add something from the shop to check out.</p>
      <template #actions>
        <Button
          as="router-link"
          :to="{ name: 'shop' }"
          class="kedak-action"
          label="Go to the shop"
        />
      </template>
    </NoticePanel>

    <form v-else class="order-layout shop-checkout-form" novalidate @submit.prevent="submit">
      <div class="order-primary">
        <NoticePanel
          v-if="result && !result.canCheckout"
          tone="warning"
          title="Some items need attention"
        >
          <p>Fix the items marked in your cart before checking out.</p>
          <template #actions>
            <Button
              as="router-link"
              :to="{ name: 'shop-cart' }"
              class="kedak-action"
              label="Review cart"
            />
          </template>
        </NoticePanel>

        <section class="info-card ops-panel" aria-labelledby="shop-contact-title">
          <h2 id="shop-contact-title">Contact</h2>
          <p v-if="!auth.isSignedIn" class="settings-note">
            <i class="pi pi-user" aria-hidden="true"></i>
            <span
              >Checking out as a guest. Have a Kedak account?
              <RouterLink :to="{ name: 'login', query: { redirect: '/shop/checkout' } }"
                >Log in</RouterLink
              >
              to see the order in your account.</span
            >
          </p>
          <div class="shop-fields-grid">
            <div class="people-field">
              <FloatLabel class="checkout-float-label" variant="in">
                <InputText
                  id="checkout-email"
                  v-model="form.email"
                  type="email"
                  autocomplete="email"
                  :invalid="Boolean(errors.email)"
                  :aria-invalid="Boolean(errors.email)"
                />
                <label for="checkout-email">Email</label>
              </FloatLabel>
              <small v-if="errors.email" class="ops-field-error">{{ errors.email }}</small>
            </div>
            <div class="people-field">
              <FloatLabel class="checkout-float-label" variant="in">
                <InputText
                  id="checkout-name"
                  v-model="form.fullName"
                  autocomplete="name"
                  :invalid="Boolean(errors.fullName)"
                  :aria-invalid="Boolean(errors.fullName)"
                />
                <label for="checkout-name">Full name</label>
              </FloatLabel>
              <small v-if="errors.fullName" class="ops-field-error">{{ errors.fullName }}</small>
            </div>
            <div class="people-field">
              <FloatLabel class="checkout-float-label" variant="in">
                <InputText
                  id="checkout-phone"
                  v-model="form.phone"
                  type="tel"
                  autocomplete="tel"
                  :invalid="Boolean(errors.phone)"
                  :aria-invalid="Boolean(errors.phone)"
                />
                <label for="checkout-phone">Phone (for the courier)</label>
              </FloatLabel>
              <small v-if="errors.phone" class="ops-field-error">{{ errors.phone }}</small>
            </div>
          </div>
        </section>

        <section
          v-if="giftAvailable"
          class="info-card ops-panel shop-gift-option"
          aria-labelledby="shop-gift-title"
        >
          <h2 id="shop-gift-title">Gift</h2>
          <label class="people-check">
            <input v-model="form.isGift" type="checkbox" />
            <span>
              <strong>This order is a gift</strong>
              <small>We ship it to the person you’re gifting, with your message.</small>
            </span>
          </label>
          <div v-if="form.isGift" class="shop-fields-grid">
            <div class="people-field">
              <FloatLabel class="checkout-float-label" variant="in">
                <InputText
                  id="checkout-recipient-name"
                  v-model="form.recipientName"
                  autocomplete="off"
                  :maxlength="GIFT_LIMITS.recipientName"
                  :invalid="Boolean(errors.recipientName)"
                  :aria-invalid="Boolean(errors.recipientName)"
                />
                <label for="checkout-recipient-name">Recipient’s name</label>
              </FloatLabel>
              <small v-if="errors.recipientName" class="ops-field-error">{{
                errors.recipientName
              }}</small>
            </div>
            <div class="people-field">
              <FloatLabel class="checkout-float-label" variant="in">
                <InputText
                  id="checkout-recipient-email"
                  v-model="form.recipientEmail"
                  type="email"
                  autocomplete="off"
                  :invalid="Boolean(errors.recipientEmail)"
                  :aria-invalid="Boolean(errors.recipientEmail)"
                  aria-describedby="checkout-recipient-email-note"
                />
                <label for="checkout-recipient-email">Recipient’s email (optional)</label>
              </FloatLabel>
              <small v-if="errors.recipientEmail" class="ops-field-error">{{
                errors.recipientEmail
              }}</small>
              <small v-else id="checkout-recipient-email-note" class="shop-field-hint"
                >We email them once, when it ships, with your message and the tracking number. Never
                any prices.</small
              >
            </div>
            <div class="people-field shop-field-wide">
              <FloatLabel class="checkout-float-label" variant="in">
                <Textarea
                  id="checkout-gift-message"
                  v-model="form.giftMessage"
                  rows="3"
                  auto-resize
                  :maxlength="GIFT_LIMITS.message"
                  :invalid="Boolean(errors.giftMessage)"
                  :aria-invalid="Boolean(errors.giftMessage)"
                  aria-describedby="checkout-gift-message-count"
                />
                <label for="checkout-gift-message">Your message (optional)</label>
              </FloatLabel>
              <small v-if="errors.giftMessage" class="ops-field-error">{{
                errors.giftMessage
              }}</small>
              <small id="checkout-gift-message-count" class="shop-field-count"
                >{{ form.giftMessage.length }} / {{ GIFT_LIMITS.message }}</small
              >
            </div>
            <label class="people-check shop-field-wide">
              <input v-model="form.hidePrices" type="checkbox" />
              <span>
                <strong>Hide prices in the parcel</strong>
                <small>No prices on the packing slip or anything else in the box.</small>
              </span>
            </label>
          </div>
        </section>

        <section class="info-card ops-panel" aria-labelledby="shop-address-title">
          <h2 id="shop-address-title">
            {{ isGift ? 'Recipient’s address' : 'Delivery address' }}
          </h2>
          <p v-if="isGift" class="settings-note">
            <i class="pi pi-gift" aria-hidden="true"></i>
            <span>Where we deliver the gift. Your contact details stay on the order.</span>
          </p>
          <div class="shop-fields-grid">
            <div class="people-field shop-field-wide">
              <FloatLabel class="checkout-float-label" variant="in">
                <InputText
                  id="checkout-address"
                  v-model="form.address"
                  autocomplete="street-address"
                  :invalid="Boolean(errors.address)"
                  :aria-invalid="Boolean(errors.address)"
                />
                <label for="checkout-address">Street address</label>
              </FloatLabel>
              <small v-if="errors.address" class="ops-field-error">{{ errors.address }}</small>
            </div>
            <div class="people-field">
              <FloatLabel class="checkout-float-label" variant="in">
                <InputText
                  id="checkout-city"
                  v-model="form.city"
                  autocomplete="address-level2"
                  :invalid="Boolean(errors.city)"
                  :aria-invalid="Boolean(errors.city)"
                />
                <label for="checkout-city">City</label>
              </FloatLabel>
              <small v-if="errors.city" class="ops-field-error">{{ errors.city }}</small>
            </div>
            <div class="people-field">
              <FloatLabel class="checkout-float-label" variant="in">
                <InputText
                  id="checkout-postcode"
                  v-model="form.postcode"
                  autocomplete="postal-code"
                  :invalid="Boolean(errors.postcode)"
                  :aria-invalid="Boolean(errors.postcode)"
                />
                <label for="checkout-postcode">Postcode</label>
              </FloatLabel>
              <small v-if="errors.postcode" class="ops-field-error">{{ errors.postcode }}</small>
            </div>
            <div class="people-field shop-field-wide">
              <FloatLabel class="checkout-float-label" variant="in">
                <Select
                  v-model="form.countryCode"
                  input-id="checkout-country"
                  :options="countryOptions"
                  option-label="name"
                  option-value="code"
                  filter
                  filter-placeholder="Search countries"
                  auto-filter-focus
                  class="kedak-select shop-country"
                  :invalid="Boolean(errors.country)"
                  :aria-invalid="Boolean(errors.country)"
                />
                <label for="checkout-country">Country</label>
              </FloatLabel>
              <small v-if="errors.country" class="ops-field-error">{{ errors.country }}</small>
            </div>
          </div>
          <DeliveryQuoteLine
            v-model:quote="quote"
            v-model:checking="quoteChecking"
            :address="address"
            :estimate="result?.delivery ?? null"
          />
        </section>

        <section class="info-card ops-panel" aria-labelledby="shop-payment-title">
          <h2 id="shop-payment-title">Payment</h2>
          <p v-if="free" class="settings-note">
            <i class="pi pi-check-circle" aria-hidden="true"></i>
            <span>Nothing to pay: your discount covers the whole order.</span>
          </p>
          <PaymentPicker
            v-else
            v-model="provider"
            :available="available"
            :loading="providers.isPending.value"
            :currency="total?.currency ?? ''"
          />
        </section>
      </div>

      <aside class="order-secondary">
        <TotalsCard
          title="Your order"
          :subtotal="result?.subtotal"
          :discount="discount"
          :coupon-code="result?.coupon?.code ?? couponCode"
          :delivery="delivery"
          :total="total"
          :loading="cartLoading"
        >
          <template #before>
            <ul class="shop-lines is-compact">
              <CartLineRow
                v-for="(line, index) in lines"
                :key="line.id"
                :line="line"
                :line-total="result?.items.find((item) => item.index === index)?.lineTotal ?? null"
                :pricing="cartLoading"
                readonly
              />
            </ul>
            <CouponField
              :coupon="result?.coupon ?? null"
              :issue="result?.couponIssue ?? null"
              :checking="couponChecking"
              @removed="removeCoupon"
            />
          </template>
          <div v-if="couponError" class="shop-coupon-blocked" role="alert">
            <p class="upload-error">
              <i class="pi pi-exclamation-circle" aria-hidden="true"></i
              ><span>Code {{ couponCode }}: {{ couponError }}</span>
            </p>
            <ActionButton
              kind="cancel"
              label="Remove code"
              icon="pi pi-tag"
              compact
              @click="removeCoupon"
            />
          </div>
          <p v-if="formError" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
          </p>
          <Button
            type="submit"
            class="kedak-action shop-checkout-button"
            icon="pi pi-lock"
            :label="submitLabel"
            :loading="busy"
            :disabled="!canSubmit || quoteChecking"
          />
          <p class="settings-note shop-totals-note">
            <i class="pi pi-shield" aria-hidden="true"></i>
            <span
              >By placing your order you agree to our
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
