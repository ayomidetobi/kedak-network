<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import { errorMessage } from '../../../services/errors'
import OpsListToolbar from '../components/OpsListToolbar.vue'
import OpsPager from '../components/OpsPager.vue'
import CouponRow from '../components/shop/CouponRow.vue'
import { useDebouncedSearch, usePagedQuery } from '../composables/usePagedQuery'
import { couponKeys } from '../queries/coupons'
import {
  findCoupons,
  type CouponFilters,
  type CouponPage,
  type CouponStatus,
} from '../services/coupons'

/**
 * Coupons (/ops/shop/coupons): discount codes for the shop, newest first. Status tabs and search
 * (code or note) live in the URL; one cursor page at a time. Admins create and edit; ops read.
 */
const route = useRoute()
const router = useRouter()
const queryText = (key: string) => {
  const value = route.query[key]
  return typeof value === 'string' ? value : ''
}

type Tab = CouponStatus | 'all'
const TABS: { value: Tab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'expired', label: 'Expired' },
  { value: 'used-up', label: 'Used up' },
  { value: 'disabled', label: 'Disabled' },
]
const initialTab = queryText('status')
const tab = ref<Tab>(TABS.some((t) => t.value === initialTab) ? (initialTab as Tab) : 'all')
const { search, term, searching } = useDebouncedSearch(queryText('q'))

const filters = computed<CouponFilters>(() => ({
  q: term.value || undefined,
  status: tab.value === 'all' ? undefined : tab.value,
}))
watch(filters, (f) => {
  const query: Record<string, string> = {}
  if (f.q) query.q = f.q
  if (f.status) query.status = f.status
  void router.replace({ query })
})

const list = usePagedQuery({
  queryKey: (f) => couponKeys.list(f),
  filters,
  fetchPage: (query) => findCoupons(query),
})
const firstPage = computed(() => list.query.data.value?.pages[0] as CouponPage | undefined)
const canEdit = computed(() => firstPage.value?.canEdit === true)
const currency = computed(() => firstPage.value?.currency ?? 'USD') // store default until the API answers
const filtered = computed(() => Boolean(term.value) || tab.value !== 'all')
const loadError = computed(() =>
  list.error.value ? errorMessage(list.error.value, 'Coupons couldn’t load.') : '',
)
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-shop-coupons-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / SHOP / COUPONS"
      title="Coupons."
      intro="Discount codes for the Kedak shop. Customers enter them in their cart; delivery is never discounted."
    >
      <template v-if="canEdit" #actions>
        <Button
          as="router-link"
          :to="{ name: 'ops-shop-coupon-new' }"
          class="kedak-action"
          icon="pi pi-plus"
          label="New coupon"
        />
      </template>
    </PageHeader>

    <NoticePanel v-if="loadError" tone="warning" title="Coupons couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>

    <section v-else class="info-card ops-panel ops-queue" aria-labelledby="ops-coupons-title">
      <OpsListToolbar
        v-model:search="search"
        title="Coupons"
        title-id="ops-coupons-title"
        placeholder="Code or note"
        search-label="Search coupons"
        :searching="searching"
      />
      <p v-if="firstPage && !canEdit" class="settings-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>You can view coupons. Only an administrator can create or change them.</span>
      </p>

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

      <div class="ops-coupon-head" aria-hidden="true">
        <span>Code</span><span>Discount</span><span>Status</span><span>Uses</span><span>Dates</span>
      </div>
      <ul class="ops-rows" :class="{ 'is-stale': list.stale.value }">
        <SkeletonRows v-if="list.pending.value" :rows="6" label="Loading coupons">
          <CouponRow loading />
        </SkeletonRows>
        <template v-else>
          <CouponRow
            v-for="row in list.items.value"
            :key="row.code"
            :coupon="row"
            :currency="currency"
          />
        </template>
      </ul>
      <EmptyState
        v-if="!list.pending.value && !list.items.value.length"
        icon="pi pi-ticket"
        :title="filtered ? 'No coupons match' : 'No coupons yet'"
        :text="
          filtered
            ? 'Try another search or status.'
            : canEdit
              ? 'Create a code to offer a discount in the shop.'
              : ''
        "
      />
      <OpsPager
        v-if="list.items.value.length"
        :paging="list"
        label="Coupons"
        scroll-to="ops-coupons-title"
      />
    </section>
  </main>
</template>
