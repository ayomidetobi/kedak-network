<script setup lang="ts">
import { RouterLink } from 'vue-router'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { formatDate, formatRelative } from '../../../../utils/format'
import OrderStatusPill from '../../../shop/components/OrderStatusPill.vue'
import type { OrderSummary } from '../../../shop/types'
import { formatMoney } from '../../format'

/** One shop order in the ops list. `loading` = same row with placeholders. */
const props = withDefaults(defineProps<{ order?: OrderSummary | null; loading?: boolean }>(), {
  order: null,
  loading: false,
})
</script>

<template>
  <li class="ops-shop-order-row">
    <component
      :is="props.order ? RouterLink : 'div'"
      :to="props.order ? { name: 'ops-shop-order', params: { id: props.order.id } } : undefined"
      class="ops-row"
    >
      <span class="ops-row-main">
        <strong>
          <SkeletonText v-if="!props.order" width="5rem" />
          <template v-else>{{ props.order.id }}</template>
        </strong>
        <small>
          <SkeletonText v-if="!props.order" width="11rem" />
          <template v-else>{{
            [props.order.customerName, props.order.itemsSummary].filter(Boolean).join(' · ')
          }}</template>
        </small>
      </span>
      <span class="ops-row-meta ops-shop-order-total">
        <strong>
          <SkeletonText v-if="!props.order" width="3rem" />
          <template v-else>{{ formatMoney(props.order.total) }}</template>
        </strong>
      </span>
      <span class="ops-shop-order-status">
        <OrderStatusPill :status="props.order?.status" :loading="!props.order" />
      </span>
      <span class="ops-row-meta ops-shop-order-date">
        <small>
          <SkeletonText v-if="!props.order" width="4rem" />
          <time v-else :datetime="props.order.placedAt" :title="formatDate(props.order.placedAt)">{{
            formatRelative(props.order.placedAt)
          }}</time>
        </small>
      </span>
      <i class="pi pi-chevron-right ops-row-chevron" aria-hidden="true"></i>
    </component>
  </li>
</template>
