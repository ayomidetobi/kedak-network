import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  getFeatureFlags,
  getPlans,
  removeOverride,
  resetFeatureFlag,
  setFeatureFlag,
  setYearlyDiscount,
  updatePlan,
} from '../services/plans'
import type {
  OpsEntitlementOverride,
  OpsFeatureFlag,
  OpsPlanCatalogue,
  OverrideQuery,
  PlanUpdateInput,
} from '../types'
import { planKeys as publicPlanKeys } from '../../../queries/plans'
import { opsKeys } from './keys'

export const planKeys = {
  all: () => [...opsKeys.all(), 'plans'] as const,
  plans: () => [...planKeys.all(), 'catalogue'] as const,
  features: () => [...planKeys.all(), 'features'] as const,
  overrides: (filters: OverrideQuery) => [...planKeys.all(), 'overrides', filters] as const,
}

/** Plan catalogue: plans, prices, visibility and the yearly discount (GET /connect/ops/plans). */
export function useOpsPlans() {
  return useQuery({ queryKey: planKeys.plans(), queryFn: () => getPlans() })
}

/** Price or visibility change on one plan: patch it in the cached catalogue, audit goes stale. */
export function useUpdatePlan() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (vars: { key: string; input: PlanUpdateInput; note?: string }) =>
      updatePlan(vars.key, vars.input, vars.note),
    onSuccess: (plan) => {
      client.setQueryData<OpsPlanCatalogue>(planKeys.plans(), (catalogue) =>
        catalogue
          ? {
              ...catalogue,
              plans: catalogue.plans.map((item) => (item.key === plan.key ? plan : item)),
            }
          : catalogue,
      )
      void client.invalidateQueries({ queryKey: opsKeys.overview() })
      void client.invalidateQueries({ queryKey: opsKeys.audit() })
      // Customer pricing in this browser shows the new prices / visibility at once.
      void client.invalidateQueries({ queryKey: publicPlanKeys.public() })
    },
  })
}

/** Yearly discount for every paid plan: the response is the whole catalogue. */
export function useSetYearlyDiscount() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (vars: { percent: number; note?: string }) =>
      setYearlyDiscount(vars.percent, vars.note),
    onSuccess: (catalogue) => {
      client.setQueryData(planKeys.plans(), catalogue)
      void client.invalidateQueries({ queryKey: opsKeys.overview() })
      void client.invalidateQueries({ queryKey: opsKeys.audit() })
      // Customer pricing in this browser shows the new prices / visibility at once.
      void client.invalidateQueries({ queryKey: publicPlanKeys.public() })
    },
  })
}

/** Every feature's global release state (GET /connect/ops/features). */
export function useFeatureFlags() {
  return useQuery({ queryKey: planKeys.features(), queryFn: () => getFeatureFlags() })
}

/** Flag writes: patch the feature in the cached list, then mark the audit log stale. */
function useFlagWrite<V>(write: (vars: V) => Promise<OpsFeatureFlag>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: write,
    onSuccess: (flag) => {
      client.setQueryData<OpsFeatureFlag[]>(planKeys.features(), (list) =>
        list?.map((item) => (item.key === flag.key ? flag : item)),
      )
      void client.invalidateQueries({ queryKey: opsKeys.audit() })
    },
  })
}

export function useSetFeatureFlag() {
  return useFlagWrite((vars: { key: string; enabled: boolean; note?: string }) =>
    setFeatureFlag(vars.key, vars.enabled, vars.note),
  )
}

export function useResetFeatureFlag() {
  return useFlagWrite((vars: { key: string; note?: string }) =>
    resetFeatureFlag(vars.key, vars.note),
  )
}

/** Removes an override (account endpoint); the overview, feature counts and account go stale. */
export function useRemoveOverride() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (override: OpsEntitlementOverride) => removeOverride(override),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: planKeys.all() })
      void client.invalidateQueries({ queryKey: [...opsKeys.all(), 'accounts'] })
      void client.invalidateQueries({ queryKey: opsKeys.audit() })
    },
  })
}
