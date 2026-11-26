import { useQuery } from '@tanstack/vue-query'
import { getOverview, getRecentActivity } from '../services/overview'
import { opsKeys } from './keys'

/** Headline numbers for the ops home page (GET /connect/ops/overview). */
export function useOpsOverview() {
  return useQuery({ queryKey: opsKeys.overview(), queryFn: () => getOverview() })
}

/** The latest audit entries (GET /connect/ops/audit?limit=n). */
export function useRecentActivity(limit = 8) {
  return useQuery({
    queryKey: opsKeys.recentActivity(limit),
    queryFn: () => getRecentActivity(limit),
  })
}
