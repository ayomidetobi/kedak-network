<script setup lang="ts">
import { computed, ref } from 'vue'
import Select from 'primevue/select'
import { useToast } from 'primevue/usetoast'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import { FEATURE_CATEGORIES, FEATURE_KEYS, FEATURES } from '../../../features/catalog'
import { errorMessage } from '../../../services/errors'
import { confirmAction, formatDateTime, formatRelative } from '../../../utils/format'
import OpsListToolbar from '../components/OpsListToolbar.vue'
import OpsPager from '../components/OpsPager.vue'
import FeatureFlagRow from '../components/plans/FeatureFlagRow.vue'
import OverrideRow from '../components/plans/OverrideRow.vue'
import PlanComparison from '../components/plans/PlanComparison.vue'
import PlanPriceDialog from '../components/plans/PlanPriceDialog.vue'
import PlanRow from '../components/plans/PlanRow.vue'
import { formatMoney } from '../format'
import { useDebouncedSearch, usePagedQuery } from '../composables/usePagedQuery'
import {
  planKeys,
  useFeatureFlags,
  useOpsPlans,
  useRemoveOverride,
  useResetFeatureFlag,
  useSetFeatureFlag,
  useSetYearlyDiscount,
  useUpdatePlan,
} from '../queries/plans'
import { findOverrides, yearlyPrices } from '../services/plans'
import type {
  FeatureKey,
  OpsEntitlementOverride,
  OpsFeatureFlag,
  OpsPlan,
  OverrideMode,
  PlanKey,
} from '../types'

/**
 * Plans & features (/ops/plans, admin only): the plan catalogue (prices, the yearly discount
 * and Free's visibility editable; features and limits from code) with a side-by-side comparison, global
 * feature switches (on/off for everyone, with reset to the default) and every per-account
 * override (added on the account page; removable here). Every change is audited.
 */
const toast = useToast()

// --- Plans -----------------------------------------------------------------------------------
const plans = useOpsPlans()
const PLAN_ORDER: PlanKey[] = ['free', 'pro', 'team']
const planFor = (key: PlanKey) => plans.data.value?.plans.find((plan) => plan.key === key) ?? null
const discount = computed(() => plans.data.value?.yearlyDiscountPercent ?? 0)

const updatePlan = useUpdatePlan()
const setDiscount = useSetYearlyDiscount()
const planBusy = ref<PlanKey | null>(null)
const planError = ref('')

/** Free's visibility (hiding is confirmed by the row). */
async function setVisibility(plan: OpsPlan, visible: boolean) {
  planBusy.value = plan.key
  planError.value = ''
  try {
    await updatePlan.mutateAsync({ key: plan.key, input: { visible } })
    toast.add({
      severity: 'success',
      summary: visible ? `${plan.name} shown on pricing and sign-up` : `${plan.name} hidden`,
      life: 2400,
    })
  } catch (error) {
    planError.value = errorMessage(error, 'The plan couldn’t be updated.')
  } finally {
    planBusy.value = null
  }
}

const editing = ref<OpsPlan | null>(null)
const priceOpen = ref(false)
const priceError = ref<unknown>(null)
const savingPrice = computed(() => updatePlan.isPending.value || setDiscount.isPending.value)
function editPrices(plan: OpsPlan) {
  editing.value = plan
  priceError.value = null
  priceOpen.value = true
}

async function savePrices(input: { monthly: number; discount: number }) {
  const plan = editing.value
  if (!plan) return
  const priceChanged = input.monthly !== plan.monthly.amount
  const discountChanged = input.discount !== discount.value
  if (!priceChanged && !discountChanged) {
    priceOpen.value = false
    return
  }
  const money = (amount: number) => formatMoney({ amount, currency: plan.monthly.currency })
  const seat = plan.perMember ? ' per seat' : ''
  const yearly = yearlyPrices(input.monthly, input.discount)
  const lines = [
    priceChanged
      ? `Monthly: ${money(plan.monthly.amount)} → ${money(input.monthly)}${seat}`
      : `Monthly: ${money(input.monthly)}${seat} (unchanged)`,
    `Yearly: ${money(yearly.perMonth)}${seat} / month, ${money(yearly.perYear)} billed yearly`,
  ]
  if (discountChanged)
    lines.push(`Yearly discount: ${discount.value}% → ${input.discount}% (every paid plan)`)
  if (
    !confirmAction(
      `Change ${plan.name} prices?\n\n${lines.join('\n')}\n\nExisting subscribers keep their current price until they renew or change plan. New checkouts use the new price.`,
    )
  )
    return
  priceError.value = null
  try {
    const results: { stripeSynced?: boolean | null; stripeMessage?: string | null }[] = []
    if (discountChanged) results.push(await setDiscount.mutateAsync({ percent: input.discount }))
    if (priceChanged)
      results.push(
        await updatePlan.mutateAsync({
          key: plan.key,
          input: { monthlyPrice: { amount: input.monthly, currency: plan.monthly.currency } },
        }),
      )
    priceOpen.value = false
    // Saved either way; say so when Stripe didn't get the new prices (not configured or refused).
    const unsynced = results.find((result) => result.stripeSynced === false)
    if (unsynced)
      toast.add({
        severity: 'warn',
        summary: `${plan.name} prices saved, Stripe not updated`,
        detail: unsynced.stripeMessage ?? undefined,
        life: 8000,
      })
    else toast.add({ severity: 'success', summary: `${plan.name} prices saved`, life: 2400 })
  } catch (error) {
    priceError.value = error
  }
}

// --- Global switches -------------------------------------------------------------------------
const flags = useFeatureFlags()
const setFlag = useSetFeatureFlag()
const resetFlag = useResetFeatureFlag()
const busyKey = ref<string | null>(null)
const flagError = ref('')

const groups = computed(() =>
  FEATURE_CATEGORIES.map((category) => ({
    category,
    keys: FEATURE_KEYS.filter((key) => FEATURES[key].category === category),
  })),
)
const flagFor = (key: FeatureKey) => flags.data.value?.find((flag) => flag.key === key) ?? null
const offCount = computed(() => flags.data.value?.filter((flag) => !flag.enabled).length ?? 0)
const overriddenCount = computed(
  () => flags.data.value?.filter((flag) => flag.override !== null).length ?? 0,
)

/** Turning off is already confirmed by the row. */
async function toggle(flag: OpsFeatureFlag, enabled: boolean) {
  busyKey.value = flag.key
  flagError.value = ''
  try {
    await setFlag.mutateAsync({ key: flag.key, enabled })
    toast.add({
      severity: 'success',
      summary: `${flag.label} ${enabled ? 'on' : 'off'} for everyone`,
      life: 2400,
    })
  } catch (error) {
    flagError.value = errorMessage(error, 'The switch couldn’t be saved.')
  } finally {
    busyKey.value = null
  }
}

async function reset(flag: OpsFeatureFlag) {
  const result = flag.defaultEnabled ? 'on' : 'off'
  if (
    !confirmAction(
      `Reset “${flag.label}” to its default?\n\nIt will be ${result} for everyone (${flag.defaultSource === 'env' ? 'server env' : 'catalogue'} default).`,
    )
  )
    return
  busyKey.value = flag.key
  flagError.value = ''
  try {
    const after = await resetFlag.mutateAsync({ key: flag.key })
    toast.add({
      severity: 'success',
      summary: `${flag.label} back to default (${after.enabled ? 'on' : 'off'})`,
      life: 2400,
    })
  } catch (error) {
    flagError.value = errorMessage(error, 'The switch couldn’t be reset.')
  } finally {
    busyKey.value = null
  }
}

// --- Per-account overrides -------------------------------------------------------------------
const { search, term, searching } = useDebouncedSearch()
const ANY = 'any' as const
const mode = ref<OverrideMode | typeof ANY>(ANY)
const feature = ref<FeatureKey | typeof ANY>(ANY)
const sort = ref<'newest' | 'expiring'>('newest')
const overrideFilters = computed(() => ({
  q: term.value || undefined,
  mode: mode.value === ANY ? undefined : mode.value,
  feature: feature.value === ANY ? undefined : feature.value,
  sort: sort.value,
}))
const overrides = usePagedQuery({
  queryKey: (f) => planKeys.overrides(f),
  filters: overrideFilters,
  fetchPage: (query) => findOverrides(query),
})
const overrideFiltered = computed(
  () => Boolean(term.value) || mode.value !== ANY || feature.value !== ANY,
)
const modeSelect = [
  { value: ANY, label: 'Grants and revokes' },
  { value: 'grant', label: 'Grants' },
  { value: 'revoke', label: 'Revokes' },
]
const featureSelect = [
  { value: ANY, label: 'All features' },
  ...FEATURE_KEYS.map((key) => ({ value: key, label: FEATURES[key].label })),
]
const sortSelect = [
  { value: 'newest', label: 'Newest' },
  { value: 'expiring', label: 'Expiring soonest' },
]

const remove = useRemoveOverride()
const removingId = ref<string | null>(null)
const overrideError = ref('')
async function removeOne(override: OpsEntitlementOverride) {
  const what = override.mode === 'grant' ? 'loses' : 'gets back (if the plan has it)'
  if (
    !confirmAction(
      `Remove the ${override.mode} of “${override.featureLabel}” for ${override.account.email}?\n\nThe account ${what} ${override.featureLabel}.`,
    )
  )
    return
  removingId.value = override.id
  overrideError.value = ''
  try {
    await remove.mutateAsync(override)
    toast.add({
      severity: 'success',
      summary: 'Override removed',
      detail: override.account.email,
      life: 2400,
    })
  } catch (error) {
    overrideError.value = errorMessage(error, 'The override couldn’t be removed.')
  } finally {
    removingId.value = null
  }
}
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-plans">
    <PageHeader
      eyebrow="KEDAK CONNECT / OPS / PLANS & FEATURES"
      title="Plans & features."
      intro="The plan catalogue, global feature switches and every per-account exception. Admins only; every change is recorded in the audit log."
    />

    <section class="info-card ops-panel" aria-labelledby="ops-plans-catalogue-title">
      <div class="ops-panel-head">
        <h2 id="ops-plans-catalogue-title">Plans</h2>
        <small class="ops-panel-meta">
          <template v-if="plans.data.value">
            Yearly discount {{ discount }}%<template
              v-if="plans.data.value.discountUpdatedBy && plans.data.value.discountUpdatedAt"
            >
              · changed by {{ plans.data.value.discountUpdatedBy.name }},
              <time
                :datetime="plans.data.value.discountUpdatedAt"
                :title="formatDateTime(plans.data.value.discountUpdatedAt)"
                >{{ formatRelative(plans.data.value.discountUpdatedAt) }}</time
              ></template
            >
          </template>
        </small>
      </div>
      <p v-if="plans.error.value" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i
        ><span>{{ errorMessage(plans.error.value, 'The plans couldn’t load.') }}</span>
      </p>
      <p v-if="planError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ planError }}</span>
      </p>
      <ul class="ops-rows ops-plan-rows">
        <PlanRow
          v-for="key in PLAN_ORDER"
          :key="key"
          :plan-key="key"
          :plan="planFor(key)"
          :loading="plans.isPending.value"
          :busy="planBusy === key"
          @edit="editPrices(planFor(key)!)"
          @visibility="setVisibility(planFor(key)!, $event)"
        />
      </ul>

      <PlanComparison :plans="plans.data.value?.plans" :loading="plans.isPending.value" />

      <p class="settings-note ops-plan-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>
          Price changes apply to new checkouts; existing subscribers keep their price until they
          renew or change plan. Moving a feature between plans or changing a limit is a code change
          (<code>src/features</code> and <code>apps/connect_core/features.py</code>).
        </span>
      </p>
      <PlanPriceDialog
        v-if="editing"
        v-model:visible="priceOpen"
        :plan="editing"
        :discount="discount"
        :loading="savingPrice"
        :error="priceError"
        @confirm="savePrices"
      />
    </section>

    <section class="info-card ops-panel" aria-labelledby="ops-flags-title">
      <div class="ops-panel-head">
        <h2 id="ops-flags-title">Global feature switches</h2>
        <small class="ops-panel-meta" aria-live="polite">
          <template v-if="flags.data.value"
            >{{ offCount }} off · {{ overriddenCount }} overridden</template
          >
        </small>
      </div>
      <NoticePanel title="These switches affect every account" tone="warning" icon="pi pi-globe">
        <p>
          A feature switched off is gone for everyone, whatever their plan or overrides. Use it for
          rollouts and incidents. “Reset to default” removes the switch and goes back to the
          catalogue (or server env) default.
        </p>
      </NoticePanel>
      <p v-if="flagError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ flagError }}</span>
      </p>
      <p v-if="flags.error.value" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i
        ><span>{{ errorMessage(flags.error.value, 'The switches couldn’t load.') }}</span>
      </p>
      <div v-for="group in groups" :key="group.category" class="ops-flag-group">
        <h3>{{ group.category }}</h3>
        <ul class="ops-rows ops-flag-rows">
          <FeatureFlagRow
            v-for="key in group.keys"
            :key="key"
            :flag="flagFor(key)"
            :loading="flags.isPending.value"
            :busy="busyKey === key"
            @toggle="toggle(flagFor(key)!, $event)"
            @reset="reset(flagFor(key)!)"
          />
        </ul>
      </div>
    </section>

    <section class="info-card ops-panel ops-override-panel" aria-labelledby="ops-overrides-title">
      <OpsListToolbar
        v-model:search="search"
        title="Per-account overrides"
        title-id="ops-overrides-title"
        placeholder="Account, feature or note"
        search-label="Search overrides by account, feature or note"
        :searching="searching || overrides.stale.value"
      >
        <template #filters>
          <Select
            v-model="sort"
            :options="sortSelect"
            option-label="label"
            option-value="value"
            class="kedak-select ops-sort"
            aria-label="Sort overrides"
          />
        </template>
      </OpsListToolbar>
      <p class="settings-note ops-override-intro">
        <i class="pi pi-user-edit" aria-hidden="true"></i>
        <span>
          Grants give one account a feature its plan lacks; revokes take one away. Add or change
          them on the account’s page.
        </span>
      </p>
      <div class="ops-filters">
        <Select
          v-model="mode"
          :options="modeSelect"
          option-label="label"
          option-value="value"
          class="kedak-select kedak-select--small"
          aria-label="Grant or revoke"
        />
        <Select
          v-model="feature"
          :options="featureSelect"
          option-label="label"
          option-value="value"
          class="kedak-select kedak-select--small"
          aria-label="Feature"
          filter
          filter-placeholder="Find a feature"
        />
      </div>
      <p v-if="overrideError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ overrideError }}</span>
      </p>
      <ul class="ops-rows ops-override-rows" :class="{ 'is-stale': overrides.stale.value }">
        <SkeletonRows v-if="overrides.pending.value" :rows="4" label="Loading overrides">
          <OverrideRow loading />
        </SkeletonRows>
        <template v-else>
          <OverrideRow
            v-for="item in overrides.items.value"
            :key="item.id"
            :override="item"
            :busy="removingId === item.id"
            @remove="removeOne"
          />
        </template>
      </ul>
      <EmptyState
        v-if="!overrides.pending.value && !overrides.items.value.length"
        icon="pi pi-sliders-h"
        :title="overrideFiltered ? 'No overrides match' : 'No overrides'"
        :text="
          overrideFiltered
            ? 'Try another search or filter.'
            : 'Every account gets exactly what its plan includes.'
        "
      >
        <TextLink :to="{ name: 'ops-accounts' }">Find an account</TextLink>
      </EmptyState>
      <OpsPager
        v-if="overrides.items.value.length"
        :paging="overrides"
        label="Overrides"
        scroll-to="ops-overrides-title"
      />
      <p class="ops-override-foot">
        <TextLink :to="{ name: 'ops-accounts' }">Add an override on an account</TextLink>
      </p>
    </section>
  </main>
</template>
