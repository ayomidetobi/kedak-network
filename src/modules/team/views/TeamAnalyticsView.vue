<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import PersonAvatar from '../../../components/PersonAvatar.vue'
import StatTile from '../../../components/StatTile.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useTeamAnalytics } from '../../../queries/team'
import { errorMessage } from '../../../services/errors'
import type { MemberAnalytics } from '../../../services/team'
import type { AnalyticsRange } from '../../../types/network'
import { formatChange, formatNumber } from '../../../utils/format'
import MemberBarChart from '../components/MemberBarChart.vue'
import TeamGate from '../components/TeamGate.vue'
import { RANGE_OPTIONS } from '../meta'
import { useTeamAccess } from '../useTeamAccess'

/** Team analytics: totals vs the previous period, leaderboard, bar chart and comparison table. */
const { can, isPending: contextPending, hasTeam } = useTeamAccess()
const allowed = computed(() => hasTeam.value && can('analytics.view-team'))
const range = ref<AnalyticsRange>('30d')
const analytics = useTeamAnalytics(range, allowed)
const data = computed(() => analytics.data.value)
const loading = computed(() => contextPending.value || analytics.isPending.value)
const rangeLong = computed(() => RANGE_OPTIONS.find((option) => option.value === range.value)!.long)

type Metric = 'views' | 'exchanges' | 'leads'
const METRICS: { value: Metric; label: string }[] = [
  { value: 'views', label: 'Profile views' },
  { value: 'exchanges', label: 'Exchanges' },
  { value: 'leads', label: 'Leads' },
]
const chartMetric = ref<Metric>('leads')

function change(current: number, previous: number) {
  const text = formatChange(current, previous)
  return text ? `${text} vs ${rangeLong.value}` : 'No earlier data'
}

const leaders = computed(() =>
  [...(data.value?.members ?? [])]
    .filter((row) => row.leads + row.exchanges > 0)
    .sort((a, b) => b.leads - a.leads || b.exchanges - a.exchanges)
    .slice(0, 3),
)

type SortKey = 'fullName' | Metric | 'trend'
const sortKey = ref<SortKey>('leads')
const sortDir = ref<'asc' | 'desc'>('desc')
function trendOf(row: MemberAnalytics) {
  const before = row.previous.views + row.previous.exchanges + row.previous.leads
  const now = row.views + row.exchanges + row.leads
  return before ? (now - before) / before : 0
}
const tableRows = computed(() => {
  const rows = [...(data.value?.members ?? [])]
  const dir = sortDir.value === 'asc' ? 1 : -1
  rows.sort((a, b) => {
    if (sortKey.value === 'fullName') return a.fullName.localeCompare(b.fullName) * dir
    if (sortKey.value === 'trend') return (trendOf(a) - trendOf(b)) * dir
    return (a[sortKey.value] - b[sortKey.value]) * dir
  })
  return rows
})
function sortBy(key: SortKey) {
  if (sortKey.value === key) sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  else {
    sortKey.value = key
    sortDir.value = key === 'fullName' ? 'asc' : 'desc'
  }
}
function ariaSort(key: SortKey) {
  return sortKey.value === key ? (sortDir.value === 'asc' ? 'ascending' : 'descending') : 'none'
}
const COLUMNS: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: 'fullName', label: 'Member', numeric: false },
  { key: 'views', label: 'Views', numeric: true },
  { key: 'exchanges', label: 'Exchanges', numeric: true },
  { key: 'leads', label: 'Leads', numeric: true },
  { key: 'trend', label: 'Trend', numeric: true },
]
function trendText(row: MemberAnalytics) {
  const before = row.previous.views + row.previous.exchanges + row.previous.leads
  return formatChange(row.views + row.exchanges + row.leads, before) ?? '—'
}
const chartRows = computed(() =>
  (data.value?.members ?? []).map((row) => ({
    id: row.memberId,
    label: row.fullName,
    value: row[chartMetric.value],
  })),
)
</script>

<template>
  <main class="journey-main ops-main connect-page team-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / TEAM / ANALYTICS"
      title="Team analytics."
      intro="How each member is networking, compared with the period before."
    />

    <TeamGate>
      <NoticePanel
        v-if="!contextPending && !can('analytics.view-team')"
        title="Team analytics are for managers and admins."
        icon="pi pi-lock"
      >
        Your role doesn’t include team analytics. Your own numbers are on your Analytics page.
      </NoticePanel>

      <template v-else>
        <div class="ops-tabs team-tabs team-range-tabs" role="tablist" aria-label="Period">
          <button
            v-for="option in RANGE_OPTIONS"
            :key="option.value"
            type="button"
            role="tab"
            class="ops-tab"
            :class="{ 'is-active': range === option.value }"
            :aria-selected="range === option.value"
            @click="range = option.value"
          >
            {{ option.label }}
          </button>
        </div>

        <NoticePanel
          v-if="analytics.error.value"
          title="Analytics couldn’t load."
          tone="warning"
          icon="pi pi-exclamation-triangle"
        >
          {{ errorMessage(analytics.error.value) }}
        </NoticePanel>

        <template v-else>
          <div
            class="ops-stats connect-stats team-analytics-stats"
            :aria-busy="analytics.isFetching.value || undefined"
          >
            <StatTile
              icon="pi pi-eye"
              label="Profile views"
              :value="formatNumber(data?.totals.views ?? 0)"
              :detail="data ? change(data.totals.views, data.previous.views) : ''"
              :loading="loading"
              value-width="3ch"
              has-detail
              :interactive="false"
            />
            <StatTile
              icon="pi pi-arrow-right-arrow-left"
              label="Exchanges"
              :value="formatNumber(data?.totals.exchanges ?? 0)"
              :detail="data ? change(data.totals.exchanges, data.previous.exchanges) : ''"
              :loading="loading"
              has-detail
              :interactive="false"
            />
            <StatTile
              icon="pi pi-inbox"
              label="Leads"
              :value="formatNumber(data?.totals.leads ?? 0)"
              :detail="data ? change(data.totals.leads, data.previous.leads) : ''"
              :loading="loading"
              has-detail
              :interactive="false"
            />
            <StatTile
              icon="pi pi-users"
              label="Active members"
              :value="data?.totals.activeMembers ?? 0"
              :detail="data ? `${data.previous.activeMembers} in the ${rangeLong}` : ''"
              :loading="loading"
              has-detail
              :interactive="false"
            />
          </div>

          <section class="info-card ops-panel" aria-labelledby="team-leaders-title">
            <h2 id="team-leaders-title">Leaderboard</h2>
            <ol class="team-leaders">
              <template v-if="loading">
                <SkeletonRows :rows="3" label="Loading leaderboard">
                  <li class="team-leader">
                    <span class="team-leader-rank" aria-hidden="true">·</span>
                    <PersonAvatar loading />
                    <span class="team-leader-copy">
                      <strong><SkeletonText width="7rem" /></strong>
                      <small><SkeletonText width="9rem" /></small>
                    </span>
                  </li>
                </SkeletonRows>
              </template>
              <li
                v-for="(row, index) in leaders"
                v-else
                :key="row.memberId"
                class="team-leader"
                :class="`is-rank-${index + 1}`"
              >
                <span class="team-leader-rank" :aria-label="`Rank ${index + 1}`">{{
                  index + 1
                }}</span>
                <PersonAvatar :name="row.fullName" :photo-url="row.photoUrl" />
                <span class="team-leader-copy">
                  <strong>
                    <RouterLink :to="{ name: 'team-member', params: { id: row.memberId } }">{{
                      row.fullName
                    }}</RouterLink>
                  </strong>
                  <small
                    >{{ formatNumber(row.leads) }} leads ·
                    {{ formatNumber(row.exchanges) }} exchanges</small
                  >
                </span>
              </li>
              <li v-if="!loading && !leaders.length" class="settings-note">
                <i class="pi pi-info-circle" aria-hidden="true"></i
                ><span>No leads or exchanges in this period yet.</span>
              </li>
            </ol>
          </section>

          <section class="info-card ops-panel" aria-labelledby="team-chart-title">
            <div class="connect-card-head">
              <h2 id="team-chart-title">By member</h2>
              <div class="ops-tabs team-tabs team-metric-tabs" role="tablist" aria-label="Measure">
                <button
                  v-for="metric in METRICS"
                  :key="metric.value"
                  type="button"
                  role="tab"
                  class="ops-tab"
                  :class="{ 'is-active': chartMetric === metric.value }"
                  :aria-selected="chartMetric === metric.value"
                  @click="chartMetric = metric.value"
                >
                  {{ metric.label }}
                </button>
              </div>
            </div>
            <MemberBarChart
              :rows="chartRows"
              :metric-label="METRICS.find((metric) => metric.value === chartMetric)!.label"
              :loading="loading"
            />
          </section>

          <section class="info-card ops-panel" aria-labelledby="team-compare-title">
            <h2 id="team-compare-title">Comparison</h2>
            <div
              class="team-table team-compare-table"
              role="table"
              aria-labelledby="team-compare-title"
            >
              <div class="team-table-head team-compare-row" role="row">
                <span
                  v-for="column in COLUMNS"
                  :key="column.key"
                  role="columnheader"
                  :aria-sort="ariaSort(column.key)"
                  :class="{ 'is-numeric': column.numeric }"
                >
                  <button
                    type="button"
                    class="team-sort"
                    :class="{ 'is-active': sortKey === column.key }"
                    @click="sortBy(column.key)"
                  >
                    {{ column.label }}
                    <i
                      :class="
                        sortKey === column.key
                          ? sortDir === 'asc'
                            ? 'pi pi-sort-up-fill'
                            : 'pi pi-sort-down-fill'
                          : 'pi pi-sort'
                      "
                      aria-hidden="true"
                    ></i>
                  </button>
                </span>
              </div>
              <div class="team-mobile-sort">
                <span class="people-label">Sort by</span>
                <span class="team-mobile-sort-buttons">
                  <button
                    v-for="column in COLUMNS"
                    :key="column.key"
                    type="button"
                    class="team-sort"
                    :class="{ 'is-active': sortKey === column.key }"
                    :aria-pressed="sortKey === column.key"
                    @click="sortBy(column.key)"
                  >
                    {{ column.label }}
                    <i
                      v-if="sortKey === column.key"
                      :class="sortDir === 'asc' ? 'pi pi-arrow-up' : 'pi pi-arrow-down'"
                      aria-hidden="true"
                    ></i>
                  </button>
                </span>
              </div>
              <template v-if="loading">
                <SkeletonRows :rows="5" label="Loading comparison">
                  <div class="team-row team-compare-row" role="row">
                    <span class="team-row-main" role="cell">
                      <PersonAvatar loading size="small" />
                      <span class="people-ident"
                        ><strong><SkeletonText width="7rem" /></strong
                      ></span>
                    </span>
                    <span
                      v-for="column in COLUMNS.slice(1)"
                      :key="column.key"
                      class="team-cell is-numeric"
                      role="cell"
                    >
                      <span class="team-cell-label">{{ column.label }}</span><span
                        ><SkeletonText width="2.5rem"
                      /></span>
                    </span>
                  </div>
                </SkeletonRows>
              </template>
              <div
                v-for="row in tableRows"
                v-else
                :key="row.memberId"
                class="team-row team-compare-row"
                role="row"
              >
                <span class="team-row-main" role="cell">
                  <PersonAvatar :name="row.fullName" :photo-url="row.photoUrl" size="small" />
                  <span class="people-ident">
                    <strong>
                      <RouterLink :to="{ name: 'team-member', params: { id: row.memberId } }">{{
                        row.fullName
                      }}</RouterLink>
                    </strong>
                    <small v-if="row.status === 'suspended'">Suspended</small>
                  </span>
                </span>
                <span class="team-cell is-numeric" role="cell"
                  ><span class="team-cell-label">Views</span
                  ><span>{{ formatNumber(row.views) }}</span></span
                >
                <span class="team-cell is-numeric" role="cell"
                  ><span class="team-cell-label">Exchanges</span
                  ><span>{{ formatNumber(row.exchanges) }}</span></span
                >
                <span class="team-cell is-numeric" role="cell"
                  ><span class="team-cell-label">Leads</span
                  ><span>{{ formatNumber(row.leads) }}</span></span
                >
                <span class="team-cell is-numeric" role="cell">
                  <span class="team-cell-label">Trend</span>
                  <span
                    class="team-trend"
                    :class="{ 'is-up': trendOf(row) > 0, 'is-down': trendOf(row) < 0 }"
                  >
                    <i
                      :class="
                        trendOf(row) > 0
                          ? 'pi pi-arrow-up-right'
                          : trendOf(row) < 0
                            ? 'pi pi-arrow-down-right'
                            : 'pi pi-minus'
                      "
                      aria-hidden="true"
                    ></i>
                    {{ trendText(row) }}
                  </span>
                </span>
              </div>
            </div>
            <p class="settings-note">
              <i class="pi pi-info-circle" aria-hidden="true"></i>
              <span
                >Trend compares views, exchanges and leads combined with the {{ rangeLong }}.
                Invited members aren’t counted until they join.</span
              >
            </p>
          </section>
        </template>
      </template>
    </TeamGate>
  </main>
</template>
