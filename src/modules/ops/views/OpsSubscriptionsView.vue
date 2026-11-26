<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'
import Select from 'primevue/select'
import { useToast } from 'primevue/usetoast'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import StatTile from '../../../components/StatTile.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import { errorMessage, fieldError } from '../../../services/errors'
import { useAuthStore } from '../../../stores/auth'
import { formatNumber } from '../../../utils/format'
import OpsListToolbar from '../components/OpsListToolbar.vue'
import OpsPager from '../components/OpsPager.vue'
import ReasonDialog from '../components/accounts/ReasonDialog.vue'
import { statusOptions } from '../components/statuses'
import SubscriptionRow, {
  type SubscriptionAction,
} from '../components/subscriptions/SubscriptionRow.vue'
import { useDebouncedSearch, usePagedQuery } from '../composables/usePagedQuery'
import { formatMoney } from '../format'
import {
  subscriptionKeys,
  useCancelAtPeriodEnd,
  useEndSubscription,
  useResumeSubscription,
  useSubscriptionStats,
} from '../queries/subscriptions'
import { findSubscriptions } from '../services/subscriptions'
import type {
  BillingInterval,
  OpsSubscription,
  SubscriptionProvider,
  SubscriptionSort,
  SubscriptionStatus,
} from '../types'

/**
 * Subscriptions (/ops/subscriptions, ops + admin): every Connect subscription with tiles, search
 * (`?q=` from audit links), filters and sort, all kept in the URL. Read-only for ops; admins can
 * cancel, resume or end manual (comped) ones. Stripe ones link to the Stripe dashboard.
 */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const auth = useAuthStore()

const one = (value: unknown) => (typeof value === 'string' && value ? value : undefined)
const pick = <T extends string>(value: unknown, allowed: readonly T[]): T | undefined =>
  allowed.includes(value as T) ? (value as T) : undefined

const { search, term, searching } = useDebouncedSearch(one(route.query.q) ?? '')
const ALL = 'all' as const
const status = ref<SubscriptionStatus | typeof ALL>(
  pick(route.query.status, ['active', 'trialing', 'past_due', 'canceled']) ?? ALL,
)
const plan = ref<'pro' | 'team' | typeof ALL>(pick(route.query.plan, ['pro', 'team']) ?? ALL)
const provider = ref<SubscriptionProvider | typeof ALL>(
  pick(route.query.provider, ['stripe', 'manual']) ?? ALL,
)
const interval = ref<BillingInterval | typeof ALL>(
  pick(route.query.interval, ['month', 'year']) ?? ALL,
)
const set = <T,>(value: T | typeof ALL): T | undefined => (value === ALL ? undefined : value)
const sort = ref<SubscriptionSort>(
  pick(route.query.sort, ['renewal', 'newest', 'amount']) ?? 'renewal',
)

const filters = computed(() => ({
  q: term.value || undefined,
  status: set(status.value),
  plan: set(plan.value),
  provider: set(provider.value),
  interval: set(interval.value),
  sort: sort.value,
}))

// Keep the URL in step so a filtered view can be shared or reloaded.
watch(filters, (value) => {
  const query: LocationQueryRaw = {}
  for (const [key, item] of Object.entries(value)) if (item && item !== 'renewal') query[key] = item
  void router.replace({ query })
})
// Links that land here while the page is open (an audit entry's subscription target).
watch(
  () => route.query.q,
  (q) => {
    const next = one(q) ?? ''
    if (next !== term.value) search.value = next
  },
)

const list = usePagedQuery({
  queryKey: (f) => subscriptionKeys.list(f),
  filters,
  fetchPage: (query) => findSubscriptions(query),
})
const stats = useSubscriptionStats()
const listError = computed(() =>
  list.error.value ? errorMessage(list.error.value, 'The subscriptions couldn’t load.') : '',
)

const anyFilter = computed(
  () =>
    Boolean(term.value) ||
    [status.value, plan.value, provider.value, interval.value].some((value) => value !== ALL),
)
function clearFilters() {
  search.value = ''
  status.value = plan.value = provider.value = interval.value = ALL
}

// --- Tiles -----------------------------------------------------------------------------------
interface Tile {
  key: string
  icon: string
  label: string
  value: string
  active: boolean
  select?: () => void
  width?: string
}
const toggleStatus = (value: SubscriptionStatus) => () => {
  status.value = status.value === value ? ALL : value
}
const tiles = computed<Tile[]>(() => {
  const s = stats.data.value
  const n = (value: number | undefined) => (value === undefined ? '' : formatNumber(value))
  return [
    {
      key: 'active',
      icon: 'pi pi-check-circle',
      label: 'Active',
      value: n(s?.active),
      active: status.value === 'active',
      select: toggleStatus('active'),
    },
    {
      key: 'trialing',
      icon: 'pi pi-clock',
      label: 'Trialing',
      value: n(s?.trialing),
      active: status.value === 'trialing',
      select: toggleStatus('trialing'),
    },
    {
      key: 'past_due',
      icon: 'pi pi-exclamation-triangle',
      label: 'Past due',
      value: n(s?.pastDue),
      active: status.value === 'past_due',
      select: toggleStatus('past_due'),
    },
    {
      key: 'canceled',
      icon: 'pi pi-times-circle',
      label: 'Canceled',
      value: n(s?.canceled),
      active: status.value === 'canceled',
      select: toggleStatus('canceled'),
    },
    {
      key: 'mrr',
      icon: 'pi pi-euro',
      label: 'MRR (EUR)',
      value: s ? formatMoney(s.mrr) : '',
      active: false,
      width: '5ch',
    },
    {
      key: 'manual',
      icon: 'pi pi-gift',
      label: 'Comps / manual',
      value: n(s?.manual),
      active: provider.value === 'manual',
      select: () => {
        provider.value = provider.value === 'manual' ? ALL : 'manual'
      },
    },
  ]
})

// --- Filter options --------------------------------------------------------------------------
const statusSelect = [{ value: ALL, label: 'All statuses' }, ...statusOptions('subscription')]
const planSelect = [
  { value: ALL, label: 'All plans' },
  { value: 'pro', label: 'Pro' },
  { value: 'team', label: 'Team' },
]
const providerSelect = [
  { value: ALL, label: 'Any provider' },
  { value: 'stripe', label: 'Stripe' },
  { value: 'manual', label: 'Manual' },
]
const intervalSelect = [
  { value: ALL, label: 'Any interval' },
  { value: 'month', label: 'Monthly' },
  { value: 'year', label: 'Yearly' },
]
const sortSelect = [
  { value: 'renewal', label: 'Renewal soonest' },
  { value: 'newest', label: 'Newest' },
  { value: 'amount', label: 'Highest amount' },
]

// --- Admin actions (manual subscriptions) ----------------------------------------------------
const cancel = useCancelAtPeriodEnd()
const resume = useResumeSubscription()
const end = useEndSubscription()

const dialog = ref<{ action: SubscriptionAction; sub: OpsSubscription } | null>(null)
const dialogOpen = ref(false)
const dialogError = ref('')
const dialogFieldError = ref('')

const DIALOGS: Record<
  SubscriptionAction,
  { title: string; action: string; icon: string; danger: boolean; required: boolean }
> = {
  cancel: {
    title: 'Cancel at period end?',
    action: 'Cancel at period end',
    icon: 'pi pi-calendar-times',
    danger: false,
    required: false,
  },
  resume: {
    title: 'Resume this subscription?',
    action: 'Resume',
    icon: 'pi pi-replay',
    danger: false,
    required: false,
  },
  end: {
    title: 'End this plan now?',
    action: 'End now',
    icon: 'pi pi-stop-circle',
    danger: true,
    required: true,
  },
}
const dialogMeta = computed(() => (dialog.value ? DIALOGS[dialog.value.action] : DIALOGS.cancel))
const dialogLoading = computed(
  () => cancel.isPending.value || resume.isPending.value || end.isPending.value,
)

function openAction(action: SubscriptionAction, sub: OpsSubscription) {
  dialog.value = { action, sub }
  dialogError.value = ''
  dialogFieldError.value = ''
  dialogOpen.value = true
}

const DONE: Record<SubscriptionAction, string> = {
  cancel: 'Set to end at the period end',
  resume: 'Subscription resumed',
  end: 'Plan ended',
}

async function confirmAction(note: string) {
  if (!dialog.value) return
  const { action, sub } = dialog.value
  dialogError.value = ''
  dialogFieldError.value = ''
  try {
    if (action === 'cancel') await cancel.mutateAsync({ id: sub.id, note })
    else if (action === 'resume') await resume.mutateAsync({ id: sub.id, note })
    else await end.mutateAsync({ id: sub.id, note })
    dialogOpen.value = false
    toast.add({
      severity: 'success',
      summary: DONE[action],
      detail: sub.account.email,
      life: 2400,
    })
  } catch (error) {
    dialogFieldError.value = fieldError(error, 'note')
    dialogError.value = dialogFieldError.value
      ? ''
      : errorMessage(error, 'That didn’t work. Try again.')
  }
}
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-subscriptions">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / SUBSCRIPTIONS"
      title="Subscriptions."
      intro="Every paid and comped plan: who pays, how much, and when it renews or ends."
    />

    <NoticePanel title="Stripe is the source of truth for Stripe billing" icon="pi pi-credit-card">
      <p>
        Plan, status and renewal dates of Stripe subscriptions come from Stripe webhooks. Change
        them in the Stripe dashboard (“View in Stripe” on a row).
        <template v-if="auth.isAdmin">Manual comps can be ended or set to end here.</template>
        <template v-else>Only admins can change manual comps.</template>
      </p>
    </NoticePanel>

    <div class="ops-stats ops-sub-stats">
      <StatTile
        v-for="tile in tiles"
        :key="tile.key"
        :icon="tile.icon"
        :label="tile.label"
        :value="tile.value"
        :value-width="tile.width ?? '2.5ch'"
        :active="tile.active"
        :interactive="Boolean(tile.select)"
        :loading="stats.isPending.value"
        @select="tile.select?.()"
      />
    </div>

    <section class="info-card ops-panel ops-sub-panel" aria-labelledby="ops-subs-title">
      <OpsListToolbar
        v-model:search="search"
        title="Subscriptions"
        title-id="ops-subs-title"
        placeholder="Account email or name"
        search-label="Search subscriptions by account email or name"
        :searching="searching || list.stale.value"
      >
        <template #filters>
          <Select
            v-model="sort"
            :options="sortSelect"
            option-label="label"
            option-value="value"
            class="kedak-select ops-sort"
            aria-label="Sort"
          />
        </template>
      </OpsListToolbar>

      <div class="ops-filters ops-sub-filters">
        <Select
          v-model="status"
          :options="statusSelect"
          option-label="label"
          option-value="value"
          class="kedak-select kedak-select--small"
          aria-label="Status"
        />
        <Select
          v-model="plan"
          :options="planSelect"
          option-label="label"
          option-value="value"
          class="kedak-select kedak-select--small"
          aria-label="Plan"
        />
        <Select
          v-model="provider"
          :options="providerSelect"
          option-label="label"
          option-value="value"
          class="kedak-select kedak-select--small"
          aria-label="Provider"
        />
        <Select
          v-model="interval"
          :options="intervalSelect"
          option-label="label"
          option-value="value"
          class="kedak-select kedak-select--small"
          aria-label="Billing interval"
        />
        <button v-if="anyFilter" type="button" class="ops-clear-filters" @click="clearFilters">
          <i class="pi pi-times" aria-hidden="true"></i>Clear filters
        </button>
      </div>

      <p v-if="listError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ listError }}</span>
      </p>

      <ul class="ops-rows ops-sub-rows" :class="{ 'is-stale': list.stale.value }">
        <SkeletonRows v-if="list.pending.value" :rows="8" label="Loading subscriptions">
          <SubscriptionRow loading />
        </SkeletonRows>
        <template v-else>
          <SubscriptionRow
            v-for="sub in list.items.value"
            :key="sub.id"
            :subscription="sub"
            @action="openAction"
          />
        </template>
      </ul>

      <EmptyState
        v-if="!list.pending.value && !listError && !list.items.value.length"
        icon="pi pi-receipt"
        :title="anyFilter ? 'No subscriptions match' : 'No subscriptions yet'"
        :text="anyFilter ? 'Try another search or clear the filters.' : ''"
      />

      <OpsPager
        v-if="list.items.value.length"
        :paging="list"
        label="Subscriptions"
        scroll-to="ops-subs-title"
      />
    </section>

    <ReasonDialog
      v-model:visible="dialogOpen"
      :title="dialogMeta.title"
      :action-label="dialogMeta.action"
      :action-icon="dialogMeta.icon"
      :danger="dialogMeta.danger"
      :required="dialogMeta.required"
      :reason-label="dialogMeta.required ? 'Why it ends (kept in the audit log)' : undefined"
      :loading="dialogLoading"
      :error="dialogError"
      :field-error="dialogFieldError"
      @confirm="confirmAction"
    >
      <template v-if="dialog?.action === 'cancel'">
        <p>
          {{ dialog.sub.account.email }} keeps {{ dialog.sub.plan === 'team' ? 'Team' : 'Pro' }}
          until the period ends, then drops to Free. You can resume it before then.
        </p>
      </template>
      <template v-else-if="dialog?.action === 'resume'">
        <p>The plan renews as usual instead of ending at the period end.</p>
      </template>
      <template v-else-if="dialog">
        <p>
          {{ dialog.sub.account.email }} drops to Free straight away<template
            v-if="dialog.sub.plan === 'team'"
          >
            and the team loses Team features</template
          >. This can’t be undone; a new comp would be needed.
        </p>
      </template>
    </ReasonDialog>
  </main>
</template>
