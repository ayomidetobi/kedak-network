/**
 * Ops accounts: the account list, one account's page and the staff actions on it.
 *
 * Endpoints (see docs/ops-api-requirements.md#accounts). Account ids are `usr_…`.
 *   GET    /connect/ops/accounts
 *   GET    /connect/ops/accounts/summary                      (cached 60 s server-side)
 *   GET    /connect/ops/accounts/{id}
 *   GET    /connect/ops/accounts/{id}/audit
 *   POST   /connect/ops/accounts/{id}/suspend
 *   POST   /connect/ops/accounts/{id}/reactivate
 *   POST   /connect/ops/accounts/{id}/password-reset
 *   DELETE /connect/ops/accounts/{id}                          (admin: delete Connect data)
 *   POST   /connect/ops/accounts/{id}/profiles/{profileId}/moderation
 *   PUT    /connect/ops/accounts/{id}/comp                     (admin)
 *   POST   /connect/ops/accounts/{id}/comp/end                 (admin)
 *   PUT    /connect/ops/accounts/{id}/entitlements/{feature}   (admin)
 *   DELETE /connect/ops/accounts/{id}/entitlements/{feature}   (admin)
 *
 * Every write returns the fresh OpsAccountRecord (except delete and password reset).
 */
import { del, get, post, put } from '../../../services/http'
import type {
  AccountListQuery,
  AuditEntry,
  CompPlanInput,
  FeatureOverrideInput,
  OpsAccountRecord,
  OpsAccountStats,
  OpsAccountSummary,
  Paged,
  PasswordResetResult,
  ProfileModerationAction,
} from '../types'

/** Staff password resets: one per account every 10 minutes (enforced by the API). */
export const PASSWORD_RESET_COOLDOWN_MS = 10 * 60_000

function accountUrl(id: string, suffix = ''): string {
  return `/connect/ops/accounts/${encodeURIComponent(id)}${suffix}`
}

/**
 * GET /connect/ops/accounts?limit&cursor&q&sort&plan&status&hasCards&signedUp
 * -> 200 Paged<OpsAccountSummary> (with total). Permission: ops, admin.
 * q: name, email or any profile slug. sort: newest (default) | oldest | name | last_active.
 */
export function listAccounts(query: AccountListQuery = {}): Promise<Paged<OpsAccountSummary>> {
  return get<Paged<OpsAccountSummary>>('/connect/ops/accounts', { ...query })
}

/** GET /connect/ops/accounts/summary -> 200 OpsAccountStats (plan counts include suspended). */
export function getAccountStats(): Promise<OpsAccountStats> {
  return get<OpsAccountStats>('/connect/ops/accounts/summary')
}

/** GET /connect/ops/accounts/{id} -> 200 OpsAccountRecord | 404. Permission: ops, admin. */
export function getAccount(id: string): Promise<OpsAccountRecord> {
  return get<OpsAccountRecord>(accountUrl(id))
}

/**
 * GET /connect/ops/accounts/{id}/audit?limit=8 -> 200 Paged<AuditEntry> (newest first): entries
 * about the account plus those about its subscription (comps, cancellations).
 */
export function getAccountAudit(id: string, limit = 8): Promise<Paged<AuditEntry>> {
  return get<Paged<AuditEntry>>(accountUrl(id, '/audit'), { limit })
}

/**
 * POST /connect/ops/accounts/{id}/suspend {reason} -> 200 OpsAccountRecord. Permission: ops,
 * admin. Blocks Kedak Connect (workspace and public pages); the Kedak shop account is not
 * affected. 422 reason missing; 409 already suspended. Audit: account.suspend.
 */
export function suspendAccount(id: string, reason: string): Promise<OpsAccountRecord> {
  return post<OpsAccountRecord>(accountUrl(id, '/suspend'), { reason })
}

/** POST /connect/ops/accounts/{id}/reactivate {reason} -> 200 OpsAccountRecord. 409 not suspended. */
export function reactivateAccount(id: string, reason: string): Promise<OpsAccountRecord> {
  return post<OpsAccountRecord>(accountUrl(id, '/reactivate'), { reason })
}

/**
 * POST /connect/ops/accounts/{id}/password-reset -> 200 PasswordResetResult. Sends ONE email:
 * 429 `throttled` within 10 minutes of the last one (detail says when); 409 for suspended
 * accounts and Google-only sign-in. Audit: account.password_reset.
 */
export function sendPasswordReset(id: string): Promise<PasswordResetResult> {
  return post<PasswordResetResult>(accountUrl(id, '/password-reset'))
}

/**
 * DELETE /connect/ops/accounts/{id} -> 204. Permission: admin. Deletes the account's Kedak
 * Connect data (profiles, contacts, leads, integrations, team seats, comps; cards are released);
 * the Kedak account and its shop orders stay. 409 `owns_team` / `active_subscription`.
 */
export async function deleteAccount(id: string): Promise<void> {
  await del(accountUrl(id))
}

/**
 * POST /connect/ops/accounts/{id}/profiles/{profileId}/moderation {action, reason}
 * -> 200 OpsAccountRecord. reason required for unpublish / hide_from_discovery (422); 409 when
 * the action doesn't apply. The owner can't undo a hold (409 `staff_hold` on their side).
 */
export function moderateProfile(
  accountId: string,
  profileId: string,
  action: ProfileModerationAction,
  reason: string,
): Promise<OpsAccountRecord> {
  return post<OpsAccountRecord>(
    accountUrl(accountId, `/profiles/${encodeURIComponent(profileId)}/moderation`),
    { action, reason },
  )
}

/**
 * PUT /connect/ops/accounts/{id}/comp {plan, endsAt, reason} -> 200 OpsAccountRecord. Admin.
 * A manual subscription at no charge (replaces an existing comp). 422 plan / endsAt / reason;
 * 409 Stripe-billed account or team member. Audit: subscription.comp.
 */
export function compPlan(id: string, input: CompPlanInput): Promise<OpsAccountRecord> {
  return put<OpsAccountRecord>(accountUrl(id, '/comp'), input)
}

/** POST /connect/ops/accounts/{id}/comp/end {reason?} -> 200 OpsAccountRecord. Admin. 409 no comp. */
export function endComp(id: string, reason = ''): Promise<OpsAccountRecord> {
  return post<OpsAccountRecord>(accountUrl(id, '/comp/end'), { reason })
}

/**
 * PUT /connect/ops/accounts/{id}/entitlements/{feature} {mode, note, expiresAt}
 * -> 200 OpsAccountRecord. Admin. 422 unknown feature, mode, note (max 300), expiresAt (future).
 */
export function setFeatureOverride(
  id: string,
  input: FeatureOverrideInput,
): Promise<OpsAccountRecord> {
  const { feature, ...body } = input
  return put<OpsAccountRecord>(accountUrl(id, `/entitlements/${encodeURIComponent(feature)}`), body)
}

/** DELETE /connect/ops/accounts/{id}/entitlements/{feature} -> 200 OpsAccountRecord. Admin. 404 none. */
export function removeFeatureOverride(id: string, feature: string): Promise<OpsAccountRecord> {
  return del<OpsAccountRecord>(accountUrl(id, `/entitlements/${encodeURIComponent(feature)}`))
}
