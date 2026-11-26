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
import OpsListToolbar from '../components/OpsListToolbar.vue'
import OpsPager from '../components/OpsPager.vue'
import TeamRow from '../components/teams/TeamRow.vue'
import { useDebouncedSearch, usePagedQuery } from '../composables/usePagedQuery'
import { teamKeys } from '../queries/teams'
import { findTeams } from '../services/teams'
import type { TeamBillingFilter, TeamFilters, TeamSort } from '../types'

/**
 * Teams (/ops/teams): search by team name or owner email, filter by billing status and seats,
 * sort; one cursor page at a time. Filters live in the URL.
 */
const route = useRoute()
const router = useRouter()
const queryText = (key: string) => {
  const value = route.query[key]
  return typeof value === 'string' ? value : ''
}

const BILLING: { value: TeamBillingFilter | ''; label: string }[] = [
  { value: '', label: 'Any billing' },
  { value: 'active', label: 'Paying' },
  { value: 'trialing', label: 'Trial' },
  { value: 'past_due', label: 'Past due' },
  { value: 'none', label: 'No subscription' },
]
const SEATS: { value: '' | 'full' | 'available'; label: string }[] = [
  { value: '', label: 'Any seats' },
  { value: 'full', label: 'Seats full' },
  { value: 'available', label: 'Seats free' },
]
const SORTS: { value: TeamSort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'name', label: 'Name A–Z' },
  { value: 'seats_used', label: 'Most seats used' },
]
const pick = <T extends string>(options: { value: T | '' }[], value: string): T | '' =>
  options.some((o) => o.value === value) ? (value as T) : ''

const billing = ref(pick(BILLING, queryText('billing')))
const seats = ref(pick(SEATS, queryText('seats')))
const sort = ref<TeamSort>(pick(SORTS, queryText('sort')) || 'newest')
const { search, term, searching } = useDebouncedSearch(queryText('q'))

const filters = computed<TeamFilters>(() => ({
  q: term.value || undefined,
  billing: billing.value || undefined,
  seats: seats.value || undefined,
  sort: sort.value,
}))
watch(filters, (f) => {
  const query: Record<string, string> = {}
  if (f.q) query.q = f.q
  if (f.billing) query.billing = f.billing
  if (f.seats) query.seats = f.seats
  if (f.sort && f.sort !== 'newest') query.sort = f.sort
  void router.replace({ query })
})

const list = usePagedQuery({
  queryKey: (f) => teamKeys.list(f),
  filters,
  fetchPage: (query) => findTeams(query),
})
const loadError = computed(() =>
  list.error.value ? errorMessage(list.error.value, 'Teams couldn’t load.') : '',
)
const hasFilters = computed(() => Boolean(term.value || billing.value || seats.value))
function clearFilters() {
  search.value = ''
  billing.value = ''
  seats.value = ''
}
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-teams-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / TEAMS"
      title="Teams."
      intro="Team plans: owners, seats, members, cards and billing."
    />

    <NoticePanel v-if="loadError" tone="warning" title="Teams couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>

    <section v-else class="info-card ops-panel ops-queue" aria-labelledby="ops-teams-title">
      <OpsListToolbar
        v-model:search="search"
        title="Teams"
        title-id="ops-teams-title"
        placeholder="Team name or owner email"
        search-label="Search teams"
        :searching="searching"
      >
        <template #filters>
          <div class="ops-cards-filters">
            <Select
              v-model="billing"
              :options="BILLING"
              option-label="label"
              option-value="value"
              class="kedak-select ops-sort"
              placeholder="Any billing"
              aria-label="Billing"
            />
            <Select
              v-model="seats"
              :options="SEATS"
              option-label="label"
              option-value="value"
              class="kedak-select ops-sort"
              placeholder="Any seats"
              aria-label="Seats"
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
            {{ formatNumber(list.total.value) }} team{{ list.total.value === 1 ? '' : 's' }}
            {{ hasFilters ? 'match' : 'in total' }}
          </template>
          <template v-else>&nbsp;</template>
          <button v-if="hasFilters" type="button" class="settings-link" @click="clearFilters">
            Clear filters
          </button>
        </p>
      </div>

      <div class="ops-team-head" aria-hidden="true">
        <span>Team</span><span>Seats</span><span>Billing</span><span>Created</span>
      </div>
      <ul class="ops-rows" :class="{ 'is-stale': list.stale.value }">
        <SkeletonRows v-if="list.pending.value" :rows="8" label="Loading teams">
          <TeamRow loading />
        </SkeletonRows>
        <template v-else>
          <TeamRow v-for="team in list.items.value" :key="team.id" :team="team" />
        </template>
      </ul>
      <EmptyState
        v-if="!list.pending.value && !list.items.value.length"
        icon="pi pi-users"
        :title="hasFilters ? 'No teams match' : 'No teams yet'"
        :text="hasFilters ? 'Try another search or clear the filters.' : ''"
      />
      <OpsPager
        v-if="list.items.value.length"
        :paging="list"
        label="Teams"
        scroll-to="ops-teams-title"
      />
    </section>
  </main>
</template>
