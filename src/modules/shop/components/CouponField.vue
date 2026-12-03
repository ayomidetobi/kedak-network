<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import { storeToRefs } from 'pinia'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import ActionButton from '../../../components/ActionButton.vue'
import BarsLoader from '../../../components/BarsLoader.vue'
import { COUPON_CODE_PATTERN, normaliseCouponCode, useShopCart } from '../cart'
import type { AppliedCoupon, CouponIssue } from '../types'
import { formatMoney } from '../utils'

/**
 * Discount code in the summary (cart and checkout). "Have a discount code?" opens the field;
 * Apply keeps the code with the cart (localStorage) and POST /cart/validate prices it. The
 * applied code shows as a chip with Remove. A coupon issue is only information (it never blocks
 * checkout): its message shows under the chip.
 */
const props = withDefaults(
  defineProps<{
    coupon?: AppliedCoupon | null
    issue?: CouponIssue | null
    /** The cart is being priced with the current code. */
    checking?: boolean
    /**
     * Gift subscription checkout: the code is `code` instead of the cart's, and Apply / Remove
     * only emit `apply` / `removed`.
     */
    detached?: boolean
    code?: string | null
  }>(),
  { coupon: null, issue: null, checking: false, detached: false, code: null },
)
const emit = defineEmits<{ removed: []; apply: [code: string] }>()

const cart = useShopCart()
const { couponCode: cartCode } = storeToRefs(cart)
const couponCode = computed(() => (props.detached ? props.code : cartCode.value))

const open = ref(false)
const typed = ref('')
const localError = ref('')
const inputId = useId()
const errorId = useId()

const applied = computed(() =>
  props.coupon && props.coupon.code === couponCode.value ? props.coupon : null,
)
const message = computed(() => {
  if (props.checking || applied.value) return ''
  return props.issue?.message ?? ''
})

const summary = computed(() => {
  const coupon = applied.value
  if (!coupon) return ''
  const off =
    coupon.kind === 'percent' && coupon.percentOff !== null
      ? `${coupon.percentOff}% off`
      : coupon.amountOff
        ? `${formatMoney(coupon.amountOff)} off`
        : 'Discount'
  return coupon.productSlugs.length ? `${off} selected items` : off
})

async function reveal() {
  open.value = true
  await nextTick()
  document.getElementById(inputId)?.focus()
}

function apply() {
  const code = normaliseCouponCode(typed.value)
  if (!code) {
    localError.value = 'Enter your discount code.'
    return
  }
  if (!COUPON_CODE_PATTERN.test(code)) {
    localError.value = 'Codes are 3 to 32 letters, numbers or hyphens.'
    return
  }
  localError.value = ''
  if (props.detached) emit('apply', code)
  else cart.setCoupon(code)
  typed.value = ''
  open.value = false
}

function remove() {
  if (!props.detached) cart.removeCoupon()
  emit('removed')
}
</script>

<template>
  <div class="shop-coupon">
    <template v-if="couponCode">
      <div
        class="shop-coupon-chip"
        :class="{ 'is-applied': applied, 'is-issue': !applied && !props.checking && message }"
      >
        <i
          :class="applied || props.checking ? 'pi pi-tag' : 'pi pi-exclamation-triangle'"
          aria-hidden="true"
        ></i>
        <span class="shop-coupon-chip-text">
          <strong>{{ couponCode }}</strong>
          <small v-if="props.checking" class="shop-coupon-checking"
            ><BarsLoader label="Checking the code" /> Checking…</small
          >
          <small v-else-if="applied">{{ summary }}</small>
          <small v-else>Not applied</small>
        </span>
        <button
          type="button"
          class="shop-coupon-remove"
          :aria-label="`Remove code ${couponCode}`"
          @click="remove"
        >
          <i class="pi pi-times" aria-hidden="true"></i>
          <span>Remove</span>
        </button>
      </div>
      <p v-if="message" class="shop-coupon-issue" role="status">
        <i class="pi pi-info-circle" aria-hidden="true"></i><span>{{ message }}</span>
      </p>
    </template>

    <button
      v-else-if="!open"
      type="button"
      class="text-link text-link--forward shop-coupon-toggle"
      :aria-expanded="false"
      @click="reveal"
    >
      <span class="text-link-label">Have a discount code?</span>
      <svg
        class="text-link-arrow"
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M3 8h10M9 4l4 4-4 4" />
      </svg>
    </button>

    <div v-else class="shop-coupon-form" role="group" aria-label="Discount code">
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="inputId"
            v-model="typed"
            maxlength="32"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
            :invalid="Boolean(localError)"
            :aria-invalid="Boolean(localError)"
            :aria-describedby="localError ? errorId : undefined"
            @keydown.enter.prevent="apply"
            @keydown.esc="open = false"
          />
          <label :for="inputId">Discount code</label>
        </FloatLabel>
        <small v-if="localError" :id="errorId" class="ops-field-error">{{ localError }}</small>
      </div>
      <ActionButton kind="save" type="button" label="Apply" icon="pi pi-check" @click="apply" />
    </div>
  </div>
</template>
