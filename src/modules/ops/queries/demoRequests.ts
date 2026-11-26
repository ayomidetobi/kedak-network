import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  approveDemoRequest,
  declineDemoRequest,
  getDemoRequest,
  resendDemoLink,
  revokeDemoRequest,
} from '../services/demoRequests'
import type { DemoRequestFilters, OpsDemoRequest } from '../types'
import { opsKeys } from './keys'

export const demoRequestKeys = {
  all: () => [...opsKeys.all(), 'demo-requests'] as const,
  list: (filters: DemoRequestFilters & { limit: number }) =>
    [...demoRequestKeys.all(), 'list', filters] as const,
  detail: (id: string) => [...demoRequestKeys.all(), 'detail', id] as const,
}

/** One demo request with its access and permissions. */
export function useDemoRequest(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => demoRequestKeys.detail(toValue(id))),
    queryFn: () => getDemoRequest(toValue(id)),
    retry: false,
  })
}

/** Decisions change the list (status tabs), the overview count and the audit log. */
function useAfterWrite() {
  const client = useQueryClient()
  return (row: OpsDemoRequest) => {
    client.setQueryData(demoRequestKeys.detail(row.id), row)
    void client.invalidateQueries({ queryKey: [...demoRequestKeys.all(), 'list'] })
    void client.invalidateQueries({ queryKey: opsKeys.overview() })
    void client.invalidateQueries({ queryKey: opsKeys.audit() })
  }
}

export function useApproveDemoRequest() {
  const after = useAfterWrite()
  return useMutation({ mutationFn: (id: string) => approveDemoRequest(id), onSuccess: after })
}

export function useDeclineDemoRequest() {
  const after = useAfterWrite()
  return useMutation({
    mutationFn: (input: { id: string; note?: string; sendNote?: boolean }) =>
      declineDemoRequest(input.id, input),
    onSuccess: after,
  })
}

export function useRevokeDemoRequest() {
  const after = useAfterWrite()
  return useMutation({
    mutationFn: (input: { id: string; reason?: string }) =>
      revokeDemoRequest(input.id, input.reason),
    onSuccess: after,
  })
}

export function useResendDemoLink() {
  const after = useAfterWrite()
  return useMutation({ mutationFn: (id: string) => resendDemoLink(id), onSuccess: after })
}
