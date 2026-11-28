import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  getLegalPage,
  getOpsLegalCompany,
  getOpsLegalPage,
  updateOpsLegalCompany,
  updateOpsLegalPage,
  type Company,
  type LegalPageInput,
  type LegalSlug,
} from '../services/legal'
import { opsKeys } from '../modules/ops/queries/keys'

/** Legal pages change rarely: keep them for an hour, in memory for a day. */
const LEGAL_STALE_TIME = 60 * 60 * 1000
const LEGAL_GC_TIME = 24 * 60 * 60 * 1000

export const legalKeys = {
  all: () => ['legal'] as const,
  page: (slug: LegalSlug) => ['legal', 'page', slug] as const,
  ops: () => [...opsKeys.all(), 'legal'] as const,
  opsCompany: () => [...opsKeys.all(), 'legal', 'company'] as const,
  opsPage: (slug: LegalSlug) => [...opsKeys.all(), 'legal', 'page', slug] as const,
}

/** A published legal page (public, long cache). */
export function useLegalPage(slug: MaybeRefOrGetter<LegalSlug | null>) {
  return useQuery({
    queryKey: computed(() => legalKeys.page(toValue(slug) ?? 'connect-terms')),
    queryFn: () => getLegalPage(toValue(slug)!),
    enabled: computed(() => Boolean(toValue(slug))),
    staleTime: LEGAL_STALE_TIME,
    gcTime: LEGAL_GC_TIME,
  })
}

export function useOpsLegalCompany() {
  return useQuery({ queryKey: legalKeys.opsCompany(), queryFn: getOpsLegalCompany })
}

export function useOpsLegalPage(slug: MaybeRefOrGetter<LegalSlug | null>) {
  return useQuery({
    queryKey: computed(() => legalKeys.opsPage(toValue(slug) ?? 'connect-terms')),
    queryFn: () => getOpsLegalPage(toValue(slug)!),
    enabled: computed(() => Boolean(toValue(slug))),
  })
}

/** Company details fill every page, so saving refreshes all of them (ops and public). */
export function useUpdateOpsLegalCompany() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: Company) => updateOpsLegalCompany(input),
    onSuccess: (company) => {
      client.setQueryData(legalKeys.opsCompany(), company)
      void client.invalidateQueries({ queryKey: legalKeys.all() })
      void client.invalidateQueries({ queryKey: opsKeys.audit() })
    },
  })
}

export function useUpdateOpsLegalPage() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (vars: { slug: LegalSlug; input: LegalPageInput }) =>
      updateOpsLegalPage(vars.slug, vars.input),
    onSuccess: (page) => {
      client.setQueryData(legalKeys.opsPage(page.slug), page)
      void client.invalidateQueries({ queryKey: legalKeys.page(page.slug) })
      void client.invalidateQueries({ queryKey: opsKeys.audit() })
    },
  })
}
