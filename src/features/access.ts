/**
 * The access rule, as a pure function (the server implements the same one). Used by the
 * composable, the router guard, services and tests.
 */
import { FEATURES, type FeatureKey, type PlanKey } from './catalog'
import { PLAN_LIMITS, type LimitKey } from './plans'

export type OverrideMode = 'grant' | 'revoke'

export interface Entitlements {
  plan: PlanKey
  /** Per-account exceptions set by Kedak support (or the preview tools). */
  overrides: Partial<Record<FeatureKey, OverrideMode>>
  /** Global flag overrides (rollouts); missing keys use the catalog's `flag`. */
  flags: Partial<Record<FeatureKey, boolean>>
}

export type DenialReason = 'flag-off' | 'not-in-plan' | 'revoked'

export interface AccessResult {
  allowed: boolean
  reason: DenialReason | null
  /** Why it's allowed: the plan, or a support grant. */
  source: 'plan' | 'grant' | null
}

export function flagEnabled(key: FeatureKey, entitlements: Pick<Entitlements, 'flags'>): boolean {
  return entitlements.flags[key] ?? FEATURES[key].flag
}

export function checkAccess(key: FeatureKey, entitlements: Entitlements): AccessResult {
  if (!flagEnabled(key, entitlements)) return { allowed: false, reason: 'flag-off', source: null }
  const override = entitlements.overrides[key]
  if (override === 'grant') return { allowed: true, reason: null, source: 'grant' }
  if (override === 'revoke') return { allowed: false, reason: 'revoked', source: null }
  return FEATURES[key].plans.includes(entitlements.plan)
    ? { allowed: true, reason: null, source: 'plan' }
    : { allowed: false, reason: 'not-in-plan', source: null }
}

export function limitFor(key: LimitKey, plan: PlanKey): number | null {
  return PLAN_LIMITS[plan][key]
}

/** The cheapest plan that includes a feature (for "Available on Pro" prompts). */
export function lowestPlanWith(key: FeatureKey): PlanKey | null {
  const order: PlanKey[] = ['free', 'pro', 'team']
  return order.find((plan) => FEATURES[key].plans.includes(plan)) ?? null
}
