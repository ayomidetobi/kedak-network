/**
 * Audit log: every staff write, newest first, with filters and a CSV export.
 *
 * Endpoints (see docs/ops-api-requirements.md#audit-log):
 *   GET /connect/ops/audit
 *   GET /connect/ops/audit/actors       (cached 5 min server-side)
 *   GET /connect/ops/audit/export.csv
 */
import { download, get } from '../../../services/http'
import type { AuditActor, AuditEntry, AuditFilters, AuditQuery, Paged } from '../types'

/** Rows the CSV export allows in one file (422 `export_too_large` beyond). */
export const AUDIT_EXPORT_LIMIT = 10_000

/**
 * GET /connect/ops/audit?limit&cursor&q&actor&action&targetType&target&from&to
 * -> 200 Paged<AuditEntry> (with total), newest first. Permission: ops, admin.
 * `q`: notes and target labels (contains). `action`: exact (`account.suspend`) or area prefix
 * (`account.*`). `from` inclusive, `to` exclusive (ISO date-times). 422 /from when from >= to.
 */
export function findAuditEntries(query: AuditQuery = {}): Promise<Paged<AuditEntry>> {
  return get<Paged<AuditEntry>>('/connect/ops/audit', { ...query })
}

/**
 * GET /connect/ops/audit/actors -> 200 AuditActor[] (everyone in the log, by name; `system`
 * included when present). Permission: ops, admin. Feeds the actor filter.
 */
export function getAuditActors(): Promise<AuditActor[]> {
  return get<AuditActor[]>('/connect/ops/audit/actors')
}

/** Same name the API's Content-Disposition uses: `kedak-connect-audit-YYYY-MM-DD.csv`. */
function exportFilename(): string {
  return `kedak-connect-audit-${new Date().toISOString().slice(0, 10)}.csv`
}

/**
 * GET /connect/ops/audit/export.csv?q&actor&action&targetType&target&from&to -> 200 text/csv.
 * Permission: ops, admin. Same filters as the list, newest first, up to 10,000 rows (422
 * `export_too_large` beyond: narrow the filters).
 */
export async function exportAuditCsv(
  filters: AuditFilters & { q?: string } = {},
): Promise<{ filename: string; content: string }> {
  const blob = await download('/connect/ops/audit/export.csv', { ...filters })
  return { filename: exportFilename(), content: await blob.text() }
}
