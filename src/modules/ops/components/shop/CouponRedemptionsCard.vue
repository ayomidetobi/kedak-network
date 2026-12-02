<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import SkeletonRows from '../../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { errorMessage } from '../../../../services/errors'
import { formatDateTime, formatRelative } from '../../../../utils/format'
import OpsPager from '../OpsPager.vue'
import StatusBadge from '../StatusBadge.vue'
import { usePagedQuery } from '../../composables/usePagedQuery'
import { formatMoney } from '../../format'
import { couponKeys } from '../../queries/coupons'
import { findRedemptions } from '../../services/coupons'

/**
 * Orders that used a coupon (GET /ops/coupons/{code}/redemptions): reserved at placement,
 * redeemed once paid, released when the order is cancelled or closed unpaid.
 */
const props = defineProps<{ code: string }>()

const size = ref(20)
const list = usePagedQuery({
  queryKey: (f) => couponKeys.redemptions(props.code, f),
  filters: computed(() => ({ code: props.code })),
  fetchPage: (query) => findRedemptions(props.code, query),
  pageSize: size,
})
const loadError = computed(() =>
  list.error.value ? errorMessage(list.error.value, 'Redemptions couldn’t load.') : '',
)
</script>

<template>
  <section class="info-card ops-panel ops-queue" aria-labelledby="ops-coupon-redemptions">
    <div class="ops-panel-head">
      <h2 id="ops-coupon-redemptions">Redemptions</h2>
    </div>
    <p v-if="loadError" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ loadError }}</span>
    </p>
    <template v-else>
      <div class="ops-redemption-head" aria-hidden="true">
        <span>Order</span><span>Discount</span><span>Status</span><span>When</span>
      </div>
      <ul class="ops-rows" :class="{ 'is-stale': list.stale.value }">
        <SkeletonRows v-if="list.pending.value" :rows="3" label="Loading redemptions">
          <li class="ops-redemption-row">
            <div class="ops-row">
              <span class="ops-row-main">
                <strong><SkeletonText width="5rem" /></strong>
                <small><SkeletonText width="9rem" /></small>
              </span>
              <span class="ops-row-meta ops-redemption-discount"
                ><strong><SkeletonText width="3rem" /></strong
              ></span>
              <span class="ops-redemption-status"><StatusBadge kind="redemption" loading /></span>
              <span class="ops-row-meta ops-redemption-date"
                ><small><SkeletonText width="4rem" /></small
              ></span>
            </div>
          </li>
        </SkeletonRows>
        <template v-else>
          <li v-for="row in list.items.value" :key="row.orderId" class="ops-redemption-row">
            <RouterLink
              :to="{ name: 'ops-shop-order', params: { id: row.orderId } }"
              class="ops-row"
            >
              <span class="ops-row-main">
                <strong>{{ row.orderId }}</strong>
                <small>{{ row.email }}</small>
              </span>
              <span class="ops-row-meta ops-redemption-discount"
                ><strong>−{{ formatMoney(row.discount) }}</strong></span
              >
              <span class="ops-redemption-status"
                ><StatusBadge kind="redemption" :status="row.status"
              /></span>
              <span class="ops-row-meta ops-redemption-date"
                ><small
                  ><time :datetime="row.at" :title="formatDateTime(row.at)">{{
                    formatRelative(row.at)
                  }}</time></small
                ></span
              >
            </RouterLink>
          </li>
        </template>
      </ul>
      <p v-if="!list.pending.value && !list.items.value.length" class="settings-note">
        <i class="pi pi-ticket" aria-hidden="true"></i>
        <span>No orders have used this code yet.</span>
      </p>
      <OpsPager
        v-if="list.hasNext.value || list.hasPrev.value"
        :paging="list"
        label="Redemptions"
        :show-page-size="false"
        scroll-to="ops-coupon-redemptions"
      />
    </template>
  </section>
</template>
