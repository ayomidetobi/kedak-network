import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { getAudience } from '../services/audience'
import type { AudienceRange } from '../types'
import { opsKeys } from './keys'

export const audienceKeys = {
  all: () => [...opsKeys.all(), 'audience'] as const,
  range: (range: AudienceRange) => [...audienceKeys.all(), range] as const,
}

/** Audience & acquisition for a range (GET /connect/ops/audience; cached 5 min by the API). */
export function useOpsAudience(range: MaybeRefOrGetter<AudienceRange>) {
  return useQuery({
    queryKey: computed(() => audienceKeys.range(toValue(range))),
    queryFn: () => getAudience(toValue(range)),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  })
}
