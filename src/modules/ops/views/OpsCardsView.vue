<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Select from 'primevue/select'
import { useToast } from 'primevue/usetoast'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import StatTile from '../../../components/StatTile.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import { errorMessage } from '../../../services/errors'
import { useAuthStore } from '../../../stores/auth'
import { downloadFile } from '../../../utils/clipboard'
import { formatNumber } from '../../../utils/format'
import CardBatchDialog from '../components/cards/CardBatchDialog.vue'
import CardRow from '../components/cards/CardRow.vue'
import OpsListToolbar from '../components/OpsListToolbar.vue'
import OpsPager from '../components/OpsPager.vue'
import { STATUS_META } from '../components/statuses'
import { useDebouncedSearch, usePagedQuery } from '../composables/usePagedQuery'
import { cardKeys, useCardSummary } from '../queries/cards'
import { exportCardsCsv, findCards } from '../services/cards'
import type { CardBatchResult, CardFilters, CardFinish, CardSort, CardStatus } from '../types'

/**
 * NFC card inventory (/ops/cards, production's home): status tiles as filters (?status=),
 * search, batch / team / finish filters, sort, cursor pages, "Add cards" and CSV export.
 * Filters live in the URL so Overview links and reloads land on the same list.
 */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const auth = useAuthStore()

const STATUSES = Object.keys(STATUS_META.card) as CardStatus[]
const SORTS: { value: CardSort; label: string }[] = [
  { value: 'newest', label: 'Newest added' },
  { value: 'serial', label: 'Serial' },
  { value: 'last_tap', label: 'Last tap' },
  { value: 'most_taps', label: 'Most taps' },
]
const STATUS_ICONS: Record<CardStatus, string> = {
  unclaimed: 'pi pi-box',
  active: 'pi pi-check-circle',
  unassigned: 'pi pi-link',
  lost: 'pi pi-exclamation-triangle',
  deactivated: 'pi pi-power-off',
}

const queryText = (key: string) => {
  const value = route.query[key]
  return typeof value === 'string' ? value : ''
}
const status = ref<CardStatus | ''>(
  STATUSES.includes(queryText('status') as CardStatus) ? (queryText('status') as CardStatus) : '',
)
const batch = ref(queryText('batch'))
const teamId = ref(queryText('team'))
const finish = ref<CardFinish | ''>(queryText('finish') as CardFinish | '')
const sort = ref<CardSort>(
  SORTS.some((s) => s.value === queryText('sort')) ? (queryText('sort') as CardSort) : 'newest',
)
const { search, term, searching } = useDebouncedSearch(queryText('q'))

// Overview links and "View the batch" change the query while the page is open.
watch(
  () => route.query,
  () => {
    const next = queryText('status')
    status.value = STATUSES.includes(next as CardStatus) ? (next as CardStatus) : ''
    batch.value = queryText('batch')
  },
)

const filters = computed<CardFilters>(() => ({
  q: term.value || undefined,
  status: status.value || undefined,
  batch: batch.value || undefined,
  teamId: teamId.value || undefined,
  finish: finish.value || undefined,
  sort: sort.value,
}))

watch(filters, (f) => {
  const query: Record<string, string> = {}
  if (f.q) query.q = f.q
  if (f.status) query.status = f.status
  if (f.batch) query.batch = f.batch
  if (f.teamId) query.team = f.teamId
  if (f.finish) query.finish = f.finish
  if (f.sort && f.sort !== 'newest') query.sort = f.sort
  void router.replace({ query })
})

const summary = useCardSummary()
const list = usePagedQuery({
  queryKey: (f) => cardKeys.list(f),
  filters,
  fetchPage: (query) => findCards(query),
})

const loadError = computed(() => {
  const problem = summary.error.value ?? list.error.value
  return problem ? errorMessage(problem, 'The card inventory couldn’t load.') : ''
})

const tiles = computed(() => {
  const counts = summary.data.value?.counts
  return [
    {
      key: '' as const,
      icon: 'pi pi-credit-card',
      label: 'All cards',
      value: counts ? formatNumber(counts.total) : '',
    },
    ...STATUSES.map((key) => ({
      key,
      icon: STATUS_ICONS[key],
      label: STATUS_META.card[key].label,
      value: counts ? formatNumber(counts[key]) : '',
    })),
  ]
})

function pickStatus(key: CardStatus | '') {
  status.value = status.value === key ? '' : key
}

const batchOptions = computed(() => [
  { value: '', label: 'All batches' },
  ...(summary.data.value?.batches ?? []).map((b) => ({
    value: b.label,
    label: `${b.label} (${b.count})`,
  })),
])
const teamOptions = computed(() => [
  { value: '', label: 'All teams' },
  ...(summary.data.value?.teams ?? []).map((t) => ({ value: t.id, label: t.name })),
])
const finishOptions = computed(() => [
  { value: '', label: 'All finishes' },
  ...(summary.data.value?.finishes ?? []).map((f) => ({ value: f, label: f })),
])
const hasFilters = computed(() =>
  Boolean(term.value || status.value || batch.value || teamId.value || finish.value),
)
function clearFilters() {
  search.value = ''
  status.value = ''
  batch.value = ''
  teamId.value = ''
  finish.value = ''
}

const adding = ref(false)
function onAdded(result: CardBatchResult) {
  toast.add({
    severity: 'success',
    summary: `Added ${result.added} card${result.added === 1 ? '' : 's'}`,
    detail: result.batch,
    life: 2400,
  })
}

const exporting = ref(false)
async function exportCsv() {
  exporting.value = true
  try {
    const { filename, csv } = await exportCardsCsv(filters.value)
    downloadFile(filename, csv, 'text/csv;charset=utf-8')
  } catch (problem) {
    toast.add({ severity: 'error', summary: errorMessage(problem), life: 4000 })
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-cards-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / NFC CARDS"
      title="NFC cards."
      :intro="
        auth.role === 'production'
          ? 'Card stock and batches. Add new production runs, and mark stock lost or damaged.'
          : 'Every Kedak card: stock, claimed, lost and deactivated. Add batches, change status and owners.'
      "
    >
      <template #actions>
        <Button
          class="kedak-action"
          icon="pi pi-plus"
          label="Add cards"
          :disabled="summary.isPending.value"
          @click="adding = true"
        />
      </template>
    </PageHeader>

    <NoticePanel v-if="loadError" tone="warning" title="The card inventory couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>

    <template v-else>
      <div class="ops-stats ops-cards-stats">
        <StatTile
          v-for="tile in tiles"
          :key="tile.key || 'all'"
          :icon="tile.icon"
          :label="tile.label"
          :value="tile.value"
          value-width="3ch"
          :loading="summary.isPending.value"
          :active="status === tile.key"
          @select="pickStatus(tile.key)"
        />
      </div>

      <section class="info-card ops-panel ops-queue" aria-labelledby="ops-cards-title">
        <OpsListToolbar
          v-model:search="search"
          title="Inventory"
          title-id="ops-cards-title"
          placeholder="Serial, owner email or profile"
          search-label="Search cards"
          :searching="searching"
        >
          <template #filters>
            <div class="ops-cards-filters">
              <Select
                v-model="batch"
                :options="batchOptions"
                option-label="label"
                option-value="value"
                class="kedak-select ops-sort"
                placeholder="All batches"
                aria-label="Batch"
              />
              <Select
                v-model="teamId"
                :options="teamOptions"
                option-label="label"
                option-value="value"
                class="kedak-select ops-sort"
                placeholder="All teams"
                aria-label="Team"
              />
              <Select
                v-model="finish"
                :options="finishOptions"
                option-label="label"
                option-value="value"
                class="kedak-select ops-sort"
                placeholder="All finishes"
                aria-label="Finish"
              />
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

        <div class="ops-cards-listmeta">
          <p class="settings-note" aria-live="polite">
            <template v-if="list.total.value !== null">
              {{ formatNumber(list.total.value) }} card{{ list.total.value === 1 ? '' : 's' }}
              {{ hasFilters ? 'match' : 'in total' }}
            </template>
            <template v-else>&nbsp;</template>
            <button v-if="hasFilters" type="button" class="settings-link" @click="clearFilters">
              Clear filters
            </button>
          </p>
          <Button
            class="kedak-outline-action ops-cards-export"
            severity="secondary"
            outlined
            icon="pi pi-download"
            label="Export CSV"
            :loading="exporting"
            :disabled="!list.total.value"
            @click="exportCsv"
          />
        </div>

        <ul class="ops-rows" :class="{ 'is-stale': list.stale.value }">
          <SkeletonRows v-if="list.pending.value" :rows="8" label="Loading cards">
            <CardRow loading />
          </SkeletonRows>
          <template v-else>
            <CardRow v-for="card in list.items.value" :key="card.id" :card="card" />
          </template>
        </ul>
        <EmptyState
          v-if="!list.pending.value && !list.items.value.length"
          icon="pi pi-credit-card"
          :title="hasFilters ? 'No cards match' : 'No cards yet'"
          :text="hasFilters ? 'Try another search or clear the filters.' : 'Add a batch to start.'"
        />
        <OpsPager
          v-if="list.items.value.length"
          :paging="list"
          label="Cards"
          scroll-to="ops-cards-title"
        />
      </section>
    </template>

    <CardBatchDialog
      v-model:visible="adding"
      :next-serial-number="summary.data.value?.nextSerialNumber"
      @added="onAdded"
    />
  </main>
</template>
