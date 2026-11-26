/**
 * Subscription and entitlements.
 *
 * API (docs/networking-api-requirements.md#plans-and-entitlements): GET /connect/subscription,
 * GET /connect/entitlements (plan + overrides + flags, the source of truth for access),
 * POST /connect/subscription/checkout (hosted checkout URL), POST /connect/subscription/portal,
 * POST /connect/subscription/cancel. Plans change only through verified billing webhooks.
 *
 * Preview tools on /app/plans: only Kedak administrators (`canManageAccess`) see them, and they
 * call the support endpoints on the signed-in account: PUT/DELETE
 * /connect/admin/accounts/{accountId}/entitlements/{feature} (overrides) and PUT
 * /connect/admin/flags/{feature} (global flags: they change access for everyone). Switching the
 * plan itself has no API (billing owns it), so `previewSetPlan` refuses.
 */
import type { FeatureKey, PlanKey } from '../features/catalog'
import { FEATURES } from '../features/catalog'
import type { BillingInterval, PublicPlanCatalogue } from '../features/plans'
import type { Entitlements, OverrideMode } from '../features/access'
import { ServiceError } from './errors'
import { del, get, post, put } from './http'

export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled'

export interface Subscription {
  plan: PlanKey
  status: SubscriptionStatus
  /** Team plan: seats bought. */
  seats: number
  currentPeriodEnd: string | null
  cancelAtPeriodEnd: boolean
}

export interface AccessState {
  subscription: Subscription
  entitlements: Entitlements
  /** Kedak administrators: may use the support tools (overrides, global flags). */
  canManageAccess: boolean
}

/** `GET /connect/entitlements` (contract Entitlements + the `canManageAccess` addition). */
interface ApiEntitlements extends Entitlements {
  canManageAccess?: boolean
}

export async function getAccess(): Promise<AccessState> {
  const [subscription, entitlements] = await Promise.all([
    get<Subscription>('/connect/subscription'),
    get<ApiEntitlements>('/connect/entitlements'),
  ])
  return {
    subscription,
    entitlements: {
      plan: entitlements.plan,
      overrides: entitlements.overrides ?? {},
      flags: entitlements.flags ?? {},
    },
    canManageAccess: entitlements.canManageAccess === true,
  }
}

function plansUrl(query = ''): string {
  return `${window.location.origin}/app/plans${query}`
}

/**
 * Starts (or changes) a plan: the API returns a hosted checkout URL and the browser goes there.
 * Without billing keys on the server it rejects with PendingIntegrationError.
 */
export async function startCheckout(
  plan: PlanKey,
  interval: BillingInterval = 'month',
): Promise<{ checkoutUrl: string }> {
  const result = await post<{ checkoutUrl: string }>('/connect/subscription/checkout', {
    plan,
    interval,
    provider: 'stripe',
    successUrl: plansUrl('?checkout=success'),
    cancelUrl: plansUrl(),
  })
  window.location.assign(result.checkoutUrl)
  return result
}

/** Opens the provider's billing portal (payment method, invoices, plan changes). */
export async function openBillingPortal(): Promise<{ portalUrl: string }> {
  const result = await post<{ portalUrl: string }>('/connect/subscription/portal', {
    returnUrl: plansUrl(),
  })
  window.location.assign(result.portalUrl)
  return result
}

/** Cancels at the end of the paid period. */
export function cancelSubscription(): Promise<Subscription> {
  return post<Subscription>('/connect/subscription/cancel')
}

// --- Preview tools (Kedak administrators) ------------------------------------------------

const PREVIEW_REASON = 'Preview tools (Plans page)'

async function myAccountId(): Promise<string> {
  return (await get<{ id: string }>('/auth/me')).id
}

export async function previewSetPlan(_plan: PlanKey): Promise<AccessState> {
  throw new ServiceError(
    'Plans change through billing. Use the per-feature overrides to try a feature.',
    'preview_unavailable',
  )
}

export async function previewSetOverride(
  feature: FeatureKey,
  mode: OverrideMode | null,
): Promise<AccessState> {
  const url = `/connect/admin/accounts/${await myAccountId()}/entitlements/${feature}`
  if (mode) await put(url, { mode, reason: PREVIEW_REASON })
  else await del(url)
  return getAccess()
}

/** Global flag (everyone). `null` puts the catalogue default back. */
export async function previewSetFlag(
  feature: FeatureKey,
  enabled: boolean | null,
): Promise<AccessState> {
  await put(`/connect/admin/flags/${feature}`, { enabled: enabled ?? FEATURES[feature].flag })
  return getAccess()
}

/** Clears this account's overrides (global flags are left alone: they affect everyone). */
export async function previewResetAccess(): Promise<AccessState> {
  const current = await getAccess()
  const keys = Object.keys(current.entitlements.overrides) as FeatureKey[]
  if (!keys.length) return current
  const accountId = await myAccountId()
  await Promise.all(
    keys.map((feature) => del(`/connect/admin/accounts/${accountId}/entitlements/${feature}`)),
  )
  return getAccess()
}

// --- Public (no session) -------------------------------------------------------------------

/**
 * Public-facing results for a profile (whether to show the Kedak badge). The API puts
 * `showKedakBadge` on the public profile (`GET /connect/public/profiles/{slug}`), so pass the
 * profile's public key (its slug). Anything unknown shows the badge.
 */
export async function publicFeatures(slug: string): Promise<{ showKedakBadge: boolean }> {
  try {
    const profile = await get<{ showKedakBadge?: boolean }>(
      `/connect/public/profiles/${encodeURIComponent(slug)}`,
    )
    return { showKedakBadge: profile.showKedakBadge !== false }
  } catch {
    return { showKedakBadge: true }
  }
}

// --- Public plan catalogue -------------------------------------------------------------------

/**
 * `GET /connect/plans` (public, cached on the server and for 60 s in the browser): the plans
 * offered right now with their current prices and the yearly discount. Hidden plans (Kedak may
 * hide Free) are left out. Read it through `usePublicPlans` (src/queries/plans.ts).
 */
export function getPublicPlans(): Promise<PublicPlanCatalogue> {
  return get<PublicPlanCatalogue>('/connect/plans')
}
