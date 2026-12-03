<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { errorMessage, fieldError, NotFoundError } from '../../../services/errors'
import { confirmAction, formatDate, formatDateTime } from '../../../utils/format'
import DigitalGiftCard from '../../shop/components/DigitalGiftCard.vue'
import GiftCodesCard from '../../shop/components/GiftCodesCard.vue'
import OrderGiftCard from '../../shop/components/OrderGiftCard.vue'
import OrderLines from '../../shop/components/OrderLines.vue'
import OrderStatusPill from '../../shop/components/OrderStatusPill.vue'
import TotalsCard from '../../shop/components/TotalsCard.vue'
import { providerName } from '../../shop/services/checkout'
import { isDigital, paymentLabel, statusMeta } from '../../shop/utils'
import { formatMoney } from '../format'
import { useAdvanceShopOrder, useDecideShopRefund, useShopOrder } from '../queries/shop'
import { SHOP_NEXT_STATUS } from '../services/shop'

/**
 * One shop order (/ops/shop/orders/:id): customer, delivery address, items with their
 * personalisation (logo download), payment, status history, "Advance status" (tracking number
 * required for dispatch) and refund decisions when the customer asked for one. Gift orders show
 * the gift block (the address is the recipient's) and the Pro codes to print on the insert card.
 */
const route = useRoute()
const toast = useToast()
const id = computed(() => String(route.params.id ?? ''))
const query = useShopOrder(id)
const detail = computed(() => query.data.value ?? null)
const order = computed(() => detail.value?.order ?? null)
const loading = computed(() => query.isPending.value)
const notFound = computed(() => query.error.value instanceof NotFoundError)
const loadError = computed(() =>
  query.error.value && !notFound.value
    ? errorMessage(query.error.value, 'The order couldn’t load.')
    : '',
)

const next = computed(() => (order.value ? (SHOP_NEXT_STATUS[order.value.status] ?? null) : null))
const tracking = ref('')
const note = ref('')
watch(
  () => detail.value?.shipping?.trackingNumber,
  (value) => {
    if (value && !tracking.value) tracking.value = value
  },
  { immediate: true },
)
const advance = useAdvanceShopOrder()
const advanceError = ref('')
/** Ready-made products are only made once paid (the API answers 409 payment_required). */
const awaitingPayment = computed(
  () => next.value === 'in-production' && order.value?.payment.status !== 'paid',
)
async function onAdvance() {
  if (!order.value || !next.value) return
  advanceError.value = ''
  if (next.value === 'dispatched' && !tracking.value.trim()) {
    advanceError.value = 'Enter the tracking number to mark it dispatched.'
    return
  }
  const label = statusMeta(next.value).label
  if (!confirmAction(`Move order ${order.value.id} to “${label}”? The customer is emailed.`)) return
  try {
    await advance.mutateAsync({
      id: order.value.id,
      status: next.value,
      trackingNumber: next.value === 'dispatched' ? tracking.value : undefined,
      note: note.value,
    })
    note.value = ''
    toast.add({ severity: 'success', summary: `Moved to ${label}`, life: 2400 })
  } catch (error) {
    advanceError.value =
      fieldError(error, 'trackingNumber') || errorMessage(error, 'The status couldn’t be changed.')
  }
}

const refund = useDecideShopRefund()
const refundNote = ref('')
const refundError = ref('')
async function decide(action: 'approve' | 'decline' | 'complete') {
  if (!order.value) return
  refundError.value = ''
  if (action === 'decline' && !refundNote.value.trim()) {
    refundError.value = 'Add a note for the customer to decline.'
    return
  }
  const verb = action === 'approve' ? 'Approve' : action === 'decline' ? 'Decline' : 'Complete'
  if (!confirmAction(`${verb} the refund for ${order.value.id}?`)) return
  try {
    await refund.mutateAsync({
      id: order.value.id,
      action,
      amount: action === 'approve' ? order.value.refund?.amount : undefined,
      note: refundNote.value.trim() || undefined,
    })
    refundNote.value = ''
    toast.add({ severity: 'success', summary: `Refund ${action}d`, life: 2400 })
  } catch (error) {
    refundError.value = errorMessage(error, 'The refund couldn’t be updated.')
  }
}
const refundState = computed(() => order.value?.refund?.state ?? null)
const giftCodes = computed(() => order.value?.giftCodes ?? [])
/** A gift subscription (phase 4): emailed on payment, no address, no fulfilment steps. */
const digital = computed(() => isDigital(order.value))
const digitalCode = computed(() => (digital.value ? (giftCodes.value[0] ?? null) : null))
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-shop-order-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / SHOP / ORDERS"
      :title="order ? `Order ${order.id}.` : loading ? 'Shop order.' : 'Order not found.'"
      intro="A Kedak shop order."
    >
      <template #below>
        <TextLink :to="{ name: 'ops-shop-orders' }" direction="back">All shop orders</TextLink>
      </template>
    </PageHeader>

    <NoticePanel v-if="notFound" tone="warning" title="That order doesn’t exist">
      <p>Check the reference.</p>
    </NoticePanel>
    <NoticePanel v-else-if="loadError" tone="warning" title="The order couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>

    <div v-else class="order-layout">
      <div class="order-primary">
        <section class="info-card ops-panel" aria-labelledby="ops-shop-customer">
          <div class="ops-panel-head">
            <h2 id="ops-shop-customer">Customer</h2>
            <OrderStatusPill :status="order?.status" :loading="!order" />
          </div>
          <dl class="ops-facts">
            <div>
              <dt>Name</dt>
              <dd>
                <SkeletonText v-if="!detail" width="8rem" />
                <!-- Gift orders: delivery.name is the recipient's; the customer is the buyer. -->
                <template v-else>{{
                  order?.gift ? order.customerName : detail.delivery.name || order?.customerName
                }}</template>
              </dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>
                <SkeletonText v-if="!detail" width="11rem" />
                <a v-else :href="`mailto:${detail.delivery.email}`">{{ detail.delivery.email }}</a>
              </dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>
                <SkeletonText v-if="!detail" width="7rem" />
                <template v-else-if="detail.delivery.phone?.number"
                  >{{ detail.delivery.phone.number }} ({{
                    detail.delivery.phone.countryCode
                  }})</template
                >
                <template v-else>Not given</template>
              </dd>
            </div>
            <div>
              <dt>Placed</dt>
              <dd>
                <SkeletonText v-if="!order" width="7rem" />
                <template v-else>{{ formatDateTime(order.placedAt) }}</template>
              </dd>
            </div>
            <div v-if="digital">
              <dt>Delivery</dt>
              <dd>Digital: emailed to {{ order?.gift?.recipientEmail || 'the recipient' }}</dd>
            </div>
            <div v-else>
              <dt>{{ order?.gift ? 'Deliver to (recipient)' : 'Deliver to' }}</dt>
              <dd class="ops-shop-address">
                <SkeletonText v-if="!detail" width="10rem" />
                <template v-else>{{ detail.delivery.label }}</template>
              </dd>
            </div>
            <div v-if="detail?.shipping">
              <dt>Carrier</dt>
              <dd>
                {{ detail.shipping.carrier }}
                <template v-if="detail.shipping.service"> · {{ detail.shipping.service }}</template>
                <template v-if="detail.shipping.trackingNumber">
                  · {{ detail.shipping.trackingNumber }}</template
                >
              </dd>
            </div>
          </dl>
        </section>

        <DigitalGiftCard
          v-if="order?.gift && digital"
          :order="order"
          staff
          title-id="ops-shop-gift"
        />
        <OrderGiftCard v-else-if="order?.gift" :gift="order.gift" staff title-id="ops-shop-gift" />

        <OrderLines :lines="order?.lines ?? []" :loading="!order" staff title-id="ops-shop-items" />

        <GiftCodesCard
          v-if="giftCodes.length"
          :codes="giftCodes"
          staff
          :digital="digital"
          title-id="ops-shop-gift-codes"
        />

        <section class="info-card ops-panel" aria-labelledby="ops-shop-history">
          <div class="ops-panel-head">
            <h2 id="ops-shop-history">Status history</h2>
          </div>
          <p v-if="!detail" class="settings-note"><SkeletonText width="12rem" /></p>
          <ol v-else-if="detail.productionHistory.length" class="ops-timeline">
            <li v-for="(event, index) in [...detail.productionHistory].reverse()" :key="index">
              <span class="ops-timeline-dot" aria-hidden="true"></span>
              <div>
                <p class="ops-timeline-title">
                  {{ statusMeta(event.toStatus).label }}
                  <small>from {{ statusMeta(event.fromStatus).label }}</small>
                </p>
                <p class="ops-timeline-meta">
                  {{ formatDateTime(event.createdAt) }}
                  <template v-if="event.actor"> · {{ event.actor }}</template>
                  <template v-if="event.trackingNumber">
                    · Tracking {{ event.trackingNumber }}</template
                  >
                </p>
                <p v-if="event.note" class="ops-timeline-note">{{ event.note }}</p>
              </div>
            </li>
          </ol>
          <p v-else class="settings-note">
            No changes yet: placed {{ order ? formatDate(order.placedAt) : '' }}.
          </p>
        </section>
      </div>

      <aside class="order-secondary">
        <section class="info-card ops-panel" aria-labelledby="ops-shop-advance">
          <div class="ops-panel-head">
            <h2 id="ops-shop-advance">Advance status</h2>
          </div>
          <p v-if="!order" class="settings-note"><SkeletonText width="10rem" /></p>
          <p v-else-if="digital" class="settings-note">
            <i class="pi pi-envelope" aria-hidden="true"></i>
            <span
              >Digital gift: nothing to make or ship. It is marked delivered when it’s paid and the
              gift email goes out.</span
            >
          </p>
          <template v-else-if="next">
            <p class="settings-note">
              <span
                >Next: <strong>{{ statusMeta(next).label }}</strong>. The customer gets an email.
                <template v-if="awaitingPayment"
                  ><br />Not paid yet: production can start once the customer has paid.</template
                ></span
              >
            </p>
            <div v-if="next === 'dispatched'" class="people-field">
              <FloatLabel class="checkout-float-label" variant="in">
                <InputText id="ops-shop-tracking" v-model="tracking" maxlength="64" />
                <label for="ops-shop-tracking">Tracking number</label>
              </FloatLabel>
            </div>
            <div class="people-field">
              <FloatLabel class="checkout-float-label" variant="in">
                <Textarea id="ops-shop-note" v-model="note" rows="2" auto-resize maxlength="500" />
                <label for="ops-shop-note">Internal note (optional)</label>
              </FloatLabel>
            </div>
            <Button
              class="kedak-action"
              icon="pi pi-arrow-right"
              :label="`Mark ${statusMeta(next).label.toLowerCase()}`"
              :loading="advance.isPending.value"
              :disabled="awaitingPayment"
              @click="onAdvance"
            />
            <p v-if="advanceError" class="upload-error" role="alert">
              <i class="pi pi-exclamation-circle" aria-hidden="true"></i
              ><span>{{ advanceError }}</span>
            </p>
          </template>
          <p v-else class="settings-note">
            No next step: this order is {{ statusMeta(order.status).label.toLowerCase() }}.
          </p>
        </section>

        <TotalsCard
          title="Payment"
          title-id="ops-shop-payment"
          :subtotal="order?.subtotal"
          :discount="order?.discount"
          :coupon-code="order?.couponCode"
          :delivery="order?.delivery"
          :total="order?.total"
          :loading="!order"
          :no-delivery="digital"
        >
          <p class="settings-note shop-totals-note">
            <SkeletonText v-if="!order" width="8rem" />
            <template v-else>
              <i
                :class="
                  order.payment.status === 'paid' ? 'pi pi-check-circle' : 'pi pi-info-circle'
                "
                aria-hidden="true"
              ></i>
              <span
                >{{ paymentLabel(order, providerName) }}
                <template v-if="detail?.paymentReminders?.sent">
                  · {{ detail.paymentReminders.sent }} reminder{{
                    detail.paymentReminders.sent === 1 ? '' : 's'
                  }}
                  sent</template
                ></span
              >
            </template>
          </p>
        </TotalsCard>

        <section
          v-if="order?.cancellation || order?.refund"
          class="info-card ops-panel"
          aria-labelledby="ops-shop-refund"
        >
          <div class="ops-panel-head">
            <h2 id="ops-shop-refund">{{ order.cancellation ? 'Cancellation' : 'Refund' }}</h2>
          </div>
          <p class="settings-note">
            <strong>{{ order.cancellation?.reason ?? order.refund?.reason }}</strong>
            <template v-if="order.cancellation?.details || order.refund?.details">
              — “{{ order.cancellation?.details || order.refund?.details }}”</template
            >
          </p>
          <p v-if="order.refund" class="settings-note">
            Refund {{ order.refund.state }} · up to {{ formatMoney(order.refund.amount) }}
          </p>
          <p v-if="digitalCode" class="settings-note">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            <span v-if="digitalCode.status === 'redeemed'"
              >The gift code {{ digitalCode.code }} was already redeemed. A refund doesn’t take the
              plan away: it stays until the gift ends.</span
            >
            <span v-else
              >Cancelling or refunding voids the unredeemed code {{ digitalCode.code }}.</span
            >
          </p>
          <template v-if="refundState === 'requested' || refundState === 'approved'">
            <div class="people-field">
              <FloatLabel class="checkout-float-label" variant="in">
                <Textarea
                  id="ops-shop-refund-note"
                  v-model="refundNote"
                  rows="2"
                  auto-resize
                  maxlength="500"
                />
                <label for="ops-shop-refund-note">Note to the customer</label>
              </FloatLabel>
            </div>
            <div class="ops-card-action-list">
              <Button
                v-if="refundState === 'requested'"
                class="kedak-action"
                icon="pi pi-check"
                label="Approve refund"
                :loading="refund.isPending.value"
                @click="decide('approve')"
              />
              <Button
                v-else
                class="kedak-action"
                icon="pi pi-wallet"
                label="Mark refund completed"
                :loading="refund.isPending.value"
                @click="decide('complete')"
              />
              <ActionButton
                v-if="refundState === 'requested'"
                kind="delete"
                icon="pi pi-times-circle"
                label="Decline refund"
                full
                class="person-danger-soft"
                :disabled="refund.isPending.value"
                @click="decide('decline')"
              />
            </div>
            <p v-if="refundError" class="upload-error" role="alert">
              <i class="pi pi-exclamation-circle" aria-hidden="true"></i
              ><span>{{ refundError }}</span>
            </p>
          </template>
        </section>
      </aside>
    </div>
  </main>
</template>
