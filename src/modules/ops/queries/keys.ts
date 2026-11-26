/**
 * Every ops query key lives under ['ops', ...] so signing out (queryClient.clear) and writes that
 * touch several areas (invalidate opsKeys.all()) reach all of them. Each area defines its own key
 * factory in its queries file, built on `opsKeys.all()`:
 *
 *   export const accountKeys = {
 *     all: () => [...opsKeys.all(), 'accounts'] as const,
 *     list: (filters: AccountFilters) => [...accountKeys.all(), 'list', filters] as const,
 *     detail: (id: string) => [...accountKeys.all(), 'detail', id] as const,
 *   }
 *
 * Mutations `setQueryData` the detail, invalidate their area's list root, and invalidate
 * `opsKeys.overview()` and `opsKeys.audit()` (every write adds an audit entry).
 */
export const opsKeys = {
  all: () => ['ops'] as const,
  overview: () => ['ops', 'overview'] as const,
  /** Root of every audit query (recent activity and the Audit log list). */
  audit: () => ['ops', 'audit'] as const,
  recentActivity: (limit: number) => ['ops', 'audit', 'recent', limit] as const,
}
