import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  changeTeamSeats,
  getOpsTeam,
  reactivateTeam,
  suspendTeam,
  transferTeamOwner,
} from '../services/teams'
import type { OpsTeam, TeamFilters } from '../types'
import { opsKeys } from './keys'

export const teamKeys = {
  all: () => [...opsKeys.all(), 'teams'] as const,
  list: (filters: TeamFilters & { limit: number }) => [...teamKeys.all(), 'list', filters] as const,
  detail: (id: string) => [...teamKeys.all(), 'detail', id] as const,
}

/** One team with members, cards and permissions (GET /connect/ops/teams/{id}). */
export function useOpsTeam(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => teamKeys.detail(toValue(id))),
    queryFn: () => getOpsTeam(toValue(id)),
    retry: false,
  })
}

/** Team writes touch team lists, accounts (plans), subscriptions (seats, owner), overview, audit. */
function useAfterTeamWrite() {
  const client = useQueryClient()
  return (team: OpsTeam) => {
    client.setQueryData(teamKeys.detail(team.id), team)
    void client.invalidateQueries({ queryKey: [...teamKeys.all(), 'list'] })
    void client.invalidateQueries({ queryKey: [...opsKeys.all(), 'accounts'] })
    void client.invalidateQueries({ queryKey: [...opsKeys.all(), 'subscriptions'] })
    void client.invalidateQueries({ queryKey: opsKeys.overview() })
    void client.invalidateQueries({ queryKey: opsKeys.audit() })
  }
}

export function useChangeTeamSeats() {
  const after = useAfterTeamWrite()
  return useMutation({
    mutationFn: (input: { id: string; seats: number; reason: string }) =>
      changeTeamSeats(input.id, input.seats, input.reason),
    onSuccess: after,
  })
}

export function useTransferTeamOwner() {
  const after = useAfterTeamWrite()
  return useMutation({
    mutationFn: (input: { id: string; accountId: string; reason?: string }) =>
      transferTeamOwner(input.id, input.accountId, input.reason),
    onSuccess: after,
  })
}

export function useSuspendTeam() {
  const after = useAfterTeamWrite()
  return useMutation({
    mutationFn: (input: { id: string; reason: string }) => suspendTeam(input.id, input.reason),
    onSuccess: after,
  })
}

export function useReactivateTeam() {
  const after = useAfterTeamWrite()
  return useMutation({
    mutationFn: (input: { id: string; reason?: string }) => reactivateTeam(input.id, input.reason),
    onSuccess: after,
  })
}
