<script setup lang="ts">
import { RouterLink } from 'vue-router'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import StatusBadge from '../StatusBadge.vue'
import type { StaffCoupon } from '../../services/coupons'
import {
  couponDatesLabel,
  couponScopeLabel,
  couponUsesLabel,
  couponValueLabel,
} from './couponDisplay'

/** One coupon in the ops list. `loading` = the same row with placeholders. */
const props = withDefaults(
  defineProps<{ coupon?: StaffCoupon | null; currency?: string; loading?: boolean }>(),
  { coupon: null, currency: 'EUR', loading: false },
)
</script>

<template>
  <li class="ops-coupon-row">
    <component
      :is="props.coupon ? RouterLink : 'div'"
      :to="
        props.coupon ? { name: 'ops-shop-coupon', params: { code: props.coupon.code } } : undefined
      "
      class="ops-row"
    >
      <span class="ops-row-main">
        <strong class="ops-coupon-code">
          <SkeletonText v-if="!props.coupon" width="6rem" />
          <template v-else>{{ props.coupon.code }}</template>
        </strong>
        <small>
          <SkeletonText v-if="!props.coupon" width="10rem" />
          <template v-else>{{ props.coupon.description || 'No note' }}</template>
        </small>
      </span>
      <span class="ops-row-meta ops-coupon-value">
        <strong>
          <SkeletonText v-if="!props.coupon" width="4rem" />
          <template v-else>{{ couponValueLabel(props.coupon, props.currency) }}</template>
        </strong>
        <small>
          <SkeletonText v-if="!props.coupon" width="5rem" />
          <template v-else>{{ couponScopeLabel(props.coupon, props.currency) }}</template>
        </small>
      </span>
      <span class="ops-coupon-status">
        <StatusBadge kind="coupon" :status="props.coupon?.status" :loading="!props.coupon" />
      </span>
      <span class="ops-row-meta ops-coupon-uses">
        <strong>
          <SkeletonText v-if="!props.coupon" width="2.5rem" />
          <template v-else>{{ couponUsesLabel(props.coupon) }}</template>
        </strong>
        <small>uses</small>
      </span>
      <span class="ops-row-meta ops-coupon-dates">
        <small>
          <SkeletonText v-if="!props.coupon" width="7rem" />
          <template v-else>{{ couponDatesLabel(props.coupon) }}</template>
        </small>
      </span>
      <i class="pi pi-chevron-right ops-row-chevron" aria-hidden="true"></i>
    </component>
  </li>
</template>
