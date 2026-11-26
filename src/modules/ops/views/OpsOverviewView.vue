<script setup lang="ts">
import { computed } from 'vue'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import StatTile from '../../../components/StatTile.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { errorMessage } from '../../../services/errors'
import { formatNumber } from '../../../utils/format'
import LineChart from '../../connections/components/LineChart.vue'
import AuditEntryRow from '../components/AuditEntryRow.vue'
import StatusBadge from '../components/StatusBadge.vue'
import { STATUS_META } from '../components/statuses'
import { formatMoney } from '../format'
import { useOpsOverview, useRecentActivity } from '../queries/overview'
import type { CardStatus } from '../types'

/**
 * Ops home (/ops): headline numbers, weekly sign-ups, NFC card stock and the latest staff
 * activity. Reference page for the ops area: static frame always renders, data components take
 * `loading`, every tile and row links to the list it summarises.
 */
const router = useRouter()
const overview = useOpsOverview()
const activity = useRecentActivity(8)

const data = computed(() => overview.data.value)
const loading = computed(() => overview.isPending.value)
const loadError = computed(() =>
  overview.error.value ? errorMessage(overview.error.value, 'The overview couldn’t load.') : '',
)

interface Tile {
  key: string
  icon: string
  label: string
  value: string
  detail: string
  to: RouteLocationRaw
  width?: string
}
const tiles = computed<Tile[]>(() => {
  const d = data.value
  const n = (value: number | undefined) => (value === undefined ? '' : formatNumber(value))
  return [
    {
      key: 'accounts',
      icon: 'pi pi-users',
      label: 'Accounts',
      value: n(d?.accounts.total),
      detail: d ? `${n(d.accounts.active)} active · ${n(d.accounts.suspended)} suspended` : '',
      to: { name: 'ops-accounts' },
    },
    {
      key: 'signups',
      icon: 'pi pi-user-plus',
      label: 'New this week',
      value: n(d?.accounts.new7d),
      detail: d ? `${n(d.accounts.new30d)} in the last 30 days` : '',
      to: { name: 'ops-accounts', query: { sort: 'newest' } },
    },
    {
      key: 'paid',
      icon: 'pi pi-star',
      label: 'Paid accounts',
      value: d ? n(d.paid.pro + d.paid.team) : '',
      detail: d ? `Pro ${n(d.paid.pro)} · Team ${n(d.paid.team)}` : '',
      to: { name: 'ops-subscriptions' },
    },
    {
      key: 'mrr',
      icon: 'pi pi-euro',
      label: 'Monthly recurring revenue',
      value: d ? formatMoney(d.mrr) : '',
      detail: 'Yearly plans counted per month',
      to: { name: 'ops-subscriptions' },
      width: '5ch',
    },
    {
      key: 'profiles',
      icon: 'pi pi-id-card',
      label: 'Profiles published',
      value: n(d?.profiles.published),
      detail: d ? `of ${n(d.profiles.total)} · ${n(d.profiles.discoverable)} in people search` : '',
      to: { name: 'ops-accounts' },
    },
    {
      key: 'cards',
      icon: 'pi pi-credit-card',
      label: 'NFC cards',
      value: n(d?.cards.total),
      detail: d ? `${n(d.cards.active)} active · ${n(d.cards.unclaimed)} in stock` : '',
      to: { name: 'ops-cards' },
    },
    {
      key: 'demo',
      icon: 'pi pi-inbox',
      label: 'Demo requests waiting',
      value: n(d?.demoRequests?.pending ?? (d ? 0 : undefined)),
      detail: 'Approve or decline in Ops',
      to: { name: 'ops-demo-requests' },
    },
  ]
})

const cardStatuses = Object.keys(STATUS_META.card) as CardStatus[]
const signupsThisPeriod = computed(
  () => data.value?.signups.reduce((sum, point) => sum + point.value, 0) ?? 0,
)
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-overview">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS"
      title="Overview."
      intro="Accounts, revenue, cards and the latest staff activity across Kedak Connect."
    />

    <NoticePanel v-if="loadError" tone="warning" title="The overview couldn’t load">
      <p>{{ loadError }}</p>
    </NoticePanel>

    <template v-else>
      <div class="ops-stats ops-overview-stats">
        <StatTile
          v-for="tile in tiles"
          :key="tile.key"
          :icon="tile.icon"
          :label="tile.label"
          :value="tile.value"
          :detail="tile.detail"
          :value-width="tile.width ?? '3ch'"
          has-detail
          :loading="loading"
          @select="router.push(tile.to)"
        />
      </div>

      <div class="order-layout ops-overview-layout">
        <div class="order-primary">
          <section class="info-card ops-panel" aria-labelledby="ops-signups-title">
            <div class="ops-panel-head">
              <h2 id="ops-signups-title">Sign-ups</h2>
              <small class="ops-panel-meta">
                <SkeletonText v-if="loading" width="7rem" />
                <template v-else>{{ formatNumber(signupsThisPeriod) }} in 12 weeks</template>
              </small>
            </div>
            <LineChart
              :points="data?.signups ?? []"
              label="New accounts per week"
              unit="sign-ups"
              bucket="week"
              :loading="loading"
              :height="200"
            />
          </section>

          <section class="info-card ops-panel" aria-labelledby="ops-activity-title">
            <div class="ops-panel-head">
              <h2 id="ops-activity-title">Recent activity</h2>
              <TextLink :to="{ name: 'ops-audit' }">Audit log</TextLink>
            </div>
            <ul class="ops-rows">
              <SkeletonRows v-if="activity.isPending.value" :rows="8" label="Loading activity">
                <AuditEntryRow loading />
              </SkeletonRows>
              <template v-else>
                <AuditEntryRow
                  v-for="entry in activity.data.value?.data ?? []"
                  :key="entry.id"
                  :entry="entry"
                />
              </template>
            </ul>
            <p
              v-if="!activity.isPending.value && !activity.data.value?.data.length"
              class="settings-note"
            >
              No staff activity yet.
            </p>
          </section>
        </div>

        <aside class="order-secondary">
          <section class="info-card ops-panel" aria-labelledby="ops-cards-title">
            <div class="ops-panel-head">
              <h2 id="ops-cards-title">NFC cards</h2>
              <TextLink :to="{ name: 'ops-cards' }">Inventory</TextLink>
            </div>
            <ul class="ops-count-list">
              <li v-for="status in cardStatuses" :key="status">
                <RouterLink :to="{ name: 'ops-cards', query: { status } }">
                  <StatusBadge kind="card" :status="status" />
                  <strong>
                    <SkeletonText v-if="loading" width="2.5ch" />
                    <template v-else>{{ formatNumber(data?.cards[status] ?? 0) }}</template>
                  </strong>
                </RouterLink>
              </li>
            </ul>
          </section>

          <section class="info-card ops-panel" aria-labelledby="ops-plans-title">
            <div class="ops-panel-head">
              <h2 id="ops-plans-title">Plans</h2>
              <TextLink :to="{ name: 'ops-subscriptions' }">Subscriptions</TextLink>
            </div>
            <dl class="ops-mini-facts">
              <div>
                <dt>Free</dt>
                <dd>
                  <SkeletonText v-if="loading" width="2.5ch" />
                  <template v-else-if="data">{{
                    formatNumber(data.accounts.active - data.paid.pro - data.paid.team)
                  }}</template>
                </dd>
              </div>
              <div>
                <dt>Pro</dt>
                <dd>
                  <SkeletonText v-if="loading" width="2.5ch" />
                  <template v-else>{{ formatNumber(data?.paid.pro ?? 0) }}</template>
                </dd>
              </div>
              <div>
                <dt>Team</dt>
                <dd>
                  <SkeletonText v-if="loading" width="2.5ch" />
                  <template v-else>{{ formatNumber(data?.paid.team ?? 0) }}</template>
                </dd>
              </div>
              <div>
                <dt>MRR</dt>
                <dd>
                  <SkeletonText v-if="loading" width="5ch" />
                  <template v-else>{{ formatMoney(data?.mrr) }}</template>
                </dd>
              </div>
            </dl>
            <p class="settings-note">Active accounts. Team counts every member.</p>
          </section>
        </aside>
      </div>
    </template>
  </main>
</template>
