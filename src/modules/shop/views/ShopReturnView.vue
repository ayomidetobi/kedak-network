<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import { errorMessage } from '../../../services/errors'
import { useShopCart } from '../cart'
import { clearGiftChoice } from '../../../marketing/gift/giftChoice'
import DigitalGiftCard from '../components/DigitalGiftCard.vue'
import GiftCodesCard from '../components/GiftCodesCard.vue'
import OrderGiftCard from '../components/OrderGiftCard.vue'
import OrderLines from '../components/OrderLines.vue'
import OrderLookupForm from '../components/OrderLookupForm.vue'
import PayNowPanel from '../components/PayNowPanel.vue'
import TotalsCard from '../components/TotalsCard.vue'
import { useConfirmPayment, useOrder } from '../queries'
import { providerName } from '../services/checkout'
import {
  clearPaymentHandoff,
  normaliseReference,
  pendingOrderId,
  restoreAfterPaymentRedirect,
} from '../services/orderAccess'
import type { Order } from '../types'
import { canPay, isDigital, isNoOrderAccess, paymentLabel, visibleGiftCodes } from '../utils'

/**
 * /shop/checkout/return?order={ref}&payment=return|cancelled — where Stripe/Paystack send the
 * customer back. Restores a guest's order token, asks the API to confirm the payment with the
 * provider (retrying while the webhook lands), then shows the confirmation. Cancelled or still
 * pending: says so and offers Pay now. The cart is emptied once the payment is confirmed.
 */
const route = useRoute()
const router = useRouter()
const cart = useShopCart()

const reference = computed(() =>
  normaliseReference(typeof route.query.order === 'string' ? route.query.order : ''),
)
const mode = typeof route.query.payment === 'string' ? route.query.payment : ''
if (reference.value) restoreAfterPaymentRedirect(reference.value)

const query = useOrder(reference)
const order = computed<Order | null>(() => query.data.value ?? null)
const loading = computed(() => query.canRequest.value && query.isPending.value)
const noAccess = computed(() => !query.canRequest.value || isNoOrderAccess(query.error.value))
const loadError = computed(() =>
  query.error.value && !noAccess.value
    ? errorMessage(query.error.value, 'We couldn’t load your order.')
    : '',
)

type State = 'idle' | 'confirming' | 'paid' | 'pending' | 'cancelled'
const state = ref<State>('idle')
const confirm = useConfirmPayment()
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function confirmWithProvider() {
  state.value = 'confirming'
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      const updated = await confirm.mutateAsync(reference.value)
      if (updated.payment.status === 'paid') {
        state.value = 'paid'
        return
      }
    } catch {
      // No access (token lost) or provider unreachable: fall through to "pending".
    }
    await wait(2500)
  }
  state.value = 'pending'
}

onMounted(() => {
  if (!reference.value) return
  // Keep the URL clean on reload/share: the order stays, the one-off payment flag goes.
  void router.replace({ query: { order: reference.value } })
  if (mode === 'cancelled') state.value = 'cancelled'
  else if (mode === 'return') void confirmWithProvider()
})

// Paid: this cart was ordered, so empty it and forget the checkout handoff.
const paid = computed(() => order.value?.payment.status === 'paid')
/** A gift subscription (phase 4): emailed, nothing ships, the shop cart isn't involved. */
const digital = computed(() => isDigital(order.value))
watch(
  paid,
  (value) => {
    if (!value) return
    const pending = pendingOrderId()
    if (digital.value) {
      // The gift was bought on its own: forget the chosen gift, keep the shop cart.
      if (!pending || normaliseReference(pending) === reference.value) clearPaymentHandoff()
      clearGiftChoice()
      try {
        sessionStorage.removeItem('kedak-gift-checkout-contact')
      } catch {
        // Nothing to clear.
      }
      return
    }
    if (!pending || normaliseReference(pending) === reference.value) {
      cart.clear()
      clearPaymentHandoff()
      try {
        sessionStorage.removeItem('kedak-shop-checkout-details')
      } catch {
        // Nothing to clear.
      }
    }
  },
  { immediate: true },
)

const giftCodes = computed(() => visibleGiftCodes(order.value))

const firstName = computed(() => order.value?.customerName.split(' ')[0] ?? '')
const title = computed(() => {
  if (state.value === 'confirming') return 'Confirming your payment…'
  if (paid.value) return firstName.value ? `Thank you, ${firstName.value}.` : 'Thank you.'
  if (state.value === 'cancelled') return 'Payment cancelled.'
  if (state.value === 'pending') return 'Payment processing.'
  return 'Your order.'
})

function onFound(found: Order) {
  if (normaliseReference(found.id) !== reference.value)
    void router.replace({ query: { order: found.id } })
}
</script>

<template>
  <main class="journey-main ops-main connect-page shop-page shop-return-page">
    <PageHeader
      :eyebrow="`KEDAK / SHOP / ORDER ${reference || ''}`.trim()"
      :title="title"
      :intro="
        paid && digital
          ? `We’ve emailed your gift to ${order?.gift?.recipientName ?? 'them'}. Your receipt is on its way to you.`
          : paid
            ? 'Your order is confirmed. We’ve emailed you a receipt and will keep you posted.'
            : undefined
      "
    />

    <NoticePanel v-if="!reference" tone="warning" title="We couldn’t tell which order this is">
      <p>Find it with the reference from your confirmation email.</p>
    </NoticePanel>

    <NoticePanel
      v-if="state === 'confirming'"
      tone="progress"
      title="Checking with the payment provider"
    >
      <p>This usually takes a few seconds.</p>
    </NoticePanel>
    <NoticePanel
      v-else-if="state === 'pending' && !paid"
      tone="info"
      icon="pi pi-clock"
      title="We haven’t had confirmation yet"
    >
      <p>
        Bank transfers can take a few minutes. We’ll email you when the payment arrives, and your
        order page will show it as paid.
      </p>
      <template #actions>
        <Button
          class="kedak-action"
          label="Check again"
          icon="pi pi-refresh"
          @click="confirmWithProvider"
        />
        <TextLink :to="{ name: 'shop-order', params: { reference } }">View your order</TextLink>
      </template>
    </NoticePanel>
    <NoticePanel
      v-else-if="state === 'cancelled' && !paid"
      tone="warning"
      icon="pi pi-times-circle"
      title="Your payment was cancelled"
    >
      <p>
        Nothing was charged. Your order {{ reference }} is saved: pay below, or go back to your cart
        to change something.
      </p>
      <template #actions>
        <TextLink v-if="digital" :to="{ name: 'gift', hash: '#give' }" direction="back"
          >Change your gift</TextLink
        >
        <TextLink v-else :to="{ name: 'shop-cart' }" direction="back">Back to cart</TextLink>
      </template>
    </NoticePanel>

    <section v-if="reference && noAccess && !loading" class="info-card ops-panel shop-lookup">
      <h2>Find your order</h2>
      <p class="settings-note">
        Enter your order reference and the email you used at checkout to see it.
      </p>
      <OrderLookupForm :initial-reference="reference" @found="onFound" />
    </section>
    <NoticePanel v-else-if="loadError" tone="warning" title="Your order couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>

    <div v-else-if="reference && (loading || order)" class="order-layout">
      <div class="order-primary">
        <PayNowPanel v-if="order && canPay(order) && state !== 'confirming'" :order="order" />
        <NoticePanel
          v-if="order && digital && paid"
          icon="pi pi-envelope"
          :title="`We’ve emailed your gift to ${order.gift?.recipientName ?? 'them'}.`"
        >
          <p>
            {{ order.gift?.recipientEmail }} has it now, with your message and a button to redeem
            it. Their plan starts the day they redeem it. Not there? Ask them to check their spam
            folder, or resend it.
          </p>
        </NoticePanel>
        <GiftCodesCard v-if="giftCodes.length" :codes="giftCodes" :digital="digital" />
        <OrderLines :lines="order?.lines ?? []" :loading="!order" />
        <section v-if="digital" class="info-card ops-panel" aria-labelledby="shop-next-title">
          <h2 id="shop-next-title">What happens next</h2>
          <ol class="shop-next-steps">
            <li>
              <i class="pi pi-envelope" aria-hidden="true"></i>
              <span>We email you the receipt, and them the gift as soon as it’s paid.</span>
            </li>
            <li>
              <i class="pi pi-gift" aria-hidden="true"></i>
              <span>They press “Redeem your gift” (or enter the code at kedak.site/gift).</span>
            </li>
            <li>
              <i class="pi pi-bolt" aria-hidden="true"></i>
              <span>Their plan starts that day and runs for the months you chose.</span>
            </li>
          </ol>
        </section>
        <section v-else class="info-card ops-panel" aria-labelledby="shop-next-title">
          <h2 id="shop-next-title">What happens next</h2>
          <ol class="shop-next-steps">
            <li>
              <i class="pi pi-envelope" aria-hidden="true"></i>
              <span>We email your order confirmation and receipt.</span>
            </li>
            <li>
              <i class="pi pi-cog" aria-hidden="true"></i>
              <span>We make and check your items, with your personalisation.</span>
            </li>
            <li>
              <i class="pi pi-truck" aria-hidden="true"></i>
              <span v-if="order?.gift"
                >We ship to {{ order.gift.recipientName }} with tracked delivery and email you the
                tracking number.</span
              >
              <span v-else>We ship with tracked delivery and email you the tracking number.</span>
            </li>
          </ol>
        </section>
      </div>
      <aside class="order-secondary">
        <TotalsCard
          :subtotal="order?.subtotal"
          :discount="order?.discount"
          :coupon-code="order?.couponCode"
          :delivery="order?.delivery"
          :total="order?.total"
          :loading="!order"
          :no-delivery="digital"
        >
          <p v-if="order" class="settings-note shop-totals-note">
            <i
              :class="order.payment.status === 'paid' ? 'pi pi-check-circle' : 'pi pi-info-circle'"
              aria-hidden="true"
            ></i>
            <span>{{
              state === 'pending' && order.payment.status === 'not-collected'
                ? 'Processing'
                : paymentLabel(order, providerName)
            }}</span>
          </p>
          <Button
            as="router-link"
            :to="{ name: 'shop-order', params: { reference } }"
            class="kedak-action"
            label="View your order"
          />
          <TextLink v-if="digital" :to="{ name: 'gift' }">Back to the Gift page</TextLink>
          <TextLink v-else :to="{ name: 'shop' }">Continue shopping</TextLink>
        </TotalsCard>
        <DigitalGiftCard v-if="order?.gift && digital" :order="order" />
        <OrderGiftCard v-else-if="order?.gift" :gift="order.gift" />
      </aside>
    </div>
  </main>
</template>
