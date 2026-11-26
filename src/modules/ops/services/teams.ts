/**
 * Ops teams: list, detail (members, cards, subscription) and the admin actions (seats,
 * ownership, suspend / reactivate). Ops staff read only; the API enforces it and returns
 * `permissions` on every team.
 *
 * Endpoints (docs/ops-api-requirements.md#teams):
 *   GET  /connect/ops/teams                         list (q, billing, seats, status, sort)
 *   GET  /connect/ops/teams/{id}                    detail with members, cards, permissions
 *   POST /connect/ops/teams/{id}/seats              { seats, reason }            admin
 *   POST /connect/ops/teams/{id}/transfer-owner     { accountId, reason? }       admin
 *   POST /connect/ops/teams/{id}/suspend            { reason }                   admin
 *   POST /connect/ops/teams/{id}/reactivate         { reason? }                  admin
 */
import { get, post } from '../../../services/http'
import type { OpsTeam, OpsTeamRow, Paged, TeamQuery } from '../types'

export const MAX_TEAM_SEATS = 500

function teamPath(id: string, action = ''): string {
  return `/connect/ops/teams/${encodeURIComponent(id)}${action ? `/${action}` : ''}`
}

function optional(text: string | undefined): string | undefined {
  return text?.trim() || undefined
}

/**
 * GET /connect/ops/teams?limit&cursor&q&billing&seats&status&sort -> Paged<OpsTeamRow>.
 * `q` matches team name and owner email/name. billing: active|trialing|past_due|canceled|none.
 */
export function findTeams(query: TeamQuery): Promise<Paged<OpsTeamRow>> {
  const params = Object.fromEntries(
    Object.entries({
      limit: query.limit,
      cursor: query.cursor,
      q: query.q?.trim(),
      billing: query.billing,
      seats: query.seats,
      status: query.status,
      sort: query.sort,
    }).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  )
  return get<Paged<OpsTeamRow>>('/connect/ops/teams', params)
}

/** GET /connect/ops/teams/{id} -> OpsTeam. 404 team_not_found. */
export function getOpsTeam(id: string): Promise<OpsTeam> {
  return get<OpsTeam>(teamPath(id))
}

/**
 * POST /connect/ops/teams/{id}/seats { seats, reason } -> OpsTeam. Admin. 422 seats (below the
 * seats in use, under 1, over 500, unchanged) or reason; 409 no_subscription; 503 when a
 * Stripe-billed team's seats can't reach Stripe.
 */
export function changeTeamSeats(id: string, seats: number, reason: string): Promise<OpsTeam> {
  return post<OpsTeam>(teamPath(id, 'seats'), { seats, reason: reason.trim() })
}

/**
 * POST /connect/ops/teams/{id}/transfer-owner { accountId, reason? } -> OpsTeam. Admin. The old
 * owner becomes an admin; the team subscription moves to the new owner. 422 accountId; 409
 * active_subscription when the new owner pays for their own plan.
 */
export function transferTeamOwner(
  id: string,
  accountId: string,
  reason?: string,
): Promise<OpsTeam> {
  return post<OpsTeam>(teamPath(id, 'transfer-owner'), { accountId, reason: optional(reason) })
}

/** POST /connect/ops/teams/{id}/suspend { reason } -> OpsTeam. Admin. 409 already_suspended. */
export function suspendTeam(id: string, reason: string): Promise<OpsTeam> {
  return post<OpsTeam>(teamPath(id, 'suspend'), { reason: reason.trim() })
}

/** POST /connect/ops/teams/{id}/reactivate { reason? } -> OpsTeam. Admin. 409 not_suspended. */
export function reactivateTeam(id: string, reason?: string): Promise<OpsTeam> {
  return post<OpsTeam>(teamPath(id, 'reactivate'), { reason: optional(reason) })
}
