<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Select from 'primevue/select'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import { errorMessage } from '../../../services/errors'
import { formatNumber } from '../../../utils/format'
import DemoRequestRow from '../components/demo/DemoRequestRow.vue'
import OpsListToolbar from '../components/OpsListToolbar.vue'
import OpsPager from '../components/OpsPager.vue'
import { STATUS_META } from '../components/statuses'
import { useDebouncedSearch, usePagedQuery } from '../composables/usePagedQuery'
import { demoRequestKeys } from '../queries/demoRequests'
import { findDemoRequests } from '../services/demoRequests'
import type {
  DemoRequestFilters,
  DemoRequestPage,
  DemoRequestSort,
  DemoRequestStatus,
} from '../types'

/**
 * Demo requests (/ops/demo-requests): status tabs with counts, search by name / email /
 * company, sort; one cursor page at a time. Filters live in the URL. Pending is the default tab.
 */
const route = useRoute()
const router = useRouter()
const queryText = (key: string) => {
  const value = route.query[key]
  return typeof value === 'string' ? value : ''
}

type Tab = DemoRequestStatus | 'all'
const TABS: { value: Tab; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'expired', label: 'Expired' },
  { value: 'declined', label: 'Declined' },
  { value: 'revoked', label: 'Revoked' },
  { value: 'all', label: 'All' },
]
const SORTS: { value: DemoRequestSort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
]
const initialTab = queryText('status')
const tab = ref<Tab>(TABS.some((t) => t.value === initialTab) ? (initialTab as Tab) : 'pending')
const sort = ref<DemoRequestSort>(queryText('sort') === 'oldest' ? 'oldest' : 'newest')
const { search, term, searching } = useDebouncedSearch(queryText('q'))

const filters = computed<DemoRequestFilters>(() => ({
  q: term.value || undefined,
  status: tab.value === 'all' ? undefined : tab.value,
  sort: sort.value,
}))
watch([filters, tab], ([f]) => {
  const query: Record<string, string> = {}
  if (f.q) query.q = f.q
  if (tab.value !== 'pending') query.status = tab.value
  if (f.sort && f.sort !== 'newest') query.sort = f.sort
  void router.replace({ query })
})

const list = usePagedQuery({
  queryKey: (f) => demoRequestKeys.list(f),
  filters,
  fetchPage: (query) => findDemoRequests(query),
})
const firstPage = computed(() => list.query.data.value?.pages[0] as DemoRequestPage | undefined)
const counts = computed(() => firstPage.value?.counts)
const notifications = computed(() => firstPage.value?.notifications)
function tabCount(value: Tab): number | null {
  const c = counts.value
  if (!c) return null
  return value === 'all' ? Object.values(c).reduce((sum, n) => sum + n, 0) : c[value]
}

const loadError = computed(() =>
  list.error.value ? errorMessage(list.error.value, 'Demo requests couldn’t load.') : '',
)
const tabLabel = computed(() => TABS.find((t) => t.value === tab.value)?.label ?? '')
const emptyTitle = computed(() =>
  term.value
    ? 'No requests match'
    : tab.value === 'pending'
      ? 'No requests waiting'
      : `No ${tab.value === 'all' ? '' : `${tabLabel.value.toLowerCase()} `}requests`,
)
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-demo-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / DEMO REQUESTS"
      title="Demo requests."
      intro="People who asked for the read-only demo. Approving emails them a one-time link; the demo lasts 7 days."
    />

    <NoticePanel
      v-if="notifications && notifications.skippedToday > 0"
      tone="warning"
      icon="pi pi-envelope"
      title="Notification emails paused for today"
    >
      <p>
        {{ formatNumber(notifications.skippedToday) }} new request{{
          notifications.skippedToday === 1 ? '' : 's'
        }}
        arrived after today’s limit of {{ notifications.dailyCap }} staff emails. They’re all in the
        list below.
      </p>
    </NoticePanel>

    <NoticePanel v-if="loadError" tone="warning" title="Demo requests couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>

    <section v-else class="info-card ops-panel ops-queue" aria-labelledby="ops-demo-title">
      <OpsListToolbar
        v-model:search="search"
        title="Requests"
        title-id="ops-demo-title"
        placeholder="Name, email or company"
        search-label="Search demo requests"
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

      <div class="ops-tabs ops-demo-tabs" role="tablist" aria-label="Status">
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
          <i
            v-if="item.value !== 'all'"
            :class="STATUS_META.demo[item.value].icon"
            aria-hidden="true"
          ></i>
          {{ item.label }}
          <span v-if="tabCount(item.value) !== null" class="ops-demo-tab-count">{{
            formatNumber(tabCount(item.value) ?? 0)
          }}</span>
        </button>
      </div>

      <div class="ops-demo-head" aria-hidden="true">
        <span>Requester</span><span>Company</span><span>Status</span><span>Received</span>
      </div>
      <ul class="ops-rows" :class="{ 'is-stale': list.stale.value }">
        <SkeletonRows v-if="list.pending.value" :rows="6" label="Loading demo requests">
          <DemoRequestRow loading />
        </SkeletonRows>
        <template v-else>
          <DemoRequestRow v-for="row in list.items.value" :key="row.id" :request="row" />
        </template>
      </ul>
      <EmptyState
        v-if="!list.pending.value && !list.items.value.length"
        icon="pi pi-inbox"
        :title="emptyTitle"
        :text="term ? 'Try another search.' : ''"
      />
      <OpsPager
        v-if="list.items.value.length"
        :paging="list"
        label="Demo requests"
        scroll-to="ops-demo-title"
      />
    </section>
  </main>
</template>
