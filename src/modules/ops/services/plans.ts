/**
 * Plans & features (admin only): the plan catalogue (features and limits from code; prices, the
 * yearly discount and Free's visibility editable), global feature switches (FeatureFlag rows over
 * the catalogue / env default) and the per-account entitlement overrides overview.
 *
 * Endpoints (docs/ops-api-requirements.md#plans--features):
 *   GET    /connect/ops/plans
 *   PATCH  /connect/ops/plans/{key}
 *   PUT    /connect/ops/plans/discount
 *   GET    /connect/ops/features
 *   PUT    /connect/ops/features/{key}/flag
 *   DELETE /connect/ops/features/{key}/flag
 *   GET    /connect/ops/overrides
 *   DELETE /connect/ops/accounts/{id}/entitlements/{feature}  (Accounts section; reused)
 */
import { del, get, patch, put } from '../../../services/http'
import type {
  OpsEntitlementOverride,
  OpsFeatureFlag,
  OpsPlan,
  OpsPlanCatalogue,
  OverrideQuery,
  Paged,
  PlanUpdateInput,
} from '../types'
import { removeFeatureOverride } from './accounts'

/** Highest monthly list price an admin can set (minor units): €999.99. */
export const MAX_PLAN_PRICE = 99_999
/** Highest yearly discount, in percent. */
export const MAX_YEARLY_DISCOUNT = 50

/**
 * Yearly prices for a monthly list price (minor units): the per-month equivalent (monthly less
 * the discount, rounded half up to the cent, as the API does) and the amount billed per year.
 */
export function yearlyPrices(monthly: number, discountPercent: number) {
  const perMonth = Math.round((monthly * (100 - discountPercent)) / 100)
  return { perMonth, perYear: perMonth * 12 }
}

/** GET /connect/ops/plans -> OpsPlanCatalogue (free, pro, team + the shared yearly discount). */
export function getPlans(): Promise<OpsPlanCatalogue> {
  return get<OpsPlanCatalogue>('/connect/ops/plans')
}

/**
 * PATCH /connect/ops/plans/{key}  body { monthlyPrice?, visible?, note? } -> OpsPlan.
 * A price change creates new Stripe prices for new checkouts (existing subscribers keep theirs);
 * the response says whether Stripe was updated (`stripeSynced`, `stripeMessage`).
 * 422 on `monthlyPrice` (Free, not EUR, outside 1–99,999) or `visible` (Pro/Team). 404 unknown plan.
 */
export function updatePlan(key: string, input: PlanUpdateInput, note = ''): Promise<OpsPlan> {
  return patch<OpsPlan>(`/connect/ops/plans/${encodeURIComponent(key)}`, { ...input, note })
}

/**
 * PUT /connect/ops/plans/discount  body { yearlyDiscountPercent, note? } -> OpsPlanCatalogue.
 * Whole number 0–50 (422 `yearlyDiscountPercent`). New yearly Stripe prices for every paid plan.
 */
export function setYearlyDiscount(percent: number, note = ''): Promise<OpsPlanCatalogue> {
  return put<OpsPlanCatalogue>('/connect/ops/plans/discount', {
    yearlyDiscountPercent: percent,
    note,
  })
}

// --- Global feature switches -----------------------------------------------------------------

const flagUrl = (key: string) => `/connect/ops/features/${encodeURIComponent(key)}/flag`

/** GET /connect/ops/features -> OpsFeatureFlag[] (catalogue order). */
export function getFeatureFlags(): Promise<OpsFeatureFlag[]> {
  return get<OpsFeatureFlag[]>('/connect/ops/features')
}

/**
 * PUT /connect/ops/features/{key}/flag  body { enabled, note? } -> OpsFeatureFlag. Reaches every
 * account on its next request. 404 unknown feature. Audit `feature.flag_update`.
 */
export function setFeatureFlag(key: string, enabled: boolean, note = ''): Promise<OpsFeatureFlag> {
  return put<OpsFeatureFlag>(flagUrl(key), { enabled, note })
}

/**
 * DELETE /connect/ops/features/{key}/flag  body { note? } -> OpsFeatureFlag (default restored).
 * No override: no-op. Audit `feature.flag_reset`.
 */
export function resetFeatureFlag(key: string, note = ''): Promise<OpsFeatureFlag> {
  return del<OpsFeatureFlag>(flagUrl(key), { data: { note } })
}

// --- Per-account overrides -----------------------------------------------------------------

/**
 * GET /connect/ops/overrides?limit&cursor&q&sort&feature&mode -> Paged<OpsEntitlementOverride>
 * with `total`. Live overrides only. `sort`: newest (default) | expiring.
 */
export function findOverrides(query: OverrideQuery = {}): Promise<Paged<OpsEntitlementOverride>> {
  const params = Object.fromEntries(
    Object.entries(query).filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    ),
  )
  return get<Paged<OpsEntitlementOverride>>('/connect/ops/overrides', params)
}

/**
 * Removes one override from the overview through the account endpoint
 * (DELETE /connect/ops/accounts/{id}/entitlements/{feature}), so the audit entry is the same as on
 * the account page (`account.feature_override_remove`).
 */
export async function removeOverride(override: OpsEntitlementOverride): Promise<void> {
  await removeFeatureOverride(override.account.id, override.feature)
}
