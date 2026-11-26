/**
 * Ops NFC card inventory: stock, claimed cards, batch adds, status changes and owner changes.
 *
 * Endpoints (docs/ops-api-requirements.md#cards):
 *   GET    /connect/ops/cards                      list (q, status, batch, teamId, finish, sort)
 *   GET    /connect/ops/cards/summary              counts per status + filter options
 *   GET    /connect/ops/cards/export.csv           same filters, CSV download
 *   POST   /connect/ops/cards/batches?dryRun=true  check a batch (range or serial list)
 *   POST   /connect/ops/cards/batches              add a batch of unclaimed cards
 *   GET    /connect/ops/cards/{id}                 detail with history and permissions
 *   POST   /connect/ops/cards/{id}/status          { action: lose | deactivate | reactivate }
 *   POST   /connect/ops/cards/{id}/release         { reason } remove the owner (back to stock)
 *   POST   /connect/ops/cards/{id}/reassign        { accountId, reason } move to another account
 *   DELETE /connect/ops/cards/{id}                 admin, never-claimed cards only
 *   GET    /connect/ops/accounts?q=&limit=8        reassign picker (Accounts endpoint)
 *
 * The API enforces every rule and returns `permissions` per card; the pure helpers below mirror
 * them for the batch dialog and tests. Statuses follow the backend (apps/connect_cards): a card
 * with no owner is reported as `unclaimed` unless it is lost or deactivated.
 */
import { normaliseSerial } from '../../../services/cards'
import { del, download, get, post } from '../../../services/http'
import type {
  CardAccountOption,
  CardBatchInput,
  CardBatchPreview,
  CardBatchResult,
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

export const SERIAL_PREFIX = 'KD-NFC-'
export const MAX_BATCH = 500
export const MAX_SERIAL_NUMBER = 999_999
export const CARD_FINISHES: CardFinish[] = ['Black', 'Silver', 'Gold', 'Signature']
const SERIAL_RULE = /^KD-NFC-\d{6}$/
/** Byte order mark: Excel reads UTF-8 CSVs correctly with it. */
const BOM = String.fromCharCode(0xfeff)
const BOM_START = new RegExp(`^${BOM}`)

// --- Pure helpers (also used by the batch dialog) ----------------------------------------------

/** 4812 -> "KD-NFC-004812". */
export function formatSerial(n: number): string {
  return `${SERIAL_PREFIX}${String(Math.trunc(n)).padStart(6, '0')}`
}

/** `count` consecutive serials starting at `start`. */
export function rangeSerials(start: number, count: number): string[] {
  return Array.from({ length: Math.max(0, count) }, (_, i) => formatSerial(start + i))
}

/**
 * Serials pasted or read from a CSV: one per line (first column when a line has commas or
 * semicolons), a header line like "serial" is ignored, blank lines skipped. Values are tidied
 * with the customer app's `normaliseSerial` ("kd nfc 4812" stays invalid, "kdnfc004812" is fine).
 */
export function parseSerialList(text: string): { line: number; value: string }[] {
  const rows: { line: number; value: string }[] = []
  text
    .replace(BOM_START, '')
    .split(/\r?\n/)
    .forEach((raw, index) => {
      const cell = (raw.split(/[,;\t]/)[0] ?? '').replace(/^"|"$/g, '').trim()
      if (!cell) return
      if (index === 0 && /^serials?$/i.test(cell)) return
      rows.push({ line: index + 1, value: normaliseSerial(cell) })
    })
  return rows
}

export function isSerial(value: string): boolean {
  return SERIAL_RULE.test(value)
}

/**
 * What a role may do with a card. The API computes the same flags per request (`permissions`
 * on every card payload); this mirror is for display-only code and tests.
 * - status changes: active/unassigned/unclaimed -> lose, deactivate; lost/deactivated ->
 *   reactivate. Production only for cards without an owner (physical stock).
 * - release / reassign: ops and admin; release needs an owner.
 * - delete: admin, cards that were never claimed (no owner, never released, no taps).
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

/** GET /connect/ops/cards/{id} -> OpsCardDetail (history, url, permissions). 404 card_not_found. */
export function getOpsCard(id: string): Promise<OpsCardDetail> {
  return get<OpsCardDetail>(`/connect/ops/cards/${encodeURIComponent(id)}`)
}

// --- Batch add -----------------------------------------------------------------------------------

/** The body the API expects for either mode. */
function batchBody(input: CardBatchInput): Record<string, unknown> {
  const common = {
    batch: input.batch?.trim() ?? '',
    finish: input.finish ?? undefined,
    notes: input.notes?.trim() || undefined,
    skipDuplicates: input.skipDuplicates ?? undefined,
  }
  return input.mode === 'range'
    ? { mode: 'range', start: input.start, count: input.count, ...common }
    : { mode: 'list', serials: input.serials, ...common }
}

/**
 * POST /connect/ops/cards/batches?dryRun=true -> CardBatchPreview (nothing saved). 422 only for
 * range/size problems; bad lines come back in `invalid`. Used live while typing.
 */
export function previewCardBatch(input: CardBatchInput): Promise<CardBatchPreview> {
  return post<CardBatchPreview>('/connect/ops/cards/batches', batchBody(input), {
    params: { dryRun: true },
  })
}

/**
 * POST /connect/ops/cards/batches -> 201 CardBatchResult. 422 `invalid` (fields batch, start,
 * count, serials, finish) or `duplicate_serials` (unless `skipDuplicates`). Audit card.batch_add.
 */
export function addCardBatch(input: CardBatchInput): Promise<CardBatchResult> {
  return post<CardBatchResult>('/connect/ops/cards/batches', batchBody(input))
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
