<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { errorMessage } from '../../../services/errors'
import { useAuthStore } from '../../../stores/auth'
import { formatDate } from '../../../utils/format'
import CancelOrderDialog from '../components/CancelOrderDialog.vue'
import DigitalGiftCard from '../components/DigitalGiftCard.vue'
import GiftCodesCard from '../components/GiftCodesCard.vue'
import OrderGiftCard from '../components/OrderGiftCard.vue'
import OrderLines from '../components/OrderLines.vue'
import OrderLookupForm from '../components/OrderLookupForm.vue'
import OrderStatusPill from '../components/OrderStatusPill.vue'
import OrderTimeline from '../components/OrderTimeline.vue'
import PayNowPanel from '../components/PayNowPanel.vue'
import TotalsCard from '../components/TotalsCard.vue'
import { useOrder, useOrderEligibility } from '../queries'
import { providerName } from '../services/checkout'
import { normaliseReference } from '../services/orderAccess'
import type { Order } from '../types'
import {
  canPay,
  isDigital,
  isNoOrderAccess,
  orderHeadline,
  paymentLabel,
  visibleGiftCodes,
} from '../utils'

/**
 * /shop/orders/:reference — the order for its signed-in owner, or a guest holding its access
 * token; anyone else gets the reference + email lookup. Shows progress, tracking, lines and
 * totals, Pay now while unpaid, and Cancel while the order is still `confirmed`. Gift orders show
 * the gift block; paid gift bundles show their Pro codes with Copy buttons.
 */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const auth = useAuthStore()

const reference = computed(() => normaliseReference(String(route.params.reference ?? '')))
const query = useOrder(reference)
const order = computed<Order | null>(() => query.data.value ?? null)
const loading = computed(() => query.canRequest.value && query.isPending.value)
const noAccess = computed(() => !query.canRequest.value || isNoOrderAccess(query.error.value))
const loadError = computed(() =>
  query.error.value && !noAccess.value
    ? errorMessage(query.error.value, 'We couldn’t load this order.')
    : '',
)
const lookupNote = computed(() =>
  auth.isSignedIn && query.error.value
    ? 'This order isn’t linked to your account. If you checked out as a guest, use the reference and email from checkout.'
    : '',
)
/** Digital orders (gift subscriptions, phase 4) read "Gift sent." instead of shipping copy. */
const meta = computed(() => (order.value ? orderHeadline(order.value) : null))
const digital = computed(() => isDigital(order.value))
const giftCodes = computed(() => visibleGiftCodes(order.value))

const eligibility = useOrderEligibility(reference, () => order.value?.status === 'confirmed')
const canCancel = computed(
  () =>
    order.value?.status === 'confirmed' && eligibility.data.value?.cancellation.allowed === true,
)
const cancelBlocked = computed(() =>
  order.value?.status === 'confirmed' && eligibility.data.value?.cancellation.allowed === false
    ? eligibility.data.value.cancellation.message
    : '',
)
const cancelOpen = ref(false)
function onCancelled(updated: Order) {
  toast.add({ severity: 'success', summary: `Order ${updated.id} cancelled`, life: 2400 })
}

function onFound(found: Order) {
  if (normaliseReference(found.id) !== reference.value)
    void router.replace({ name: 'shop-order', params: { reference: found.id } })
}

const progressTitle = computed(() =>
  order.value?.status === 'cancelled'
    ? 'Cancellation'
    : order.value?.status === 'refund-requested' || order.value?.status === 'refunded'
      ? 'Refund'
      : 'Order progress',
)
</script>

<template>
  <main class="journey-main ops-main connect-page shop-page shop-order-page">
    <section v-if="noAccess && !loading" class="shop-locked">
      <PageHeader
        :eyebrow="`KEDAK / SHOP / ORDER ${reference}`"
        title="Find your order."
        intro="Enter your order reference and the email you used at checkout to see its progress."
      />
      <p v-if="lookupNote" class="settings-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i><span>{{ lookupNote }}</span>
      </p>
      <div class="info-card ops-panel shop-lookup">
        <OrderLookupForm :initial-reference="reference" @found="onFound" />
      </div>
    </section>

    <NoticePanel v-else-if="loadError" :level="1" tone="warning" title="This order couldn’t load.">
      <p>{{ loadError }}</p>
      <template #actions>
        <Button
          class="kedak-action"
          label="Try again"
          icon="pi pi-refresh"
          @click="query.refetch()"
        />
      </template>
    </NoticePanel>

    <template v-else>
      <header class="order-header connect-page-header shop-order-header">
        <div>
          <p class="eyebrow">
            KEDAK / SHOP / ORDER {{ reference }} · PLACED
            <SkeletonText v-if="!order" width="5.5rem" />
            <template v-else>{{ formatDate(order.placedAt).toUpperCase() }}</template>
          </p>
          <h1 class="page-title">
            <SkeletonText v-if="!meta" width="14rem" />
            <template v-else>{{ meta.headline }}</template>
          </h1>
          <p class="intro-copy">
            <SkeletonText v-if="!meta" width="20rem" />
            <template v-else>{{ meta.description }}</template>
          </p>
          <TextLink
            :to="auth.isSignedIn ? { name: 'settings', hash: '#settings-shop' } : { name: 'shop' }"
            direction="back"
            >{{ auth.isSignedIn ? 'Your shop orders' : 'Back to the shop' }}</TextLink
          >
        </div>
        <OrderStatusPill :status="order?.status" :loading="!order" />
      </header>

      <div class="order-layout">
        <div class="order-primary">
          <PayNowPanel v-if="order && canPay(order)" :order="order" />

          <section class="info-card account-timeline" aria-labelledby="shop-progress-title">
            <h2 id="shop-progress-title">{{ progressTitle }}</h2>
            <OrderTimeline :order="order" :loading="!order" />
            <p v-if="order?.trackingNumber" class="settings-note shop-tracking">
              <i class="pi pi-truck" aria-hidden="true"></i>
              <span
                >Tracking number <strong>{{ order.trackingNumber }}</strong>
                <template v-if="order.trackingUrl">
                  ·
                  <a :href="order.trackingUrl" target="_blank" rel="noopener"
                    >Track your parcel</a
                  ></template
                ></span
              >
            </p>
          </section>

          <section
            v-if="order?.cancellation || order?.refund"
            class="notice-card"
            aria-labelledby="shop-resolution-title"
          >
            <h2 id="shop-resolution-title">
              {{ order.cancellation ? 'Why it was cancelled' : 'Your refund request' }}
            </h2>
            <p><strong>Reason:</strong> {{ order.cancellation?.reason ?? order.refund?.reason }}</p>
            <p v-if="order.cancellation?.details || order.refund?.details">
              “{{ order.cancellation?.details || order.refund?.details }}”
            </p>
            <p v-if="order.refund?.state === 'declined'">
              <strong>Refund declined.</strong> {{ order.refund.decisionNote }}
            </p>
          </section>

          <GiftCodesCard v-if="giftCodes.length" :codes="giftCodes" :digital="digital" />

          <OrderLines :lines="order?.lines ?? []" :loading="!order" />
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
            <p class="settings-note shop-totals-note">
              <SkeletonText v-if="!order" width="9rem" />
              <template v-else>
                <i
                  :class="
                    order.payment.status === 'paid' ? 'pi pi-check-circle' : 'pi pi-info-circle'
                  "
                  aria-hidden="true"
                ></i>
                <span>{{ paymentLabel(order, providerName) }}</span>
              </template>
            </p>
          </TotalsCard>

          <DigitalGiftCard v-if="order?.gift && digital" :order="order" />
          <OrderGiftCard v-else-if="order?.gift" :gift="order.gift" />

          <section
            v-if="order?.status === 'confirmed'"
            class="info-card ops-panel"
            aria-labelledby="shop-change-title"
          >
            <h2 id="shop-change-title">Need to make a change?</h2>
            <p class="settings-note">
              <span
                >{{
                  digital
                    ? 'You can cancel until the gift is paid and emailed.'
                    : 'You can cancel until we start making your order.'
                }}
                See our
                <RouterLink :to="{ name: 'legal', params: { page: 'refunds' } }"
                  >refund policy</RouterLink
                >.</span
              >
            </p>
            <p v-if="eligibility.isPending.value" class="settings-note">
              <SkeletonText width="8rem" />
            </p>
            <ActionButton
              v-else-if="canCancel"
              kind="delete"
              icon="pi pi-times-circle"
              label="Cancel order"
              full
              class="person-danger-soft"
              @click="cancelOpen = true"
            />
            <p v-else-if="cancelBlocked" class="settings-note">{{ cancelBlocked }}</p>
          </section>
        </aside>
      </div>

      <CancelOrderDialog
        v-if="order"
        v-model:visible="cancelOpen"
        :order="order"
        @cancelled="onCancelled"
      />
    </template>
  </main>
</template>
