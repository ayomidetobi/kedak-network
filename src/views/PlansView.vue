<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Select from 'primevue/select'
import ToggleSwitch from 'primevue/toggleswitch'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../components/ActionButton.vue'
import NoticePanel from '../components/NoticePanel.vue'
import PageHeader from '../components/PageHeader.vue'
import PendingIntegration from '../components/PendingIntegration.vue'
import TextLink from '../components/TextLink.vue'
import SkeletonText from '../components/skeletons/SkeletonText.vue'
import { flagEnabled, type OverrideMode } from '../features/access'
import {
  FEATURE_CATEGORIES,
  FEATURE_KEYS,
  FEATURES,
  featureExplainer,
  type FeatureKey,
  type PlanKey,
} from '../features/catalog'
import {
  LIMIT_LABELS,
  PLAN_LIMITS,
  visiblePlans,
  yearlyDiscountPercent,
  planPrice,
  type BillingInterval,
  type LimitKey,
} from '../features/plans'
import { usePublicPlans } from '../queries/plans'
import { useMyGifts } from '../modules/shop/queries'
import {
  useFeatures,
  usePreviewResetAccess,
  usePreviewSetFlag,
  usePreviewSetOverride,
  useStartCheckout,
} from '../features/useFeatures'
import { errorMessage, isPending } from '../services/errors'
import { confirmAction, formatDate } from '../utils/format'

/**
 * Plans: what each plan includes (generated from features/catalog.ts, so adding a feature updates
 * this page), the current subscription and upgrades (Stripe checkout; pending until keys are set),
 * plus support tools for superusers (per-feature overrides and global flags via the admin API).
 * Pro from a redeemed gift code (GET /connect/me/gifts) shows under "Your plan", with a link to
 * redeem another code on /gift.
 */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const features = useFeatures()
usePublicPlans()
/** Plans offered now (Kedak may hide Free), with current prices from GET /connect/plans. */
const plans = computed(() => visiblePlans())
const checkout = useStartCheckout()

/** The latest-ending gift Pro still running (gifts stack, so that end date is the one to show). */
const gifts = useMyGifts()
const giftPro = computed(() => {
  const now = Date.now()
  const running = (gifts.data.value ?? []).filter((gift) => Date.parse(gift.proEndsAt) > now)
  if (!running.length) return null
  return running.reduce((latest, gift) =>
    Date.parse(gift.proEndsAt) > Date.parse(latest.proEndsAt) ? gift : latest,
  )
})
/** Paid plans win over a gift; a gift only shows as the source when there's no subscription. */
const paidPlan = computed(() => Boolean(features.subscription.value?.currentPeriodEnd))
const setOverride = usePreviewSetOverride()
const setFlag = usePreviewSetFlag()
const resetAccess = usePreviewResetAccess()

const focusFeature = computed(() => {
  const key = route.query.feature
  return typeof key === 'string' && key in FEATURES ? (key as FeatureKey) : null
})
/** The plan that unlocks the focused feature, its price and what else it adds for this account. */
const focusPlan = computed(() =>
  focusFeature.value ? features.upgradePlanFor(focusFeature.value) : null,
)
const focusPrice = computed(() =>
  focusPlan.value ? planPrice(focusPlan.value.key, interval.value) : null,
)
/** ", from €6.40 / month (€76.80 billed yearly)" — empty for a free plan. */
const focusPriceText = computed(() => {
  const price = focusPrice.value
  if (!price || price.perMonth <= 0) return ''
  const note = price.note ? ` (${price.note.toLowerCase()})` : ''
  return `, from ${price.amount} ${price.period}${note}`
})
const alsoUnlocks = computed(() => {
  const plan = focusPlan.value
  if (!plan || !focusFeature.value) return []
  return FEATURE_KEYS.filter(
    (key) =>
      key !== focusFeature.value &&
      FEATURES[key].plans.includes(plan.key) &&
      features.ready.value &&
      !features.can(key),
  ).slice(0, 5)
})

const returnTo = computed(() => {
  const from = route.query.from
  return typeof from === 'string' && from.startsWith('/app') ? from : null
})

/** Billing period for the plan cards; yearly saves yearlyDiscountPercent(). Kept in ?billing=. */
const interval = ref<BillingInterval>(
  ['month', 'monthly'].includes(String(route.query.billing)) ? 'month' : 'year',
)
function setInterval(next: BillingInterval) {
  interval.value = next
  void router.replace({
    query: { ...route.query, billing: next === 'year' ? 'yearly' : 'monthly' },
  })
}

const pendingNote = ref('')
async function upgrade(plan: PlanKey) {
  pendingNote.value = ''
  try {
    await checkout.mutateAsync({ plan, interval: interval.value })
  } catch (error) {
    if (isPending(error)) pendingNote.value = error.message
    else toast.add({ severity: 'error', summary: errorMessage(error), life: 3200 })
  }
}

const rowsByCategory = computed(() =>
  FEATURE_CATEGORIES.map((category) => ({
    category,
    keys: FEATURE_KEYS.filter((key) => FEATURES[key].category === category),
  })),
)
const limitKeys = Object.keys(LIMIT_LABELS) as LimitKey[]
const formatLimit = (value: number | null) =>
  value === null ? 'Unlimited' : value === 0 ? '—' : String(value)

// --- Preview tools -------------------------------------------------------------------------
const overrideOptions = [
  { value: 'plan', label: 'Plan decides' },
  { value: 'grant', label: 'Grant' },
  { value: 'revoke', label: 'Revoke' },
]

async function changeOverride(feature: FeatureKey, value: string) {
  await setOverride.mutateAsync({
    feature,
    mode: value === 'plan' ? null : (value as OverrideMode),
  })
}

async function changeFlag(feature: FeatureKey, enabled: boolean) {
  const verb = enabled ? 'on' : 'off'
  if (!confirmAction(`Turn ${FEATURES[feature].label} ${verb} for every Kedak Connect account?`)) {
    return
  }
  const catalogDefault = FEATURES[feature].flag
  await setFlag.mutateAsync({ feature, enabled: enabled === catalogDefault ? null : enabled })
}

async function reset() {
  await resetAccess.mutateAsync()
  toast.add({ severity: 'success', summary: 'Overrides and flags reset', life: 2400 })
}

function statusFor(key: FeatureKey) {
  const result = features.check(key)
  if (!result) return { label: '', tone: '' }
  if (result.allowed)
    return { label: result.source === 'grant' ? 'On (granted)' : 'On', tone: 'is-ok' }
  const labels = {
    'flag-off': 'Off (flag)',
    revoked: 'Off (revoked)',
    'not-in-plan': 'Not in plan',
  }
  return { label: labels[result.reason!], tone: 'is-warn' }
}
</script>

<template>
  <main class="journey-main ops-main connect-page plans-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / PLAN & BILLING"
      title="Plans."
      intro="Free and Pro for individuals, Team for teams. Pick what fits; change any time."
    />

    <NoticePanel
      v-if="focusFeature"
      :title="`${FEATURES[focusFeature].label} isn’t in your plan`"
      icon="pi pi-lock"
    >
      <p class="plans-lock-what">
        {{ featureExplainer(focusFeature) }}
      </p>
      <p v-if="focusPlan && focusPrice" class="plans-lock-plan">
        <i class="pi pi-star" aria-hidden="true"></i>
        <span
          >Included in <strong>{{ focusPlan.name }}</strong>{{ focusPriceText }}.</span
        >
      </p>
      <template v-if="alsoUnlocks.length">
        <p class="plans-lock-also">{{ focusPlan?.name }} also unlocks:</p>
        <ul class="plans-lock-list">
          <li v-for="key in alsoUnlocks" :key="key">
            <i class="pi pi-check" aria-hidden="true"></i>
            <span
              ><strong>{{ FEATURES[key].label }}</strong> · {{ FEATURES[key].description }}</span
            >
          </li>
        </ul>
      </template>
      <template v-if="focusPlan || returnTo" #actions>
        <Button
          v-if="focusPlan"
          class="kedak-action"
          :label="`Upgrade to ${focusPlan.name}`"
          :loading="checkout.isPending.value"
          @click="upgrade(focusPlan.key)"
        />
        <TextLink v-if="returnTo" :to="returnTo" direction="back">Back to where you were</TextLink>
      </template>
    </NoticePanel>

    <section class="info-card ops-panel plans-current" aria-labelledby="plans-current-title">
      <h2 id="plans-current-title">Your plan</h2>
      <p class="plans-current-name">
        <strong>
          <SkeletonText v-if="!features.ready.value" width="4rem" />
          <template v-else>{{ features.planName.value }}</template>
        </strong>
        <span v-if="features.subscription.value" class="settings-badge is-ok">
          {{ features.subscription.value.status }}
        </span>
      </p>
      <p class="settings-note">
        <i class="pi pi-calendar" aria-hidden="true"></i>
        <span>
          <SkeletonText v-if="!features.ready.value" width="12rem" />
          <template v-else-if="paidPlan && features.subscription.value?.currentPeriodEnd">
            Renews {{ formatDate(features.subscription.value.currentPeriodEnd) }}
            <template v-if="features.plan.value === 'team'">
              · {{ features.subscription.value.seats }} seats
            </template>
          </template>
          <template v-else-if="giftPro"
            >No card needed: nothing renews when the gift ends.</template
          >
          <template v-else>Free forever. No card needed.</template>
        </span>
      </p>
      <p v-if="giftPro" class="settings-note plans-gift-pro">
        <i class="pi pi-gift" aria-hidden="true"></i>
        <span
          ><strong>Pro from a gift until {{ formatDate(giftPro.proEndsAt) }}.</strong>
          <template v-if="paidPlan">
            Your subscription stays as it is; the gift covers Pro if you move to Free.</template
          ></span
        >
      </p>
      <TextLink :to="{ name: 'gift', hash: '#redeem' }" class="plans-gift-link"
        >Redeem a gift code</TextLink
      >
    </section>

    <PendingIntegration
      v-if="pendingNote"
      feature="Plan changes"
      doc="plans-and-entitlements"
      compact
    >
      {{ pendingNote }}
    </PendingIntegration>

    <div class="plans-billing">
      <div class="ops-tabs plans-billing-toggle" role="radiogroup" aria-label="Billing period">
        <button
          type="button"
          role="radio"
          class="ops-tab"
          :class="{ 'is-active': interval === 'month' }"
          :aria-checked="interval === 'month'"
          @click="setInterval('month')"
        >
          Monthly
        </button>
        <button
          type="button"
          role="radio"
          class="ops-tab"
          :class="{ 'is-active': interval === 'year' }"
          :aria-checked="interval === 'year'"
          @click="setInterval('year')"
        >
          Yearly <span class="plans-save-pill">Save {{ yearlyDiscountPercent() }}%</span>
        </button>
      </div>
    </div>

    <div class="plans-grid">
      <article
        v-for="plan in plans"
        :key="plan.key"
        class="info-card plans-card"
        :class="{
          'is-current': features.plan.value === plan.key,
          'is-suggested': focusFeature && features.upgradePlanFor(focusFeature)?.key === plan.key,
        }"
      >
        <p class="plans-card-audience">
          {{ plan.audience === 'team' ? 'For teams' : 'For individuals' }}
        </p>
        <h3>
          {{ plan.name }}
          <span v-if="plan.highlight" class="settings-badge is-warn">{{ plan.highlight }}</span>
        </h3>
        <p class="plans-card-price">
          <strong>{{ planPrice(plan.key, interval).amount }}</strong>
          <span v-if="planPrice(plan.key, interval).period">{{
            planPrice(plan.key, interval).period
          }}</span>
          <s v-if="planPrice(plan.key, interval).savingPercent" class="plans-card-was">
            {{ planPrice(plan.key, 'month').amount }}
          </s>
        </p>
        <p class="plans-card-note">
          {{ planPrice(plan.key, interval).note || 'Free forever' }}
          <span v-if="planPrice(plan.key, interval).savingPercent" class="plans-save-pill">
            Save {{ planPrice(plan.key, interval).savingPercent }}%
          </span>
        </p>
        <p class="plans-card-tagline">{{ plan.tagline }}</p>
        <ul class="plans-card-limits">
          <li v-for="key in limitKeys" :key="key">
            <span>{{ LIMIT_LABELS[key] }}</span>
            <strong>{{ formatLimit(PLAN_LIMITS[plan.key][key]) }}</strong>
          </li>
        </ul>
        <span v-if="features.plan.value === plan.key" class="plans-card-current">
          <i class="pi pi-check-circle" aria-hidden="true"></i> Current plan
        </span>
        <Button
          v-else
          class="kedak-action"
          :label="plan.key === 'free' ? 'Switch to Free' : `Upgrade to ${plan.name}`"
          :loading="checkout.isPending.value && checkout.variables.value?.plan === plan.key"
          @click="upgrade(plan.key)"
        />
      </article>
    </div>

    <section class="info-card ops-panel" aria-labelledby="plans-compare-title">
      <h2 id="plans-compare-title">Compare plans</h2>
      <div class="plans-table-wrap">
        <table class="plans-table">
          <thead>
            <tr>
              <th scope="col">Feature</th>
              <th v-for="plan in plans" :key="plan.key" scope="col">{{ plan.name }}</th>
            </tr>
          </thead>
          <tbody v-for="group in rowsByCategory" :key="group.category">
            <tr class="plans-table-group">
              <th :colspan="plans.length + 1" scope="rowgroup">{{ group.category }}</th>
            </tr>
            <tr v-for="key in group.keys" :key="key" :class="{ 'is-focus': key === focusFeature }">
              <th scope="row">
                <strong>{{ FEATURES[key].label }}</strong>
                <small>{{ FEATURES[key].description }}</small>
              </th>
              <td v-for="plan in plans" :key="plan.key">
                <i
                  v-if="FEATURES[key].plans.includes(plan.key)"
                  class="pi pi-check plans-yes"
                  :aria-label="`Included in ${plan.name}`"
                ></i>
                <span v-else class="plans-no" :aria-label="`Not in ${plan.name}`">—</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section
      v-if="features.canManageAccess.value"
      class="info-card ops-panel plans-preview"
      aria-labelledby="plans-preview-title"
    >
      <div class="connect-card-head">
        <h2 id="plans-preview-title">Support tools</h2>
        <ActionButton
          kind="cancel"
          icon="pi pi-refresh"
          label="Reset overrides"
          compact
          @click="reset"
        />
      </div>
      <p class="settings-note">
        <i class="pi pi-eye" aria-hidden="true"></i>
        <span>
          Kedak administrators only. Overrides apply to your own account; flags turn a feature on or
          off for everyone. Plans change only through billing.
        </span>
      </p>

      <div class="plans-table-wrap">
        <table class="plans-table plans-access-table">
          <thead>
            <tr>
              <th scope="col">Feature</th>
              <th scope="col">Access</th>
              <th scope="col">Override</th>
              <th scope="col">Flag</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="key in FEATURE_KEYS"
              :key="key"
              :class="{ 'is-focus': key === focusFeature }"
            >
              <th scope="row">
                <strong>{{ FEATURES[key].label }}</strong>
                <small
                  ><code>{{ key }}</code></small
                >
              </th>
              <td>
                <span
                  v-if="features.ready.value"
                  class="settings-badge"
                  :class="statusFor(key).tone"
                >
                  {{ statusFor(key).label }}
                </span>
              </td>
              <td>
                <Select
                  :model-value="features.entitlements.value?.overrides[key] ?? 'plan'"
                  :options="overrideOptions"
                  option-label="label"
                  option-value="value"
                  class="kedak-select plans-override"
                  :aria-label="`Override for ${FEATURES[key].label}`"
                  @update:model-value="changeOverride(key, $event)"
                />
              </td>
              <td>
                <ToggleSwitch
                  :model-value="
                    features.entitlements.value
                      ? flagEnabled(key, features.entitlements.value)
                      : true
                  "
                  :aria-label="`Release flag for ${FEATURES[key].label}`"
                  @update:model-value="changeFlag(key, $event)"
                />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="returnTo" class="plans-return">
        <TextLink :to="returnTo">Try the page again</TextLink>
      </p>
    </section>
  </main>
</template>
