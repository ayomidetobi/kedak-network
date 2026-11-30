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
import TotalsCard from '../components/TotalsCard.vue'
import { useCartValidation } from '../queries'

/**
 * /shop/cart: the lines kept in this browser, checked by the API (POST /cart/validate) for
 * prices, stock and personalisation. Blocking issues show on their line and stop checkout.
 */
const router = useRouter()
const cart = useShopCart()
const { lines, items } = storeToRefs(cart)
const validation = useCartValidation(items)
const result = computed(() => validation.data.value ?? null)
const pricing = computed(() => validation.isPending.value && lines.value.length > 0)
const stale = computed(() => validation.isPlaceholderData.value || validation.isFetching.value)

function itemResult(index: number) {
  return result.value?.items.find((item) => item.index === index) ?? null
}
const canCheckout = computed(
  () => Boolean(result.value?.canCheckout) && !stale.value && lines.value.length > 0,
)
const checkError = computed(() =>
  validation.isError.value
    ? errorMessage(validation.error.value, 'We couldn’t check your cart. Please try again.')
    : '',
)
const issueCount = computed(
  () => result.value?.items.reduce((sum, item) => sum + item.issues.length, 0) ?? 0,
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
              :issues="itemResult(index)?.issues ?? []"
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
          :delivery="result?.delivery"
          :total="result?.total"
          delivery-label="Delivery (estimate)"
          :loading="pricing"
        >
          <p class="settings-note shop-totals-note">
            <i class="pi pi-truck" aria-hidden="true"></i>
            <span>The delivery price for your address is shown at checkout.</span>
          </p>
          <p v-if="checkError" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ checkError }}</span>
          </p>
          <p v-else-if="result && !result.canCheckout" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
            <span
              >{{ issueCount === 1 ? 'One item needs' : 'Some items need' }} attention before you
              can check out.</span
            >
          </p>
          <Button
            type="button"
            class="kedak-action shop-checkout-button"
            icon="pi pi-lock"
            label="Checkout"
            :disabled="!canCheckout"
            @click="router.push({ name: 'shop-checkout' })"
          />
          <TextLink :to="{ name: 'shop' }">Continue shopping</TextLink>
        </TotalsCard>
      </aside>
    </div>
  </main>
</template>
