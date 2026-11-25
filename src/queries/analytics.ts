import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import * as analyticsApi from '../services/analytics'
import type { AnalyticsQuery } from '../services/analytics'

export const analyticsKeys = {
  all: () => ['analytics'] as const,
  report: (query: AnalyticsQuery) => ['analytics', 'report', query] as const,
}

/** Networking analytics for a range and profile (all profiles when profileId is empty). */
export function useNetworkingAnalytics(query: MaybeRefOrGetter<AnalyticsQuery>) {
  return useQuery({
    queryKey: computed(() => analyticsKeys.report(toValue(query))),
    queryFn: () => analyticsApi.getNetworkingAnalytics(toValue(query)),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })
}
