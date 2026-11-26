import { useMutation, useQuery } from '@tanstack/vue-query'
import { exportAuditCsv, getAuditActors } from '../services/audit'
import type { AuditFilters, AuditQuery } from '../types'
import { downloadFile } from '../../../utils/clipboard'
import { opsKeys } from './keys'

/** Under opsKeys.audit(), so every staff write (which invalidates it) refreshes the log. */
export const auditKeys = {
  all: () => opsKeys.audit(),
  list: (filters: AuditQuery) => [...auditKeys.all(), 'list', filters] as const,
  actors: () => [...auditKeys.all(), 'actors'] as const,
}

/** Staff who appear in the log, for the actor filter (GET /connect/ops/audit/actors). */
export function useAuditActors() {
  return useQuery({ queryKey: auditKeys.actors(), queryFn: () => getAuditActors() })
}

/** Downloads the current filter as CSV (GET /connect/ops/audit/export.csv). */
export function useExportAudit() {
  return useMutation({
    mutationFn: (filters: AuditFilters & { q?: string }) => exportAuditCsv(filters),
    onSuccess: ({ filename, content }) => downloadFile(filename, content, 'text/csv'),
  })
}
