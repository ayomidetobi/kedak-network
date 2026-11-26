/**
 * Ops demo requests: people who asked for the read-only Kedak Connect demo. Ops and admins
 * approve (one email with a one-time link), decline (a note is emailed only when asked), revoke a
 * live demo and resend the link once. Production staff get 403. The API enforces every rule and
 * returns `permissions` on every request.
 *
 * Endpoints (docs/ops-api-requirements.md#demo-requests):
 *   GET  /connect/ops/demo-requests                 list (q, status, sort) + counts, notifications
 *   GET  /connect/ops/demo-requests/{id}            detail
 *   POST /connect/ops/demo-requests/{id}/approve    {}                         -> detail
 *   POST /connect/ops/demo-requests/{id}/decline    { note?, sendNote? }       -> detail
 *   POST /connect/ops/demo-requests/{id}/revoke     { reason? }                -> detail
 *   POST /connect/ops/demo-requests/{id}/resend     {}                         -> detail
 */
import { get, post } from '../../../services/http'
import type { DemoRequestPage, DemoRequestQuery, OpsDemoRequest } from '../types'

export const DECLINE_NOTE_MAX = 500

function requestPath(id: string, action = ''): string {
  return `/connect/ops/demo-requests/${encodeURIComponent(id)}${action ? `/${action}` : ''}`
}

/** GET /connect/ops/demo-requests?limit&cursor&q&status&sort -> DemoRequestPage. */
export function findDemoRequests(query: DemoRequestQuery): Promise<DemoRequestPage> {
  const params = Object.fromEntries(
    Object.entries({
      limit: query.limit,
      cursor: query.cursor,
      q: query.q?.trim(),
      status: query.status,
      sort: query.sort,
    }).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  )
  return get<DemoRequestPage>('/connect/ops/demo-requests', params)
}

/** GET /connect/ops/demo-requests/{id}. 404 demo_request_not_found. */
export function getDemoRequest(id: string): Promise<OpsDemoRequest> {
  return get<OpsDemoRequest>(requestPath(id))
}

/** Approve: emails the one-time link. 409 not_pending | demo_workspace_missing. */
export function approveDemoRequest(id: string): Promise<OpsDemoRequest> {
  return post<OpsDemoRequest>(requestPath(id, 'approve'), {})
}

/** Decline; the note is emailed only when `sendNote`. 422 /note when sendNote without a note. */
export function declineDemoRequest(
  id: string,
  input: { note?: string; sendNote?: boolean },
): Promise<OpsDemoRequest> {
  return post<OpsDemoRequest>(requestPath(id, 'decline'), {
    note: input.note?.trim() || undefined,
    sendNote: Boolean(input.sendNote),
  })
}

/** Revoke a live demo (link unused or session running): it stops within a minute. 409 not_active. */
export function revokeDemoRequest(id: string, reason?: string): Promise<OpsDemoRequest> {
  return post<OpsDemoRequest>(requestPath(id, 'revoke'), { reason: reason?.trim() || undefined })
}

/** New link (the old one stops working). Once only, 10 min after the last send. 409 codes. */
export function resendDemoLink(id: string): Promise<OpsDemoRequest> {
  return post<OpsDemoRequest>(requestPath(id, 'resend'), {})
}
