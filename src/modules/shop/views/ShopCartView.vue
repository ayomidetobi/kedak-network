<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import EmptyState from '../../../components/EmptyState.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import { errorMessage } from '../../../services/errors'
import { useShopCart } from '../cart'
import CartLineRow from '../components/CartLineRow.vue'
import CouponField from '../components/CouponField.vue'
import TotalsCard from '../components/TotalsCard.vue'
import { useCartValidation } from '../queries'
import type { CartIssue } from '../types'
import { useAuthStore } from '../../../stores/auth'

/**
 * /shop/cart: the lines kept in this browser, checked by the API (POST /cart/validate) for
 * prices, stock, personalisation and the discount code. Blocking issues show on their line and
 * stop checkout; a coupon issue is only shown (the customer can remove the code).
 */
const router = useRouter()
const auth = useAuthStore()
/** Checkout needs a Kedak account: signed-out visitors log in (or sign up) and come back. */
const CHECKOUT_PATH = '/shop/checkout'
const cart = useShopCart()
const { lines, items, couponCode } = storeToRefs(cart)
const validation = useCartValidation(items, () => ({ couponCode: couponCode.value }))
const result = computed(() => validation.data.value ?? null)
const pricing = computed(() => validation.isPending.value && lines.value.length > 0)
const stale = computed(() => validation.isPlaceholderData.value || validation.isFetching.value)

function itemResult(index: number) {
  return result.value?.items.find((item) => item.index === index) ?? null
}
/**
 * A gift subscription line from an old tab (phase 4): show the API's issue, or the same message
 * when the API didn't flag it (e.g. it's the only line). It's bought from the Gift page instead.
 */
const GIFT_ALONE: CartIssue = {
  code: 'gift_subscription_alone',
  message: 'Buy a gift subscription on its own, from the Gift page. Remove it here to continue.',
}
function lineIssues(index: number): CartIssue[] {
  const issues = itemResult(index)?.issues ?? []
  if (!lines.value[index]?.giftSubscription || issues.length) return issues
  return [GIFT_ALONE]
}
const canCheckout = computed(
  () =>
    Boolean(result.value?.canCheckout) &&
    !cart.hasGiftSubscription &&
    !stale.value &&
    lines.value.length > 0,
)
const checkError = computed(() =>
  validation.isError.value
    ? errorMessage(validation.error.value, 'We couldn’t check your cart. Please try again.')
    : '',
)
/** Pricing a newly applied (or removed) code. */
const couponChecking = computed(() => Boolean(couponCode.value) && stale.value)
const issueCount = computed(() =>
  lines.value.reduce((sum, _line, index) => sum + lineIssues(index).length, 0),
)
</script>

<template>
  <main class="journey-main ops-main connect-page shop-page shop-cart-page">
    <PageHeader
      eyebrow="KEDAK / SHOP / CART"
      title="Your cart."
      intro="Check your items and personalisation. Prices and stock are confirmed before you pay."
    >
      <template #below>
        <TextLink :to="{ name: 'shop' }" direction="back">Continue shopping</TextLink>
      </template>
    </PageHeader>

    <section v-if="!lines.length" class="info-card">
      <EmptyState
        icon="pi pi-shopping-bag"
        title="Your cart is empty"
        text="Pick a card, tag or stand to get started."
      >
        <Button
          as="router-link"
          :to="{ name: 'shop' }"
          class="kedak-action"
          label="Go to the shop"
        />
      </EmptyState>
    </section>

    <div v-else class="order-layout">
      <div class="order-primary">
        <section class="info-card ops-panel" aria-labelledby="shop-cart-items">
          <h2 id="shop-cart-items">Items</h2>
          <ul class="shop-lines" :class="{ 'is-stale': stale && !pricing }">
            <CartLineRow
              v-for="(line, index) in lines"
              :key="line.id"
              :line="line"
              :line-total="itemResult(index)?.lineTotal ?? null"
              :issues="lineIssues(index)"
              :pricing="pricing"
              @quantity="cart.setQuantity(line.id, $event)"
              @remove="cart.remove(line.id)"
            />
          </ul>
        </section>
      </div>
      <aside class="order-secondary">
        <TotalsCard
          :subtotal="result?.subtotal"
          :discount="couponCode ? result?.discount : null"
          :coupon-code="result?.coupon?.code ?? couponCode"
          :delivery="result?.delivery"
          :total="result?.total"
          delivery-label="Delivery (estimate)"
          :loading="pricing"
        >
          <template #before>
            <CouponField
              :coupon="result?.coupon ?? null"
              :issue="result?.couponIssue ?? null"
              :checking="couponChecking"
            />
          </template>
          <p class="settings-note shop-totals-note">
            <i class="pi pi-truck" aria-hidden="true"></i>
            <span>The delivery price for your address is shown at checkout.</span>
          </p>
          <p v-if="checkError" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ checkError }}</span>
          </p>
          <p
            v-else-if="result && (!result.canCheckout || cart.hasGiftSubscription)"
            class="upload-error"
            role="alert"
          >
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
            <span
              >{{ issueCount === 1 ? 'One item needs' : 'Some items need' }} attention before you
              can check out.</span
            >
          </p>
          <template v-if="auth.isSignedIn">
            <Button
              type="button"
              class="kedak-action shop-checkout-button"
              icon="pi pi-lock"
              label="Checkout"
              :disabled="!canCheckout"
              @click="router.push({ name: 'shop-checkout' })"
            />
            <TextLink :to="{ name: 'shop' }">Continue shopping</TextLink>
          </template>
          <template v-else>
            <p class="settings-note shop-account-note">
              <i class="pi pi-user" aria-hidden="true"></i>
              <span
                >You need a free Kedak account to check out. Your cart is kept while you log in or
                sign up.</span
              >
            </p>
            <Button
              type="button"
              class="kedak-action shop-checkout-button"
              icon="pi pi-sign-in"
              label="Log in to check out"
              :disabled="!canCheckout"
              @click="router.push({ name: 'login', query: { redirect: CHECKOUT_PATH } })"
            />
            <TextLink :to="{ name: 'signup', query: { redirect: CHECKOUT_PATH } }"
              >Create a free account</TextLink
            >
          </template>
        </TotalsCard>
      </aside>
    </div>
  </main>
</template>
