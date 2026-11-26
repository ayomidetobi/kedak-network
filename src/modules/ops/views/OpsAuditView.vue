<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import { useToast } from 'primevue/usetoast'
import EmptyState from '../../../components/EmptyState.vue'
import PageHeader from '../../../components/PageHeader.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import { errorMessage } from '../../../services/errors'
import AuditEntryRow from '../components/AuditEntryRow.vue'
import OpsListToolbar from '../components/OpsListToolbar.vue'
import OpsPager from '../components/OpsPager.vue'
import AuditEntryDialog from '../components/audit/AuditEntryDialog.vue'
import { useDebouncedSearch, usePagedQuery } from '../composables/usePagedQuery'
import { AUDIT_ACTION_LABELS } from '../format'
import { auditKeys, useAuditActors, useExportAudit } from '../queries/audit'
import { findAuditEntries } from '../services/audit'
import type { AuditEntry, AuditFilters, AuditTargetType } from '../types'

/**
 * Audit log (/ops/audit, ops + admin): every staff change, newest first. Filters (actor, action,
 * record type, dates, `?target=` for one record, `?actor=`) and search live in the URL; a row
 * opens the entry's details (changes before → after). Export downloads the current filter as CSV.
 */
const route = useRoute()
const router = useRouter()
const toast = useToast()

const one = (value: unknown) => (typeof value === 'string' && value ? value : undefined)
const ANY = 'any' as const

const { search, term, searching } = useDebouncedSearch(one(route.query.q) ?? '')
const actor = ref<string>(one(route.query.actor) ?? ANY)
const action = ref<string>(one(route.query.action) ?? ANY)
const TARGET_TYPES: { value: AuditTargetType; label: string }[] = [
  { value: 'account', label: 'Accounts' },
  { value: 'card', label: 'NFC cards' },
  { value: 'team', label: 'Teams' },
  { value: 'subscription', label: 'Subscriptions' },
  { value: 'feature', label: 'Features' },
  { value: 'plan', label: 'Plans' },
]
const targetType = ref<string>(
  TARGET_TYPES.some((t) => t.value === route.query.type) ? String(route.query.type) : ANY,
)
const target = ref<string | undefined>(one(route.query.target))
const targetLabel = ref<string | undefined>(one(route.query.targetLabel))

// --- Dates -----------------------------------------------------------------------------------
type RangeKey = typeof ANY | '24h' | '7d' | '30d' | '90d' | 'custom'
const RANGES: { value: RangeKey; label: string; days?: number }[] = [
  { value: ANY, label: 'Any time' },
  { value: '24h', label: 'Last 24 hours', days: 1 },
  { value: '7d', label: 'Last 7 days', days: 7 },
  { value: '30d', label: 'Last 30 days', days: 30 },
  { value: '90d', label: 'Last 90 days', days: 90 },
  { value: 'custom', label: 'Custom dates' },
]
const range = ref<RangeKey>(
  RANGES.some((r) => r.value === route.query.range) ? (route.query.range as RangeKey) : ANY,
)
const fromDate = ref(one(route.query.from) ?? '')
const toDate = ref(one(route.query.to) ?? '')
const fromId = useId()
const toId = useId()
/** Rolling ranges are pinned when picked, so paging doesn't shift under the reader. */
const rangeStart = ref<string | undefined>()
watch(
  range,
  (value) => {
    const days = RANGES.find((r) => r.value === value)?.days
    rangeStart.value = days ? new Date(Date.now() - days * 86_400_000).toISOString() : undefined
  },
  { immediate: true },
)
const dateError = computed(() =>
  range.value === 'custom' && fromDate.value && toDate.value && fromDate.value > toDate.value
    ? 'The start date must be before the end date.'
    : '',
)
function dayStart(date: string, plusDays = 0): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return undefined
  const time = new Date(`${date}T00:00:00`).getTime() + plusDays * 86_400_000
  return Number.isFinite(time) ? new Date(time).toISOString() : undefined
}

const filters = computed<AuditFilters & { q?: string }>(() => {
  const custom = range.value === 'custom' && !dateError.value
  return {
    q: term.value || undefined,
    actor: actor.value === ANY ? undefined : actor.value,
    action: action.value === ANY ? undefined : action.value,
    targetType: targetType.value === ANY ? undefined : (targetType.value as AuditTargetType),
    target: target.value,
    from: custom ? dayStart(fromDate.value) : rangeStart.value,
    // The end date is included: send the start of the next day.
    to: custom ? dayStart(toDate.value, 1) : undefined,
  }
})

// Keep the URL in step (shareable, survives reloads).
watch([term, actor, action, targetType, target, range, fromDate, toDate], () => {
  const query: LocationQueryRaw = {}
  if (term.value) query.q = term.value
  if (actor.value !== ANY) query.actor = actor.value
  if (action.value !== ANY) query.action = action.value
  if (targetType.value !== ANY) query.type = targetType.value
  if (target.value) {
    query.target = target.value
    if (targetLabel.value) query.targetLabel = targetLabel.value
  }
  if (range.value !== ANY) query.range = range.value
  if (range.value === 'custom') {
    if (fromDate.value) query.from = fromDate.value
    if (toDate.value) query.to = toDate.value
  }
  void router.replace({ query })
})
// Links into this page while it is open ("Every entry about this record", ?actor=).
watch(
  () => [route.query.target, route.query.actor, route.query.q] as const,
  ([nextTarget, nextActor, nextQ]) => {
    target.value = one(nextTarget)
    targetLabel.value = one(route.query.targetLabel)
    if (one(nextActor) && nextActor !== actor.value) actor.value = String(nextActor)
    const q = one(nextQ) ?? ''
    if (q !== term.value) search.value = q
  },
)

const list = usePagedQuery({
  queryKey: (f) => auditKeys.list(f),
  filters,
  fetchPage: (query) => findAuditEntries(query),
})
const listError = computed(() =>
  list.error.value ? errorMessage(list.error.value, 'The audit log couldn’t load.') : '',
)

// --- Filter options --------------------------------------------------------------------------
const actors = useAuditActors()
const actorSelect = computed(() => [
  { value: ANY, label: 'Anyone' },
  ...(actors.data.value ?? []).map((a) => ({ value: a.id, label: a.name })),
  // Keep a ?actor= that isn't in the list (yet) selectable.
  ...(actor.value !== ANY &&
  actors.data.value &&
  !actors.data.value.some((a) => a.id === actor.value)
    ? [{ value: actor.value, label: actor.value }]
    : []),
])

const AREAS: Record<string, string> = {
  account: 'Accounts',
  card: 'NFC cards',
  team: 'Teams',
  subscription: 'Subscriptions',
  plan: 'Plans',
  feature: 'Features',
}
const actionGroups = computed(() => {
  const byArea = new Map<string, { value: string; label: string }[]>()
  for (const [key, label] of Object.entries(AUDIT_ACTION_LABELS)) {
    const area = key.split('.')[0]!
    if (!byArea.has(area)) byArea.set(area, [])
    byArea.get(area)!.push({ value: key, label })
  }
  return [
    { label: 'Any', items: [{ value: ANY, label: 'Any action' }] },
    ...[...byArea.entries()].map(([area, items]) => ({
      label: AREAS[area] ?? area,
      items: [
        { value: `${area}.*`, label: `All ${(AREAS[area] ?? area).toLowerCase()} actions` },
        ...items.sort((a, b) => a.label.localeCompare(b.label)),
      ],
    })),
  ]
})
const targetTypeSelect = [{ value: ANY, label: 'Any record' }, ...TARGET_TYPES]

const anyFilter = computed(
  () =>
    Boolean(term.value || target.value) ||
    actor.value !== ANY ||
    action.value !== ANY ||
    targetType.value !== ANY ||
    range.value !== ANY,
)
function clearTarget() {
  target.value = undefined
  targetLabel.value = undefined
}
function clearFilters() {
  search.value = ''
  actor.value = action.value = targetType.value = ANY
  range.value = ANY
  fromDate.value = toDate.value = ''
  clearTarget()
}
const chipLabel = computed(() => {
  if (!target.value) return ''
  const fromRows = list.items.value.find((entry) => entry.target.id === target.value)
  return targetLabel.value ?? fromRows?.target.label ?? target.value
})

// --- Detail and export -----------------------------------------------------------------------
const selected = ref<AuditEntry | null>(null)
const detailOpen = ref(false)
function open(entry: AuditEntry) {
  selected.value = entry
  detailOpen.value = true
}

const exporter = useExportAudit()
const exportError = ref('')
async function exportCsv() {
  exportError.value = ''
  try {
    const file = await exporter.mutateAsync(filters.value)
    toast.add({
      severity: 'success',
      summary: 'Export downloaded',
      detail: file.filename,
      life: 2400,
    })
  } catch (error) {
    exportError.value = errorMessage(error, 'The export didn’t work. Try again.')
  }
}
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-audit">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / AUDIT LOG"
      title="Audit log."
      intro="Every change staff made in Kedak Connect: who, what, when and why. Open an entry to see what changed."
    />

    <section class="info-card ops-panel ops-audit-panel" aria-labelledby="ops-audit-title">
      <OpsListToolbar
        v-model:search="search"
        title="Entries"
        title-id="ops-audit-title"
        placeholder="Notes or record (email, serial…)"
        search-label="Search audit notes and record labels"
        :searching="searching || list.stale.value"
      >
        <template #filters>
          <Button
            class="kedak-outline-action ops-audit-export"
            severity="secondary"
            outlined
            icon="pi pi-download"
            label="Export CSV"
            :loading="exporter.isPending.value"
            @click="exportCsv"
          />
        </template>
      </OpsListToolbar>

      <div class="ops-filters ops-audit-filters">
        <Select
          v-model="actor"
          :options="actorSelect"
          option-label="label"
          option-value="value"
          class="kedak-select kedak-select--small"
          aria-label="Staff member"
          :loading="actors.isPending.value"
        />
        <Select
          v-model="action"
          :options="actionGroups"
          option-label="label"
          option-value="value"
          option-group-label="label"
          option-group-children="items"
          class="kedak-select kedak-select--small"
          aria-label="Action"
          filter
          filter-placeholder="Find an action"
        />
        <Select
          v-model="targetType"
          :options="targetTypeSelect"
          option-label="label"
          option-value="value"
          class="kedak-select kedak-select--small"
          aria-label="Record type"
        />
        <Select
          v-model="range"
          :options="RANGES"
          option-label="label"
          option-value="value"
          class="kedak-select kedak-select--small"
          aria-label="Date range"
        />
      </div>

      <div v-if="range === 'custom'" class="ops-audit-dates">
        <div class="people-field">
          <FloatLabel class="checkout-float-label" variant="in">
            <InputText :id="fromId" v-model="fromDate" type="date" :invalid="Boolean(dateError)" />
            <label :for="fromId">From</label>
          </FloatLabel>
        </div>
        <div class="people-field">
          <FloatLabel class="checkout-float-label" variant="in">
            <InputText :id="toId" v-model="toDate" type="date" :invalid="Boolean(dateError)" />
            <label :for="toId">To (included)</label>
          </FloatLabel>
        </div>
        <small v-if="dateError" class="ops-field-error">{{ dateError }}</small>
      </div>

      <div v-if="target || anyFilter" class="ops-audit-chips">
        <span v-if="target" class="ops-chip">
          <i class="pi pi-filter" aria-hidden="true"></i>
          <span>Record: {{ chipLabel }}</span>
          <button
            type="button"
            :aria-label="`Show every record, not only ${chipLabel}`"
            @click="clearTarget"
          >
            <i class="pi pi-times" aria-hidden="true"></i>
          </button>
        </span>
        <button v-if="anyFilter" type="button" class="ops-clear-filters" @click="clearFilters">
          <i class="pi pi-times" aria-hidden="true"></i>Clear filters
        </button>
      </div>

      <p v-if="exportError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ exportError }}</span>
      </p>
      <p v-if="listError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ listError }}</span>
      </p>

      <ul class="ops-rows ops-audit-list" :class="{ 'is-stale': list.stale.value }">
        <SkeletonRows v-if="list.pending.value" :rows="10" label="Loading the audit log">
          <AuditEntryRow loading />
        </SkeletonRows>
        <template v-else>
          <AuditEntryRow
            v-for="entry in list.items.value"
            :key="entry.id"
            :entry="entry"
            openable
            @open="open"
          />
        </template>
      </ul>

      <EmptyState
        v-if="!list.pending.value && !listError && !list.items.value.length"
        icon="pi pi-history"
        :title="anyFilter ? 'No entries match' : 'No staff activity yet'"
        :text="anyFilter ? 'Try another search, or clear the filters.' : ''"
      />

      <OpsPager
        v-if="list.items.value.length"
        :paging="list"
        label="Audit entries"
        scroll-to="ops-audit-title"
      />
    </section>

    <AuditEntryDialog v-model:visible="detailOpen" :entry="selected" />
  </main>
</template>
