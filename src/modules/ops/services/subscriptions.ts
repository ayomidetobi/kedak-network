/**
 * Ops subscriptions: every Connect subscription (Stripe and manual comps), read-only for ops.
 * Stripe subscriptions change only through Stripe (webhooks update ours); admins may cancel,
 * resume or end manual ones here.
 *
 * Endpoints (docs/ops-api-requirements.md#subscriptions):
 *   GET  /connect/ops/subscriptions
 *   GET  /connect/ops/subscriptions/stats          (cached ~60 s on the server)
 *   POST /connect/ops/subscriptions/{id}/cancel   (manual only, admin)
 *   POST /connect/ops/subscriptions/{id}/resume   (manual only, admin)
 *   POST /connect/ops/subscriptions/{id}/end      (manual only, admin)
 */
import { get, post } from '../../../services/http'
import type { OpsSubscription, OpsSubscriptionStats, Paged, SubscriptionQuery } from '../types'

/** Stripe dashboard page for a Stripe subscription id (`sub_…`). */
export function stripeSubscriptionUrl(providerRef: string): string {
  return `https://dashboard.stripe.com/subscriptions/${encodeURIComponent(providerRef)}`
}

/** Drops empty values so the URL only carries the filters in use. */
function params(query: SubscriptionQuery): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(query).filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    ),
  )
}

const url = (id: string, action: string) =>
  `/connect/ops/subscriptions/${encodeURIComponent(id)}/${action}`

/**
 * GET /connect/ops/subscriptions?limit&cursor&q&sort&plan&status&provider&interval
 * -> Paged<OpsSubscription> with `total`. Permission: ops, admin. `sort`: renewal (default) |
 * newest | amount.
 */
export function findSubscriptions(query: SubscriptionQuery = {}): Promise<Paged<OpsSubscription>> {
  return get<Paged<OpsSubscription>>('/connect/ops/subscriptions', params(query))
}

/** GET /connect/ops/subscriptions/stats: whole table, list filters don't apply. */
export function getSubscriptionStats(): Promise<OpsSubscriptionStats> {
  return get<OpsSubscriptionStats>('/connect/ops/subscriptions/stats')
}

/**
 * POST /connect/ops/subscriptions/{id}/cancel  body { note? }. Admin, manual only (409
 * `managed_by_provider`, `already_canceled`, `already_canceling`, `no_period_end`).
 */
export function cancelAtPeriodEnd(id: string, note = ''): Promise<OpsSubscription> {
  return post<OpsSubscription>(url(id, 'cancel'), { note })
}

/** POST /connect/ops/subscriptions/{id}/resume  body { note? }. 409 `not_canceling`. */
export function resumeSubscription(id: string, note = ''): Promise<OpsSubscription> {
  return post<OpsSubscription>(url(id, 'resume'), { note })
}

/**
 * POST /connect/ops/subscriptions/{id}/end  body { note } (required, 422 /note). Ends a manual
 * comp now: the account drops to Free. Audit `subscription.comp_end`.
 */
export function endSubscription(id: string, note: string): Promise<OpsSubscription> {
  return post<OpsSubscription>(url(id, 'end'), { note: note.trim() })
}
