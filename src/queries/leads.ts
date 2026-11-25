import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import * as leadsApi from '../services/leads'
import type { LeadFilters } from '../services/leads'
import type { Lead, LeadStatus, LeadSubmission, Profile } from '../types/network'
import { queryKeys } from './query-keys'

export const leadKeys = {
  counts: (filters: Omit<LeadFilters, 'status'>) => ['leads', 'counts', filters] as const,
}

/** Counts per status for the Leads tabs. */
export function useLeadCounts(filters: MaybeRefOrGetter<Omit<LeadFilters, 'status'>> = {}) {
  return useQuery({
    queryKey: computed(() => leadKeys.counts(toValue(filters))),
    queryFn: () => leadsApi.getLeadCounts(toValue(filters)),
    placeholderData: keepPreviousData,
  })
}

export function useLeads(filters: MaybeRefOrGetter<LeadFilters> = {}) {
  return useQuery({
    queryKey: computed(() => queryKeys.leads.list(toValue(filters))),
    queryFn: () => leadsApi.listLeads(toValue(filters)),
    placeholderData: keepPreviousData,
  })
}

export function useLead(id: MaybeRefOrGetter<string | null | undefined>) {
  return useQuery({
    queryKey: computed(() => queryKeys.leads.detail(toValue(id) ?? '')),
    queryFn: () => leadsApi.getLead(toValue(id)!),
    enabled: computed(() => Boolean(toValue(id))),
  })
}

function useLeadsSaved() {
  const client = useQueryClient()
  return (lead?: Lead) => {
    if (lead) client.setQueryData(queryKeys.leads.detail(lead.id), lead)
    void client.invalidateQueries({ queryKey: queryKeys.leads.all() })
  }
}

export function useUpdateLeadStatus() {
  const saved = useLeadsSaved()
  return useMutation({
    mutationFn: (input: { id: string; status: LeadStatus }) =>
      leadsApi.updateLeadStatus(input.id, input.status),
    onSuccess: saved,
  })
}

export function useDeleteLead() {
  const saved = useLeadsSaved()
  return useMutation({
    mutationFn: (id: string) => leadsApi.deleteLead(id),
    onSuccess: () => saved(),
  })
}

export function useConvertLead() {
  const client = useQueryClient()
  const saved = useLeadsSaved()
  return useMutation({
    mutationFn: (id: string) => leadsApi.convertLead(id),
    onSuccess: (lead) => {
      saved(lead)
      void client.invalidateQueries({ queryKey: queryKeys.contacts.all() })
      void client.invalidateQueries({ queryKey: queryKeys.tags() })
    },
  })
}

/** Public: a visitor leaves their details on a profile. */
export function useSubmitLead() {
  return useMutation({
    mutationFn: (input: { accountId: string; profile: Profile; submission: LeadSubmission }) =>
      leadsApi.submitLead(input.accountId, input.profile, input.submission),
  })
}
