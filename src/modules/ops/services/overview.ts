/**
 * Ops overview: headline numbers for the staff home page.
 *
 * Endpoints (see docs/ops-api-requirements.md#overview):
 *   GET /connect/ops/overview            (cached 60 s server-side)
 *   GET /connect/ops/audit?limit=8       (recent activity; shared with the Audit log page)
 */
import { get } from '../../../services/http'
import type { AuditEntry, OpsOverview, Paged } from '../types'

/**
 * GET /connect/ops/overview -> 200 OpsOverview. Permission: ops, admin.
 * MRR: active + past_due subscriptions (no trials), yearly amounts divided by 12, EUR minor
 * units. Sign-ups: 12 weekly buckets (Monday, UTC), oldest first.
 */
export function getOverview(): Promise<OpsOverview> {
  return get<OpsOverview>('/connect/ops/overview')
}

/** GET /connect/ops/audit?limit=8 -> 200 Paged<AuditEntry> (newest first). Permission: ops, admin. */
export function getRecentActivity(limit = 8): Promise<Paged<AuditEntry>> {
  return get<Paged<AuditEntry>>('/connect/ops/audit', { limit })
}
