/**
 * Ops NFC card inventory: stock, claimed cards, generated batches, status and owner changes.
 *
 * Endpoints (docs/ops-api-requirements.md#cards):
 *   GET    /connect/ops/cards                      list (q, status, batch, teamId, finish, sort)
 *   GET    /connect/ops/cards/summary              counts per status + filter options
 *   GET    /connect/ops/cards/export.csv           same filters, CSV download
 *   POST   /connect/ops/cards/batches              generate N cards; the response is the only copy of
 *                                                  their tap URLs and activation codes (factory CSV)
 *   GET    /connect/ops/cards/{id}                 detail with history and permissions
 *   POST   /connect/ops/cards/{id}/status          { action: lose | deactivate | reactivate }
 *   POST   /connect/ops/cards/{id}/secrets         { reason? } new tap URL + activation code (unclaimed)
 *   POST   /connect/ops/cards/{id}/release         { reason } remove the owner (back to stock)
 *   POST   /connect/ops/cards/{id}/reassign        { accountId, reason } move to another account
 *   DELETE /connect/ops/cards/{id}                 admin, never-claimed cards only
 *   GET    /connect/ops/accounts?q=&limit=8        reassign picker (Accounts endpoint)
 *
 * The API enforces every rule and returns `permissions` per card; the pure helpers below mirror
 * them for display-only code and tests. Statuses follow the backend (apps/connect_cards): a card
 * with no owner is reported as `unclaimed` unless it is lost or deactivated. Tap tokens and
 * activation codes are stored as digests: after generation they can't be shown again.
 */
import { del, download, get, post } from '../../../services/http'
import type {
  CardAccountOption,
  CardBatchInput,
  CardBatchResult,
  CardSecrets,
  CardFilters,
  CardFinish,
  CardPermissions,
  CardQuery,
  CardStatusAction,
  OpsAccountSummary,
  OpsCard,
  OpsCardDetail,
  OpsCardRow,
  OpsCardSummary,
  Paged,
  StaffRole,
} from '../types'

export const MAX_BATCH = 500
export const CARD_FINISHES: CardFinish[] = ['Black', 'Silver', 'Gold', 'Signature']
/** Byte order mark: Excel reads UTF-8 CSVs correctly with it. */
const BOM = String.fromCharCode(0xfeff)

// --- Pure helpers ------------------------------------------------------------------------------

/**
 * What a role may do with a card. The API computes the same flags per request (`permissions`
 * on every card payload); this mirror is for display-only code and tests.
 * - status changes: active/unassigned/unclaimed -> lose, deactivate; lost/deactivated ->
 *   reactivate. Production only for cards without an owner (physical stock).
 * - release / reassign: ops and admin; release needs an owner.
 * - delete: admin, cards that were never claimed (no owner, never released, no taps).
 * - regenerateSecrets: any staff role, unclaimed stock only (no owner, not lost/deactivated).
 */
export function cardPermissions(
  card: Pick<OpsCard, 'status' | 'owner' | 'claimedAt' | 'releasedAt' | 'taps'>,
  role: StaffRole | 'system',
): CardPermissions {
  const staff = role !== 'system'
  const opsOrAdmin = role === 'ops' || role === 'admin'
  const canTouchStatus = staff && (opsOrAdmin || (role === 'production' && !card.owner))
  const switchedOff = card.status === 'lost' || card.status === 'deactivated'
  const neverClaimed = !card.owner && !card.claimedAt && !card.releasedAt && card.taps === 0
  return {
    markLost: canTouchStatus && !switchedOff,
    deactivate: canTouchStatus && !switchedOff,
    reactivate: canTouchStatus && switchedOff,
    release: opsOrAdmin && Boolean(card.owner),
    reassign: opsOrAdmin,
    delete: role === 'admin' && neverClaimed,
    viewOwner: opsOrAdmin,
    regenerateSecrets: staff && !card.owner && !switchedOff,
  }
}

/** Query params without empty values. */
function params(query: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(query).filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    ),
  )
}

function filterParams(filters: CardFilters): Record<string, unknown> {
  return params({
    q: filters.q?.trim(),
    status: filters.status,
    batch: filters.batch,
    teamId: filters.teamId,
    finish: filters.finish,
    sort: filters.sort,
  })
}

/** A Blob's text (FileReader where `Blob.text` is missing, e.g. older test DOMs). */
function blobText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') return blob.text()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob)
  })
}

// --- Reads ---------------------------------------------------------------------------------------

/**
 * GET /connect/ops/cards?limit&cursor&q&status&batch&teamId&finish&sort -> Paged<OpsCardRow>.
 * Permission: production, ops, admin. `q` matches serial, owner email/name and profile slug.
 */
export function findCards(query: CardQuery): Promise<Paged<OpsCardRow>> {
  return get<Paged<OpsCardRow>>(
    '/connect/ops/cards',
    params({ ...filterParams(query), limit: query.limit, cursor: query.cursor }),
  )
}

/** GET /connect/ops/cards/summary: counts per status and the filter options (cached ~5 min). */
export function getCardSummary(): Promise<OpsCardSummary> {
  return get<OpsCardSummary>('/connect/ops/cards/summary')
}

/**
 * GET /connect/ops/cards/export.csv?<filters> -> text/csv (UTF-8 with BOM). Every matching card,
 * no paging. Returns the text so the view saves it with `downloadFile`.
 */
export async function exportCardsCsv(
  filters: CardFilters,
): Promise<{ filename: string; csv: string }> {
  const blob = await download('/connect/ops/cards/export.csv', filterParams(filters))
  const text = await blobText(blob)
  const stamp = new Date().toISOString().slice(0, 10)
  return {
    filename: `kedak-cards-${stamp}.csv`,
    csv: text.startsWith(BOM) ? text : `${BOM}${text}`,
  }
}

/** GET /connect/ops/cards/{id} -> OpsCardDetail (history, permissions). 404 card_not_found. */
export function getOpsCard(id: string): Promise<OpsCardDetail> {
  return get<OpsCardDetail>(`/connect/ops/cards/${encodeURIComponent(id)}`)
}

// --- Generate cards ---------------------------------------------------------------------------

/**
 * POST /connect/ops/cards/batches { count, batch, finish?, notes? } -> 201 CardBatchResult with
 * the factory CSV (serial, finish, batch, tap_url, activation_code). Shown once: the server only
 * keeps digests. 422 `invalid` (fields count, batch, finish, notes). Audit card.batch_add.
 */
export function generateCards(input: CardBatchInput): Promise<CardBatchResult> {
  return post<CardBatchResult>('/connect/ops/cards/batches', {
    count: input.count,
    batch: input.batch.trim(),
    finish: input.finish ?? undefined,
    notes: input.notes?.trim() || undefined,
  })
}

/**
 * POST /connect/ops/cards/{id}/secrets { reason? } -> CardSecrets. New tap URL and activation
 * code for an unclaimed card (the old ones stop working; the chip must be encoded again).
 * 409 card_claimed otherwise. Audit card.secrets_regenerated.
 */
export function regenerateCardSecrets(id: string, reason?: string): Promise<CardSecrets> {
  return post<CardSecrets>(`/connect/ops/cards/${encodeURIComponent(id)}/secrets`, {
    reason: reason?.trim() || undefined,
  })
}

/** The factory CSV with a BOM (the API sends one; this keeps it when saved as a file). */
export function withBom(csv: string): string {
  return csv.startsWith(BOM) ? csv : `${BOM}${csv}`
}

// --- Status and owner changes --------------------------------------------------------------------

/**
 * POST /connect/ops/cards/{id}/status { action, reason? } -> OpsCardDetail. Production only for
 * cards without an owner (403 permission_denied); 409 invalid_transition.
 */
export function changeCardStatus(
  id: string,
  action: CardStatusAction,
  reason?: string,
): Promise<OpsCardDetail> {
  return post<OpsCardDetail>(`/connect/ops/cards/${encodeURIComponent(id)}/status`, {
    action,
    reason: reason?.trim() || undefined,
  })
}

/** POST /connect/ops/cards/{id}/release { reason } -> OpsCardDetail. 409 not_claimed; 422 reason. */
export function releaseCard(id: string, reason: string): Promise<OpsCardDetail> {
  return post<OpsCardDetail>(`/connect/ops/cards/${encodeURIComponent(id)}/release`, {
    reason: reason.trim(),
  })
}

/**
 * POST /connect/ops/cards/{id}/reassign { accountId, reason } -> OpsCardDetail. 422 accountId
 * (unknown, suspended, already the owner) or reason.
 */
export function reassignCard(
  id: string,
  accountId: string,
  reason: string,
): Promise<OpsCardDetail> {
  return post<OpsCardDetail>(`/connect/ops/cards/${encodeURIComponent(id)}/reassign`, {
    accountId,
    reason: reason.trim(),
  })
}

/** DELETE /connect/ops/cards/{id} -> 204. Admin; 409 card_claimed unless never claimed. */
export async function deleteCard(id: string): Promise<void> {
  await del(`/connect/ops/cards/${encodeURIComponent(id)}`)
}

/** GET /connect/ops/accounts?q=&limit=8 (Accounts endpoint) for the reassign picker. */
export async function searchCardAccounts(q: string): Promise<CardAccountOption[]> {
  const term = q.trim()
  if (!term) return []
  const page = await get<Paged<OpsAccountSummary>>('/connect/ops/accounts', { q: term, limit: 8 })
  return page.data.map((account) => ({
    id: account.id,
    name: account.name,
    email: account.email,
    status: account.status,
    plan: account.plan,
    teamId: account.teamId,
  }))
}
