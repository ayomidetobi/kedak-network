import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import * as api from '../services/printCard'
import type { PrintCardDesign } from '../modules/sharing/utils/printCard/design'

/** Business card designer hooks (['print-card', ...]). */
export const printCardKeys = {
  all: () => ['print-card'] as const,
  design: (profileId: string) => ['print-card', 'design', profileId] as const,
}

export function usePrintCard(profileId: MaybeRefOrGetter<string | null | undefined>) {
  return useQuery({
    queryKey: computed(() => printCardKeys.design(toValue(profileId) ?? '')),
    queryFn: () => api.getPrintCard(toValue(profileId) ?? ''),
    enabled: computed(() => Boolean(toValue(profileId))),
    // The designer owns the working copy; refetching mid-edit would only fight it.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })
}

export function useSavePrintCard() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { profileId: string; design: PrintCardDesign }) =>
      api.savePrintCard(input.profileId, input.design),
    onSuccess: (saved, input) => {
      client.setQueryData<api.PrintCardRecord>(printCardKeys.design(input.profileId), (old) =>
        old ? { ...old, design: saved.design, updatedAt: saved.updatedAt } : old,
      )
    },
  })
}

export function useRecordPrintCardDownload() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      profileId: string
      format: api.PrintCardFormat
      size: PrintCardDesign['size']
    }) => api.recordPrintCardDownload(input.profileId, input.format, input.size),
    onSuccess: (quota) => {
      // The quota is per account: update every cached profile record.
      client.setQueriesData<api.PrintCardRecord>({ queryKey: printCardKeys.all() }, (old) =>
        old ? { ...old, quota } : old,
      )
    },
  })
}
