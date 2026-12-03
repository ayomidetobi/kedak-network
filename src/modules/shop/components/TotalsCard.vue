<script setup lang="ts">
import { computed } from 'vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { formatMoney } from '../utils'
import type { Money } from '../types'

/**
 * Subtotal, discount (when a coupon applies), delivery and total (house `.order-summary`). Values come from the API; `loading`
 * keeps the rows with placeholders. Extra content (buttons, notes) goes in the default slot.
 */
const props = withDefaults(
  defineProps<{
    title?: string
    subtotal?: Money | null
    /** Coupon discount: the row shows when it's above zero ("Discount (CODE) −€5"). */
    discount?: Money | null
    couponCode?: string | null
    delivery?: Money | null
    total?: Money | null
    deliveryLabel?: string
    /** Shown instead of the delivery amount (e.g. "At checkout"). */
    deliveryPending?: string
    loading?: boolean
    titleId?: string
    /** Digital orders (gift subscriptions): no delivery row. */
    noDelivery?: boolean
  }>(),
  {
    title: 'Summary',
    subtotal: null,
    discount: null,
    couponCode: null,
    delivery: null,
    total: null,
    deliveryLabel: 'Delivery',
    deliveryPending: '',
    loading: false,
    titleId: 'shop-totals-title',
    noDelivery: false,
  },
)

const showDiscount = computed(() =>
  props.loading ? Boolean(props.couponCode) : (props.discount?.amount ?? 0) > 0,
)
const discountLabel = computed(() =>
  props.couponCode ? `Discount (${props.couponCode})` : 'Discount',
)
</script>

<template>
  <section class="info-card order-summary shop-totals" :aria-labelledby="props.titleId">
    <h2 :id="props.titleId">{{ props.title }}</h2>
    <slot name="before" />
    <div class="summary-row">
      <span>Subtotal</span>
      <strong>
        <SkeletonText v-if="props.loading || !props.subtotal" width="3.5rem" />
        <template v-else>{{ formatMoney(props.subtotal) }}</template>
      </strong>
    </div>
    <div v-if="showDiscount" class="summary-row shop-discount-row">
      <span>{{ discountLabel }}</span>
      <strong>
        <SkeletonText v-if="props.loading || !props.discount" width="3rem" />
        <template v-else>−{{ formatMoney(props.discount) }}</template>
      </strong>
    </div>
    <div v-if="!props.noDelivery" class="summary-row">
      <span>{{ props.deliveryLabel }}</span>
      <strong>
        <SkeletonText
          v-if="props.loading || (!props.delivery && !props.deliveryPending)"
          width="3rem"
        />
        <template v-else-if="props.delivery">{{ formatMoney(props.delivery) }}</template>
        <template v-else>{{ props.deliveryPending }}</template>
      </strong>
    </div>
    <div class="summary-total">
      <strong>Total</strong>
      <strong>
        <SkeletonText v-if="props.loading || !props.total" width="4rem" />
        <template v-else>{{ formatMoney(props.total) }}</template>
      </strong>
    </div>
    <slot />
  </section>
</template>
