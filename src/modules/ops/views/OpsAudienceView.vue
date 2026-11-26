<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import StatTile from '../../../components/StatTile.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { errorMessage } from '../../../services/errors'
import { downloadFile } from '../../../utils/clipboard'
import { formatNumber } from '../../../utils/format'
import ShareTable, { type ShareRow } from '../../connections/components/ShareTable.vue'
import { useOpsAudience } from '../queries/audience'
import {
  AUDIENCE_RANGES,
  browserLabel,
  campaignLabel,
  countryLabel,
  deviceLabel,
  exportAudienceCsv,
  osLabel,
} from '../services/audience'
import type { AudienceRange } from '../types'

/**
 * Audience & acquisition (/ops/audience): where profile visitors come from (country, device,
 * OS, browser, campaign, referring site) and which campaigns bring sign-ups and paying
 * accounts. Aggregate only (no IPs, user agents or cookies); the API caches it for 5 minutes.
 */
const toast = useToast()
const range = ref<AudienceRange>('30d')
const report = useOpsAudience(range)
const data = computed(() => report.data.value ?? null)
const loading = computed(() => report.isPending.value)
const refreshing = computed(() => report.isFetching.value && !report.isPending.value)
const rangeText = computed(() => AUDIENCE_RANGES.find((item) => item.value === range.value)!.long)
const loadError = computed(() =>
  report.error.value ? errorMessage(report.error.value, 'Audience data couldn’t load.') : '',
)

function n(value: number | undefined) {
  return value === undefined ? null : formatNumber(value)
}

const tiles = computed(() => {
  const d = data.value
  const topCountry = d?.visits.countries.find((row) => row.country)
  const rate =
    d && d.signups.total ? `${Math.round((d.signups.paid / d.signups.total) * 100)}%` : null
  return [
    {
      key: 'views',
      icon: 'pi pi-eye',
      label: 'Profile views',
      value: n(d?.visits.total),
      detail: d ? 'Public pages and card taps' : '',
    },
    {
      key: 'signups',
      icon: 'pi pi-user-plus',
      label: 'Connect sign-ups',
      value: n(d?.signups.total),
      detail: d ? 'With a recorded first visit' : '',
    },
    {
      key: 'paid',
      icon: 'pi pi-star',
      label: 'Paying now',
      value: n(d?.signups.paid),
      detail: d ? (rate ? `${rate} of these sign-ups` : 'No sign-ups yet') : '',
    },
    {
      key: 'country',
      icon: 'pi pi-globe',
      label: 'Top country',
      value: d ? (topCountry ? countryLabel(topCountry.country) : '—') : null,
      detail: d && topCountry ? `${formatNumber(topCountry.views)} views` : d ? 'No data yet' : '',
      width: '6ch',
    },
  ]
})

function rows<T extends { views: number }>(
  list: T[] | undefined,
  other: number | undefined,
  label: (row: T) => { label: string; meta?: string },
  key: (row: T) => string,
): ShareRow[] {
  const result: ShareRow[] = (list ?? []).map((row) => ({
    key: key(row),
    count: row.views,
    ...label(row),
  }))
  if (other) result.push({ key: '__other', label: 'Everything else', count: other })
  return result
}

const visits = computed(() => data.value?.visits)
const campaignRows = computed(() =>
  rows(visits.value?.campaigns, visits.value?.campaignsOther, campaignLabel, (row) =>
    [row.source, row.medium, row.campaign].join('|'),
  ),
)
const referrerRows = computed(() =>
  rows(
    visits.value?.referrers,
    visits.value?.referrersOther,
    (row) => ({ label: row.domain ?? 'Direct, apps or hidden' }),
    (row) => row.domain ?? '',
  ),
)
const countryRows = computed(() =>
  rows(
    visits.value?.countries,
    visits.value?.countriesOther,
    (row) => ({ label: countryLabel(row.country) }),
    (row) => row.country ?? '',
  ),
)
const deviceRows = computed(() =>
  rows(
    visits.value?.devices,
    visits.value?.devicesOther,
    (row) => ({ label: deviceLabel(row.device) }),
    (row) => row.device ?? '',
  ),
)
const osRows = computed(() =>
  rows(
    visits.value?.os,
    visits.value?.osOther,
    (row) => ({ label: osLabel(row.os) }),
    (row) => row.os ?? '',
  ),
)
const browserRows = computed(() =>
  rows(
    visits.value?.browsers,
    visits.value?.browsersOther,
    (row) => ({ label: browserLabel(row.browser) }),
    (row) => row.browser ?? '',
  ),
)
const signupRows = computed(() =>
  (data.value?.signups.campaigns ?? []).map((row) => ({
    key: [row.source, row.medium, row.campaign].join('|'),
    ...campaignLabel(row),
    signups: row.signups,
    paid: row.paid,
  })),
)

const exporting = ref(false)
async function exportCsv() {
  if (exporting.value) return
  exporting.value = true
  try {
    const { filename, blob } = await exportAudienceCsv(range.value)
    downloadFile(filename, blob, 'text/csv;charset=utf-8')
  } catch (error) {
    toast.add({
      severity: 'error',
      summary: errorMessage(error, 'The export didn’t work. Please try again.'),
      life: 4000,
    })
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-audience">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / AUDIENCE"
      title="Audience & acquisition."
      intro="Where profile visitors come from and which campaigns bring sign-ups and paying accounts."
    />

    <div class="conn-analytics-filters ops-audience-filters" role="group" aria-label="Filters">
      <div class="ops-tabs conn-range-tabs" role="radiogroup" aria-label="Date range">
        <button
          v-for="option in AUDIENCE_RANGES"
          :key="option.value"
          type="button"
          role="radio"
          class="ops-tab"
          :class="{ 'is-active': range === option.value }"
          :aria-checked="range === option.value"
          @click="range = option.value"
        >
          {{ option.label }}
        </button>
      </div>
      <span v-if="refreshing" class="conn-muted conn-refreshing" role="status"
        ><span class="bars-loader" aria-hidden="true"></span> Updating</span
      >
      <Button
        class="kedak-outline-action ops-audience-export"
        severity="secondary"
        outlined
        icon="pi pi-download"
        label="Export CSV"
        :loading="exporting"
        :disabled="loading || Boolean(loadError)"
        @click="exportCsv"
      />
    </div>

    <NoticePanel v-if="loadError" tone="warning" title="Audience data couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>

    <template v-else>
      <div class="ops-stats ops-audience-stats">
        <StatTile
          v-for="tile in tiles"
          :key="tile.key"
          :icon="tile.icon"
          :label="tile.label"
          :value="tile.value"
          :detail="tile.detail"
          :value-width="tile.width ?? '3.5ch'"
          has-detail
          :loading="loading"
          :interactive="false"
        />
      </div>

      <section class="info-card ops-panel" aria-labelledby="ops-audience-signups">
        <div class="ops-panel-head">
          <h2 id="ops-audience-signups">Sign-ups by campaign</h2>
          <small class="ops-panel-meta">First visit before sign-up, {{ rangeText }}</small>
        </div>
        <div class="conn-table-scroll">
          <table class="conn-table ops-audience-table">
            <caption class="visually-hidden">
              Connect sign-ups and paying accounts by first-touch campaign
            </caption>
            <thead>
              <tr>
                <th scope="col">Source / medium</th>
                <th scope="col" class="conn-num">Sign-ups</th>
                <th scope="col" class="conn-num">Paying</th>
                <th scope="col" class="conn-num ops-audience-rate">Conversion</th>
              </tr>
            </thead>
            <tbody>
              <template v-if="loading">
                <tr v-for="index in 3" :key="index">
                  <td><SkeletonText width="9rem" /></td>
                  <td class="conn-num"><SkeletonText width="2.5rem" /></td>
                  <td class="conn-num"><SkeletonText width="2.5rem" /></td>
                  <td class="conn-num ops-audience-rate"><SkeletonText width="2.5rem" /></td>
                </tr>
              </template>
              <template v-else>
                <tr v-for="row in signupRows" :key="row.key">
                  <td>
                    <span class="conn-share-label">
                      <span>
                        {{ row.label }}
                        <small v-if="row.meta">{{ row.meta }}</small>
                      </span>
                    </span>
                  </td>
                  <td class="conn-num">{{ formatNumber(row.signups) }}</td>
                  <td class="conn-num">{{ formatNumber(row.paid) }}</td>
                  <td class="conn-num ops-audience-rate">
                    {{ row.signups ? Math.round((row.paid / row.signups) * 100) : 0 }}%
                  </td>
                </tr>
                <tr v-if="!signupRows.length">
                  <td colspan="4" class="conn-muted conn-share-empty">
                    No Connect sign-ups in this period yet.
                  </td>
                </tr>
              </template>
            </tbody>
          </table>
        </div>
      </section>

      <div class="conn-analytics-grid ops-audience-grid">
        <section class="info-card ops-panel" aria-labelledby="ops-audience-campaigns">
          <div class="ops-panel-head">
            <h2 id="ops-audience-campaigns">Visits by campaign</h2>
            <small class="ops-panel-meta">utm_source / medium, campaign below</small>
          </div>
          <ShareTable
            :rows="campaignRows"
            caption="Profile views by UTM source, medium and campaign"
            label-heading="Source / medium"
            count-heading="Views"
            :loading="loading"
            :limit="10"
            empty-text="No profile views in this period yet."
          />
        </section>

        <section class="info-card ops-panel" aria-labelledby="ops-audience-referrers">
          <div class="ops-panel-head">
            <h2 id="ops-audience-referrers">Referring sites</h2>
          </div>
          <ShareTable
            :rows="referrerRows"
            caption="Profile views by referring site"
            label-heading="Site"
            count-heading="Views"
            :loading="loading"
            :limit="10"
            empty-text="No profile views in this period yet."
          />
        </section>

        <section class="info-card ops-panel" aria-labelledby="ops-audience-countries">
          <div class="ops-panel-head">
            <h2 id="ops-audience-countries">Countries</h2>
          </div>
          <ShareTable
            :rows="countryRows"
            caption="Profile views by country"
            label-heading="Country"
            count-heading="Views"
            :loading="loading"
            :limit="10"
            empty-text="No profile views in this period yet."
          />
        </section>

        <section class="info-card ops-panel" aria-labelledby="ops-audience-devices">
          <div class="ops-panel-head">
            <h2 id="ops-audience-devices">Devices</h2>
          </div>
          <ShareTable
            :rows="deviceRows"
            caption="Profile views by device type"
            label-heading="Device"
            count-heading="Views"
            :loading="loading"
            empty-text="No profile views in this period yet."
          />
        </section>

        <section class="info-card ops-panel" aria-labelledby="ops-audience-os">
          <div class="ops-panel-head">
            <h2 id="ops-audience-os">Operating systems</h2>
          </div>
          <ShareTable
            :rows="osRows"
            caption="Profile views by operating system"
            label-heading="System"
            count-heading="Views"
            :loading="loading"
            empty-text="No profile views in this period yet."
          />
        </section>

        <section class="info-card ops-panel" aria-labelledby="ops-audience-browsers">
          <div class="ops-panel-head">
            <h2 id="ops-audience-browsers">Browsers</h2>
          </div>
          <ShareTable
            :rows="browserRows"
            caption="Profile views by browser"
            label-heading="Browser"
            count-heading="Views"
            :loading="loading"
            empty-text="No profile views in this period yet."
          />
        </section>
      </div>

      <p class="settings-note ops-audience-note">
        Aggregate data only: no IP addresses, no full browser strings and no cookies. Countries come
        from IPinfo; bots and repeat views within 30 minutes aren’t counted. Updated every 5
        minutes.
      </p>
    </template>
  </main>
</template>
