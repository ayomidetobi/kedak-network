<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Select from 'primevue/select'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import { errorMessage } from '../../../services/errors'
import type { OrderStatus } from '../../shop/types'
import OpsListToolbar from '../components/OpsListToolbar.vue'
import OpsPager from '../components/OpsPager.vue'
import ShopOrderRow from '../components/shop/ShopOrderRow.vue'
import { useDebouncedSearch, usePagedQuery } from '../composables/usePagedQuery'
import { shopOpsKeys } from '../queries/shop'
import { findShopOrders, type ShopOrderFilters, type ShopOrderSort } from '../services/shop'

/**
 * Shop orders (/ops/shop/orders): products-flow orders only (GET /ops/orders?flow=products),
 * status tabs, search (reference, email, name), sort; one cursor page at a time. Filters live
 * in the URL.
 */
const route = useRoute()
const router = useRouter()
const queryText = (key: string) => {
  const value = route.query[key]
  return typeof value === 'string' ? value : ''
}

type Tab = OrderStatus | 'all'
const TABS: { value: Tab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'in-production', label: 'In production' },
  { value: 'dispatched', label: 'Dispatched' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'refund-requested', label: 'Refund requested' },
]
const SORTS: { value: ShopOrderSort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'total-high', label: 'Total: high to low' },
  { value: 'total-low', label: 'Total: low to high' },
]
const initialTab = queryText('status')
const tab = ref<Tab>(TABS.some((t) => t.value === initialTab) ? (initialTab as Tab) : 'all')
const initialSort = queryText('sort')
const sort = ref<ShopOrderSort>(
  SORTS.some((s) => s.value === initialSort) ? (initialSort as ShopOrderSort) : 'newest',
)
const { search, term, searching } = useDebouncedSearch(queryText('q'))

const filters = computed<ShopOrderFilters>(() => ({
  q: term.value || undefined,
  status: tab.value === 'all' ? undefined : tab.value,
  sort: sort.value,
}))
watch(filters, (f) => {
  const query: Record<string, string> = {}
  if (f.q) query.q = f.q
  if (f.status) query.status = f.status
  if (f.sort && f.sort !== 'newest') query.sort = f.sort
  void router.replace({ query })
})

const list = usePagedQuery({
  queryKey: (f) => shopOpsKeys.orderList(f),
  filters,
  fetchPage: (query) => findShopOrders(query),
})
const loadError = computed(() =>
  list.error.value ? errorMessage(list.error.value, 'Shop orders couldn’t load.') : '',
)
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-shop-orders-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / SHOP / ORDERS"
      title="Shop orders."
      intro="Orders from the Kedak shop. Open one to see the items and personalisation, and to move it along."
    />

    <NoticePanel v-if="loadError" tone="warning" title="Shop orders couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>

    <section v-else class="info-card ops-panel ops-queue" aria-labelledby="ops-shop-orders-title">
      <OpsListToolbar
        v-model:search="search"
        title="Orders"
        title-id="ops-shop-orders-title"
        placeholder="Reference, email or name"
        search-label="Search shop orders"
        :searching="searching"
      >
        <template #filters>
          <div class="ops-cards-filters">
            <Select
              v-model="sort"
              :options="SORTS"
              option-label="label"
              option-value="value"
              class="kedak-select ops-sort"
              aria-label="Sort"
            />
          </div>
        </template>
      </OpsListToolbar>

      <div class="ops-tabs ops-shop-tabs" role="tablist" aria-label="Status">
        <button
          v-for="item in TABS"
          :key="item.value"
          type="button"
          role="tab"
          class="ops-tab"
          :class="{ 'is-active': tab === item.value }"
          :aria-selected="tab === item.value"
          @click="tab = item.value"
        >
          {{ item.label }}
        </button>
      </div>

      <div class="ops-shop-order-head" aria-hidden="true">
        <span>Order</span><span>Total</span><span>Status</span><span>Placed</span>
      </div>
      <ul class="ops-rows" :class="{ 'is-stale': list.stale.value }">
        <SkeletonRows v-if="list.pending.value" :rows="6" label="Loading shop orders">
          <ShopOrderRow loading />
        </SkeletonRows>
        <template v-else>
          <ShopOrderRow v-for="row in list.items.value" :key="row.id" :order="row" />
        </template>
      </ul>
      <EmptyState
        v-if="!list.pending.value && !list.items.value.length"
        icon="pi pi-shopping-bag"
        :title="term ? 'No orders match' : 'No shop orders here'"
        :text="term ? 'Try another search.' : ''"
      />
      <OpsPager
        v-if="list.items.value.length"
        :paging="list"
        label="Shop orders"
        scroll-to="ops-shop-orders-title"
      />
    </section>
  </main>
</template>
