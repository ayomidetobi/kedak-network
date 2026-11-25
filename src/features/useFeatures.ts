import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import * as subscriptionApi from '../services/subscription'
import { FEATURES, type FeatureKey, type PlanKey } from './catalog'
import { checkAccess, limitFor, lowestPlanWith, type OverrideMode } from './access'
import { planByKey, type BillingInterval, type LimitKey } from './plans'

export const featureKeys = {
  access: () => ['access'] as const,
  public: (accountId: string) => ['access', 'public', accountId] as const,
}

export function useAccessQuery() {
  return useQuery({
    queryKey: featureKeys.access(),
    queryFn: () => subscriptionApi.getAccess(),
    staleTime: 60_000,
  })
}

/**
 * Feature access for the signed-in account.
 *
 *   const { can, limit, planName } = useFeatures()
 *   v-if="can('connections.import-export')"
 *
 * While access is loading, `can()` returns false (nothing is offered on a guess) and `ready` is
 * false, so gates can show a placeholder instead of an upgrade prompt.
 */
export function useFeatures() {
  const query = useAccessQuery()
  const entitlements = computed(() => query.data.value?.entitlements ?? null)
  const plan = computed<PlanKey | null>(() => entitlements.value?.plan ?? null)

  function check(key: FeatureKey) {
    return entitlements.value ? checkAccess(key, entitlements.value) : null
  }

  return {
    query,
    ready: computed(() => entitlements.value !== null),
    plan,
    planName: computed(() => (plan.value ? planByKey(plan.value).name : '')),
    subscription: computed(() => query.data.value?.subscription ?? null),
    /** Kedak administrators see the support (preview) tools on the Plans page. */
    canManageAccess: computed(() => query.data.value?.canManageAccess === true),
    entitlements,
    can: (key: FeatureKey) => check(key)?.allowed ?? false,
    check,
    limit: (key: LimitKey) => (plan.value ? limitFor(key, plan.value) : 0),
    /** "Pro" / "Team": the plan to suggest when a feature is locked. */
    upgradePlanFor: (key: FeatureKey) => {
      const lowest = lowestPlanWith(key)
      return lowest ? planByKey(lowest) : null
    },
    label: (key: FeatureKey) => FEATURES[key].label,
  }
}

export function usePublicFeatures(accountId: MaybeRefOrGetter<string | null | undefined>) {
  return useQuery({
    queryKey: computed(() => featureKeys.public(toValue(accountId) ?? '')),
    queryFn: () => subscriptionApi.publicFeatures(toValue(accountId)!),
    enabled: computed(() => Boolean(toValue(accountId))),
  })
}

function useAccessSaved() {
  const client = useQueryClient()
  return (state: subscriptionApi.AccessState) => {
    client.setQueryData(featureKeys.access(), state)
    void client.invalidateQueries({ queryKey: ['access', 'public'] })
  }
}

export function useStartCheckout() {
  return useMutation({
    mutationFn: (input: { plan: PlanKey; interval: BillingInterval }) =>
      subscriptionApi.startCheckout(input.plan, input.interval),
  })
}

export function useCancelSubscription() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => subscriptionApi.cancelSubscription(),
    onSuccess: () => void client.invalidateQueries({ queryKey: featureKeys.access() }),
  })
}

export function useOpenBillingPortal() {
  return useMutation({ mutationFn: () => subscriptionApi.openBillingPortal() })
}

export function usePreviewSetPlan() {
  const saved = useAccessSaved()
  return useMutation({ mutationFn: subscriptionApi.previewSetPlan, onSuccess: saved })
}

export function usePreviewSetOverride() {
  const saved = useAccessSaved()
  return useMutation({
    mutationFn: (input: { feature: FeatureKey; mode: OverrideMode | null }) =>
      subscriptionApi.previewSetOverride(input.feature, input.mode),
    onSuccess: saved,
  })
}

export function usePreviewSetFlag() {
  const saved = useAccessSaved()
  return useMutation({
    mutationFn: (input: { feature: FeatureKey; enabled: boolean | null }) =>
      subscriptionApi.previewSetFlag(input.feature, input.enabled),
    onSuccess: saved,
  })
}

export function usePreviewResetAccess() {
  const saved = useAccessSaved()
  return useMutation({ mutationFn: subscriptionApi.previewResetAccess, onSuccess: saved })
}
