<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import FeatureGate from '../../../features/FeatureGate.vue'
import { useFeatures } from '../../../features/useFeatures'
import Select from 'primevue/select'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import StatTile from '../../../components/StatTile.vue'
import { useNetworkingAnalytics } from '../../../queries/analytics'
import { useProfiles } from '../../../queries/profiles'
import { ANALYTICS_RANGES, TRAFFIC_SOURCES, bucketOf } from '../../../services/analytics'
import { errorMessage } from '../../../services/errors'
import type { AnalyticsRange } from '../../../types/network'
import { formatChange, formatNumber } from '../../../utils/format'
import BarChart from '../components/BarChart.vue'
import LineChart from '../components/LineChart.vue'
import ShareTable, { type ShareRow } from '../components/ShareTable.vue'

/** Networking analytics: views, visitors, clicks, exchanges, leads, links and sources. */
const range = ref<AnalyticsRange>('30d')
// Free plans see the last 7 days; longer ranges need analytics.advanced.
const router = useRouter()
const features = useFeatures()
const advanced = computed(() => features.can('analytics.advanced'))
watch(
  () => [features.ready.value, advanced.value] as const,
  ([ready, allowed]) => {
    if (ready && !allowed) range.value = '7d'
  },
  { immediate: true },
)
function selectRange(value: AnalyticsRange) {
  if (value !== '7d' && features.ready.value && !advanced.value) {
    void router.push({ name: 'plans', query: { feature: 'analytics.advanced' } })
    return
  }
  range.value = value
}
const profileId = ref<string>('all')
const profiles = useProfiles()
const report = useNetworkingAnalytics(() => ({
  range: range.value,
  profileId: profileId.value === 'all' ? null : profileId.value,
}))

const data = computed(() => report.data.value ?? null)
const loading = computed(() => report.isPending.value)
const refreshing = computed(() => report.isFetching.value && !report.isPending.value)
const bucket = computed(() => bucketOf(data.value?.range ?? range.value))
const rangeText = computed(() => ANALYTICS_RANGES.find((item) => item.value === range.value)!.long)

const profileOptions = computed(() => [
  { value: 'all', label: 'All profiles' },
  ...(profiles.data.value ?? []).map((profile) => ({
    value: profile.id,
    label: `${profile.label} (/@${profile.slug})`,
  })),
])

function change(current: number, previous: number) {
  const value = formatChange(current, previous)
  if (value === null) return current ? 'New this period' : 'No change'
  return `${value} vs previous`
}

const tiles = computed(() => {
  const value = data.value
  return [
    {
      key: 'views',
      icon: 'pi pi-eye',
      label: 'Profile views',
      value: value?.totals.views,
      detail: value ? change(value.totals.views, value.previous.views) : '',
    },
    {
      key: 'unique',
      icon: 'pi pi-user',
      label: 'Unique visitors',
      value: value?.totals.uniqueVisitors,
      detail:
        value && value.totals.views
          ? `${Math.round((value.totals.uniqueVisitors / value.totals.views) * 100)}% of views`
          : value
            ? 'No visitors yet'
            : '',
    },
    {
      key: 'clicks',
      icon: 'pi pi-external-link',
      label: 'Link clicks',
      value: value?.totals.linkClicks,
      detail: value ? change(value.totals.linkClicks, value.previous.linkClicks) : '',
    },
    {
      key: 'exchanges',
      icon: 'pi pi-arrow-right-arrow-left',
      label: 'Exchanges',
      value: value?.totals.exchanges,
      detail: value ? change(value.totals.exchanges, value.previous.exchanges) : '',
    },
    {
      key: 'leads',
      icon: 'pi pi-inbox',
      label: 'Leads',
      value: value?.totals.leads,
      detail: value ? change(value.totals.leads, value.previous.leads) : '',
    },
  ]
})

const KIND_LABEL = { social: 'Social', custom: 'Link', file: 'File', video: 'Video' } as const
const KIND_ICON = {
  social: 'pi pi-share-alt',
  custom: 'pi pi-link',
  file: 'pi pi-file',
  video: 'pi pi-video',
} as const
const linkRows = computed<ShareRow[]>(() =>
  (data.value?.links ?? []).map((link) => ({
    key: link.linkId,
    label: link.label,
    meta: KIND_LABEL[link.kind],
    icon: KIND_ICON[link.kind],
    count: link.clicks,
  })),
)
const sourceRows = computed<ShareRow[]>(() =>
  (data.value?.sources ?? [])
    .map((item) => {
      const meta = TRAFFIC_SOURCES.find((source) => source.value === item.source)
      return {
        key: item.source,
        label: meta?.label ?? item.source,
        icon: meta?.icon,
        count: item.count,
      }
    })
    .sort((a, b) => b.count - a.count),
)
</script>

<template>
  <main class="journey-main ops-main connect-page conn-module">
    <PageHeader
      eyebrow="KEDAK CONNECT / ANALYTICS"
      title="Analytics."
      intro="How people find your profile, what they tap and who connects back."
    />

    <div class="conn-analytics-filters" role="group" aria-label="Analytics filters">
      <div class="ops-tabs conn-range-tabs" role="radiogroup" aria-label="Date range">
        <button
          v-for="option in ANALYTICS_RANGES"
          :key="option.value"
          type="button"
          role="radio"
          class="ops-tab"
          :class="{ 'is-active': range === option.value }"
          :aria-checked="range === option.value"
          @click="selectRange(option.value)"
        >
          {{ option.label }}
          <i
            v-if="option.value !== '7d' && features.ready.value && !advanced"
            class="pi pi-lock"
            aria-label="Needs a paid plan"
          ></i>
        </button>
      </div>
      <Select
        v-model="profileId"
        :options="profileOptions"
        option-label="label"
        option-value="value"
        class="kedak-select conn-toolbar-select"
        aria-label="Profile"
      />
      <span v-if="refreshing" class="conn-muted conn-refreshing" role="status"
        ><span class="bars-loader" aria-hidden="true"></span> Updating</span
      >
    </div>

    <NoticePanel
      v-if="report.error.value"
      title="Analytics couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(report.error.value) }}
    </NoticePanel>

    <div class="ops-stats conn-analytics-stats">
      <StatTile
        v-for="tile in tiles"
        :key="tile.key"
        :icon="tile.icon"
        :label="tile.label"
        :value="tile.value === undefined ? null : formatNumber(tile.value)"
        :detail="tile.detail"
        :loading="loading"
        value-width="3.5ch"
        has-detail
        :interactive="false"
      />
    </div>

    <div class="conn-analytics-grid">
      <section class="info-card ops-panel conn-chart-card" aria-labelledby="views-chart-title">
        <div class="connect-card-head">
          <h2 id="views-chart-title">Profile views</h2>
          <span class="conn-muted"
            >{{ bucket === 'day' ? 'Per day' : bucket === 'week' ? 'Per week' : 'Per month' }},
            {{ rangeText }}</span
          >
        </div>
        <LineChart
          :points="data?.views ?? []"
          label="Profile views"
          unit="views"
          :bucket="bucket"
          :loading="loading"
        />
      </section>

      <section class="info-card ops-panel conn-chart-card" aria-labelledby="exchanges-chart-title">
        <div class="connect-card-head">
          <h2 id="exchanges-chart-title">Exchanges and leads</h2>
          <span class="conn-muted">{{
            bucket === 'day' ? 'Per day' : bucket === 'week' ? 'Per week' : 'Per month'
          }}</span>
        </div>
        <BarChart
          :series="[
            { key: 'exchanges', label: 'Exchanges', points: data?.exchanges ?? [], tone: 'accent' },
            { key: 'leads', label: 'Leads', points: data?.leads ?? [], tone: 'ink' },
          ]"
          label="Exchanges and leads"
          :bucket="bucket"
          :loading="loading"
        />
      </section>

      <section class="info-card ops-panel" aria-labelledby="links-title">
        <h2 id="links-title">Link engagement</h2>
        <FeatureGate feature="analytics.advanced" mode="inline">
          <ShareTable
            :rows="linkRows"
            caption="Clicks per link on your profile"
            label-heading="Link"
            count-heading="Clicks"
            :loading="loading"
            empty-text="No link clicks in this period yet."
          />
        </FeatureGate>
      </section>

      <section class="info-card ops-panel" aria-labelledby="sources-title">
        <h2 id="sources-title">Traffic sources</h2>
        <FeatureGate feature="analytics.advanced" mode="inline">
          <ShareTable
            :rows="sourceRows"
            caption="Profile views by how visitors arrived"
            label-heading="Source"
            count-heading="Views"
            :loading="loading"
            empty-text="No profile views in this period yet. Share your card, QR code or link."
          />
        </FeatureGate>
      </section>
    </div>

    <p class="settings-note conn-analytics-note">
      <i class="pi pi-info-circle" aria-hidden="true"></i>
      <span
        >Preview: numbers combine sample history (demo account only) with visits recorded in this
        browser. Real analytics arrive with the Kedak Connect API.</span
      >
    </p>
  </main>
</template>
