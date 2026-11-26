<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQuery } from 'vue-router'
import Select from 'primevue/select'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import StatTile from '../../../components/StatTile.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import { errorMessage } from '../../../services/errors'
import { formatNumber } from '../../../utils/format'
import AccountRow from '../components/accounts/AccountRow.vue'
import OpsListToolbar from '../components/OpsListToolbar.vue'
import OpsPager from '../components/OpsPager.vue'
import { useDebouncedSearch, usePagedQuery } from '../composables/usePagedQuery'
import { accountKeys, useAccountStats } from '../queries/accounts'
import { listAccounts } from '../services/accounts'
import type {
  AccountListQuery,
  AccountSignupRange,
  AccountSort,
  AccountStatus,
  PlanKey,
} from '../types'

/**
 * Accounts (/ops/accounts): every Connect account, searched, filtered, sorted and paged by the
 * API. Filters live in the URL (?q, plan, status, cards, signedUp, sort) so links from the
 * Overview (?sort=newest) and the back button land on the same list.
 */
const route = useRoute()
const router = useRouter()

type Any = 'any'
const PLANS: PlanKey[] = ['free', 'pro', 'team']
const STATUSES: AccountStatus[] = ['active', 'suspended']
const RANGES: AccountSignupRange[] = ['7d', '30d', '90d', '365d']
const SORTS: AccountSort[] = ['newest', 'oldest', 'name', 'last_active']
type CardsFilter = Any | 'yes' | 'no'

const planOptions: { value: PlanKey | Any; label: string }[] = [
  { value: 'any', label: 'Any plan' },
  { value: 'free', label: 'Free' },
  { value: 'pro', label: 'Pro' },
  { value: 'team', label: 'Team' },
]
const statusOptions: { value: AccountStatus | Any; label: string }[] = [
  { value: 'any', label: 'Any status' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
]
const cardsOptions: { value: CardsFilter; label: string }[] = [
  { value: 'any', label: 'Cards: any' },
  { value: 'yes', label: 'Has NFC cards' },
  { value: 'no', label: 'No NFC cards' },
]
const rangeOptions: { value: AccountSignupRange | Any; label: string }[] = [
  { value: 'any', label: 'Signed up: any time' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: '365d', label: 'Last 12 months' },
]
const sortOptions: { value: AccountSort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'Name A–Z' },
  { value: 'last_active', label: 'Recently active' },
]

function one<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  const text = Array.isArray(value) ? value[0] : value
  return allowed.includes(text as T) ? (text as T) : undefined
}

function readQuery(query: LocationQuery) {
  const q = Array.isArray(query.q) ? query.q[0] : query.q
  return {
    q: typeof q === 'string' ? q : '',
    plan: one(query.plan, PLANS) ?? 'any',
    status: one(query.status, STATUSES) ?? 'any',
    cards: one(query.cards, ['yes', 'no'] as const) ?? 'any',
    signedUp: one(query.signedUp, RANGES) ?? 'any',
    sort: one(query.sort, SORTS) ?? 'newest',
  } as const
}

const initial = readQuery(route.query)
const { search, term, searching } = useDebouncedSearch(initial.q)
const plan = ref<PlanKey | Any>(initial.plan)
const status = ref<AccountStatus | Any>(initial.status)
const cards = ref<CardsFilter>(initial.cards)
const signedUp = ref<AccountSignupRange | Any>(initial.signedUp)
const sort = ref<AccountSort>(initial.sort)

const filters = computed<AccountListQuery>(() => ({
  q: term.value || undefined,
  sort: sort.value,
  plan: plan.value === 'any' ? undefined : plan.value,
  status: status.value === 'any' ? undefined : status.value,
  hasCards: cards.value === 'any' ? undefined : cards.value === 'yes',
  signedUp: signedUp.value === 'any' ? undefined : signedUp.value,
}))

// Keep the URL in step with the filters (replace: filtering isn't a new history entry)...
const urlQuery = computed(() => {
  const query: Record<string, string> = {}
  if (term.value) query.q = term.value
  if (plan.value !== 'any') query.plan = plan.value
  if (status.value !== 'any') query.status = status.value
  if (cards.value !== 'any') query.cards = cards.value
  if (signedUp.value !== 'any') query.signedUp = signedUp.value
  if (sort.value !== 'newest') query.sort = sort.value
  return query
})
/** URLs this page wrote itself: the route watcher ignores them (typing may have moved on). */
const written = new Set<string>()
watch(urlQuery, (query) => {
  const key = JSON.stringify(query)
  if (key !== JSON.stringify(readUrl(route.query))) {
    written.add(key)
    void router.replace({ query }).finally(() => written.delete(key))
  }
})
// ...and follow it when it changes from outside (a link to ?sort=newest, back / forward).
function readUrl(query: LocationQuery) {
  const state = readQuery(query)
  const result: Record<string, string> = {}
  if (state.q.trim()) result.q = state.q.trim()
  if (state.plan !== 'any') result.plan = state.plan
  if (state.status !== 'any') result.status = state.status
  if (state.cards !== 'any') result.cards = state.cards
  if (state.signedUp !== 'any') result.signedUp = state.signedUp
  if (state.sort !== 'newest') result.sort = state.sort
  return result
}
watch(
  () => route.query,
  (query) => {
    if (route.name !== 'ops-accounts') return
    const key = JSON.stringify(readUrl(query))
    if (key === JSON.stringify(urlQuery.value) || written.has(key)) return
    const state = readQuery(query)
    search.value = state.q
    term.value = state.q.trim()
    plan.value = state.plan
    status.value = state.status
    cards.value = state.cards
    signedUp.value = state.signedUp
    sort.value = state.sort
  },
)

const list = usePagedQuery({
  queryKey: (f) => accountKeys.list(f),
  filters,
  fetchPage: (query) => listAccounts(query),
})

const loadError = computed(() => {
  const error = list.error.value
  if (!error) return ''
  return errorMessage(error, 'Accounts couldn’t load.')
})

// --- Filter tiles ------------------------------------------------------------------------------
const stats = useAccountStats()
type TileKey = 'all' | PlanKey | 'suspended' | 'new'
const activeTile = computed<TileKey | null>(() => {
  if (term.value || cards.value !== 'any') return null
  const p = plan.value
  const s = status.value
  const r = signedUp.value
  if (p === 'any' && s === 'any' && r === 'any') return 'all'
  if (p !== 'any' && s === 'any' && r === 'any') return p
  if (p === 'any' && s === 'suspended' && r === 'any') return 'suspended'
  if (p === 'any' && s === 'any' && r === '7d') return 'new'
  return null
})
const tiles = computed(() => {
  const d = stats.data.value
  const n = (value: number | undefined) => (value === undefined ? '' : formatNumber(value))
  return [
    { key: 'all' as const, icon: 'pi pi-users', label: 'All accounts', value: n(d?.total) },
    { key: 'free' as const, icon: 'pi pi-user', label: 'Free', value: n(d?.free) },
    { key: 'pro' as const, icon: 'pi pi-star', label: 'Pro', value: n(d?.pro) },
    { key: 'team' as const, icon: 'pi pi-sitemap', label: 'Team', value: n(d?.team) },
    { key: 'suspended' as const, icon: 'pi pi-ban', label: 'Suspended', value: n(d?.suspended) },
    { key: 'new' as const, icon: 'pi pi-user-plus', label: 'New this week', value: n(d?.new7d) },
  ]
})
function applyTile(key: TileKey) {
  search.value = ''
  term.value = ''
  cards.value = 'any'
  plan.value = key === 'free' || key === 'pro' || key === 'team' ? key : 'any'
  status.value = key === 'suspended' ? 'suspended' : 'any'
  signedUp.value = key === 'new' ? '7d' : 'any'
  if (key === 'new') sort.value = 'newest'
}

const filtered = computed(
  () =>
    Boolean(term.value) ||
    plan.value !== 'any' ||
    status.value !== 'any' ||
    cards.value !== 'any' ||
    signedUp.value !== 'any',
)
function clearFilters() {
  applyTile('all')
}
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-accounts">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / ACCOUNTS"
      title="Accounts."
      intro="Every Kedak Connect account: plan, status, profiles and NFC cards. Open one to moderate profiles, suspend, or send a password reset."
    />

    <div class="ops-stats ops-accounts-stats">
      <StatTile
        v-for="tile in tiles"
        :key="tile.key"
        :icon="tile.icon"
        :label="tile.label"
        :value="tile.value"
        :loading="stats.isPending.value"
        :active="activeTile === tile.key"
        @select="applyTile(tile.key)"
      />
    </div>

    <section class="info-card ops-queue ops-accounts-list" aria-labelledby="ops-accounts-title">
      <OpsListToolbar
        v-model:search="search"
        :searching="searching"
        title="Accounts"
        title-id="ops-accounts-title"
        placeholder="Name, email or profile slug"
        search-label="Search accounts"
      >
        <template #filters>
          <div class="ops-accounts-filters">
            <Select
              v-model="plan"
              :options="planOptions"
              option-label="label"
              option-value="value"
              class="kedak-select ops-sort"
              aria-label="Filter by plan"
            />
            <Select
              v-model="status"
              :options="statusOptions"
              option-label="label"
              option-value="value"
              class="kedak-select ops-sort"
              aria-label="Filter by status"
            />
            <Select
              v-model="cards"
              :options="cardsOptions"
              option-label="label"
              option-value="value"
              class="kedak-select ops-sort"
              aria-label="Filter by NFC cards"
            />
            <Select
              v-model="signedUp"
              :options="rangeOptions"
              option-label="label"
              option-value="value"
              class="kedak-select ops-sort"
              aria-label="Filter by sign-up date"
            />
            <Select
              v-model="sort"
              :options="sortOptions"
              option-label="label"
              option-value="value"
              class="kedak-select ops-sort"
              aria-label="Sort accounts"
            />
          </div>
        </template>
      </OpsListToolbar>

      <NoticePanel v-if="loadError" tone="warning" title="Accounts couldn’t load">
        <p>{{ loadError }}</p>
      </NoticePanel>

      <div v-else-if="!list.pending.value && !list.items.value.length" class="ops-empty">
        <span class="icon-tile" aria-hidden="true"><i class="pi pi-users"></i></span>
        <p>
          <strong>{{ filtered ? 'No matching accounts' : 'No accounts yet' }}</strong>
          <small>{{
            filtered ? 'Try another name, email, slug or filter.' : 'New sign-ups appear here.'
          }}</small>
        </p>
        <button v-if="filtered" type="button" class="text-link" @click="clearFilters">
          Clear filters
        </button>
      </div>

      <template v-else>
        <div
          class="people-table ops-accounts-table"
          :class="{ 'is-stale': list.stale.value }"
          role="table"
          aria-label="Accounts"
          :aria-busy="list.pending.value || list.stale.value || undefined"
        >
          <div class="people-table-head ops-account-item" role="row">
            <span role="columnheader">Account</span>
            <span role="columnheader">Plan &amp; status</span>
            <span role="columnheader" class="people-col-num">Profiles</span>
            <span role="columnheader" class="people-col-num">Cards</span>
            <span role="columnheader" class="people-col-joined">Signed up</span>
            <span role="columnheader" class="people-col-seen">Last active</span>
            <span aria-hidden="true"></span>
          </div>
          <SkeletonRows
            v-if="list.pending.value"
            :rows="Math.min(list.pageSize.value, 10)"
            label="Loading accounts"
          >
            <AccountRow loading />
          </SkeletonRows>
          <template v-else>
            <AccountRow v-for="account in list.items.value" :key="account.id" :account="account" />
          </template>
        </div>
        <OpsPager
          v-if="list.pending.value || list.items.value.length || list.pageIndex.value > 0"
          :paging="list"
          label="Accounts"
          scroll-to="ops-accounts-title"
        />
      </template>
    </section>

    <p class="legal-note">
      Every change on these pages is recorded in the audit log with your name.
    </p>
  </main>
</template>
