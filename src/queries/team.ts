import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import * as teamApi from '../services/team'
import type { InviteInput, MemberFilters, RoleEdit, TeamContactFilters } from '../services/team'
import type { AnalyticsRange, CardStatus, Team, TeamMember, TeamRoleKey } from '../types/network'

/** Team module keys, all under ['team', ...]. Card changes also invalidate ['cards']. */
export const teamKeys = {
  all: () => ['team'] as const,
  context: () => ['team', 'context'] as const,
  members: (filters: MemberFilters = {}) => ['team', 'members', filters] as const,
  membersRoot: () => ['team', 'members'] as const,
  member: (id: string) => ['team', 'member', id] as const,
  roles: () => ['team', 'roles'] as const,
  activity: (memberId?: string) => ['team', 'activity', memberId ?? 'all'] as const,
  contacts: (filters: TeamContactFilters = {}) => ['team', 'contacts', filters] as const,
  contactsRoot: () => ['team', 'contacts'] as const,
  analytics: (range: AnalyticsRange) => ['team', 'analytics', range] as const,
  cards: () => ['team', 'cards'] as const,
}

// --- Reads -------------------------------------------------------------------------------

/** My team, my member record and my permissions (drives every permission check in the UI). */
export function useTeamContext() {
  return useQuery({ queryKey: teamKeys.context(), queryFn: () => teamApi.getTeamContext() })
}

export function useTeamMembers(filters: MaybeRefOrGetter<MemberFilters> = {}) {
  return useQuery({
    queryKey: computed(() => teamKeys.members(toValue(filters))),
    queryFn: () => teamApi.findTeamMembers(toValue(filters)),
    placeholderData: keepPreviousData,
  })
}

export function useTeamMember(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => teamKeys.member(toValue(id))),
    queryFn: () => teamApi.getTeamMember(toValue(id)),
    enabled: computed(() => Boolean(toValue(id))),
  })
}

export function useTeamRoles() {
  return useQuery({ queryKey: teamKeys.roles(), queryFn: () => teamApi.listRoles() })
}

export function useTeamActivity(memberId?: MaybeRefOrGetter<string | undefined>) {
  return useQuery({
    queryKey: computed(() => teamKeys.activity(toValue(memberId))),
    queryFn: () => teamApi.listTeamActivity(toValue(memberId)),
  })
}

export function useTeamContacts(
  filters: MaybeRefOrGetter<TeamContactFilters>,
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  return useQuery({
    queryKey: computed(() => teamKeys.contacts(toValue(filters))),
    queryFn: () => teamApi.listTeamContacts(toValue(filters)),
    placeholderData: keepPreviousData,
    enabled: computed(() => toValue(enabled)),
  })
}

export function useTeamAnalytics(
  range: MaybeRefOrGetter<AnalyticsRange>,
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  return useQuery({
    queryKey: computed(() => teamKeys.analytics(toValue(range))),
    queryFn: () => teamApi.getTeamAnalytics(toValue(range)),
    placeholderData: keepPreviousData,
    enabled: computed(() => toValue(enabled)),
  })
}

export function useTeamCards(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: teamKeys.cards(),
    queryFn: () => teamApi.listTeamCards(),
    enabled: computed(() => toValue(enabled)),
  })
}

// --- Writes ------------------------------------------------------------------------------

/** Refreshes the team views after a change; the member detail is set straight away. */
function useTeamSaved() {
  const client = useQueryClient()
  return (member?: TeamMember) => {
    if (member) client.setQueryData(teamKeys.member(member.id), member)
    void client.invalidateQueries({ queryKey: teamKeys.all() })
  }
}

export function useCreateTeam() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { name: string }) => teamApi.createTeam(input),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: teamKeys.all() })
      void client.invalidateQueries({ queryKey: ['cards'] })
    },
  })
}

export function useUpdateTeam() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { name: string }) => teamApi.updateTeam(input),
    onSuccess: (team: Team) => {
      client.setQueryData(teamKeys.context(), (old: teamApi.TeamContext | undefined) =>
        old ? { ...old, team } : old,
      )
      void client.invalidateQueries({ queryKey: teamKeys.all() })
    },
  })
}

export function useChangePlan() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (plan: Team['plan']) => teamApi.changePlan(plan),
    onSuccess: () => void client.invalidateQueries({ queryKey: teamKeys.all() }),
  })
}

export function useInviteMember() {
  const saved = useTeamSaved()
  return useMutation({
    mutationFn: (input: InviteInput) => teamApi.inviteMember(input),
    onSuccess: saved,
  })
}

export function useResendInvite() {
  return useMutation({ mutationFn: (id: string) => teamApi.resendInvite(id) })
}

export function useUpdateMemberRole() {
  const saved = useTeamSaved()
  return useMutation({
    mutationFn: (input: { id: string; role: TeamRoleKey }) =>
      teamApi.updateMemberRole(input.id, input.role),
    onSuccess: saved,
  })
}

export function useBulkUpdateRoles() {
  const saved = useTeamSaved()
  return useMutation({
    mutationFn: (input: { ids: string[]; role: TeamRoleKey }) =>
      teamApi.bulkUpdateRoles(input.ids, input.role),
    onSuccess: () => saved(),
  })
}

export function useSetMemberStatus() {
  const saved = useTeamSaved()
  return useMutation({
    mutationFn: (input: { id: string; status: 'active' | 'suspended' }) =>
      teamApi.setMemberStatus(input.id, input.status),
    onSuccess: saved,
  })
}

export function useRemoveMember() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => teamApi.removeMember(id),
    onSuccess: (_result, id) => {
      client.removeQueries({ queryKey: teamKeys.member(id) })
      void client.invalidateQueries({ queryKey: teamKeys.all() })
      void client.invalidateQueries({ queryKey: ['cards'] })
    },
  })
}

export function useSaveRoles() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (edits: RoleEdit[]) => teamApi.saveRoles(edits),
    onSuccess: (roles) => {
      client.setQueryData(teamKeys.roles(), roles)
      void client.invalidateQueries({ queryKey: teamKeys.all() })
    },
  })
}

export function useResetRoles() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => teamApi.resetRoles(),
    onSuccess: (roles) => {
      client.setQueryData(teamKeys.roles(), roles)
      void client.invalidateQueries({ queryKey: teamKeys.all() })
    },
  })
}

export function useReassignTeamContact() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; ownerId: string }) =>
      teamApi.reassignTeamContact(input.id, input.ownerId),
    onSuccess: () => void client.invalidateQueries({ queryKey: teamKeys.contactsRoot() }),
  })
}

export function useSetTeamContactShared() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; shared: boolean }) =>
      teamApi.setTeamContactShared(input.id, input.shared),
    onSuccess: () => void client.invalidateQueries({ queryKey: teamKeys.contactsRoot() }),
  })
}

export function useExportTeamContacts() {
  return useMutation({
    mutationFn: (filters: TeamContactFilters) => teamApi.exportTeamContactsCsv(filters),
  })
}

function useCardsSaved() {
  const client = useQueryClient()
  return () => {
    void client.invalidateQueries({ queryKey: teamKeys.all() })
    void client.invalidateQueries({ queryKey: ['cards'] })
  }
}

export function useAssignTeamCard() {
  const saved = useCardsSaved()
  return useMutation({
    mutationFn: (input: { cardId: string; memberId: string | null }) =>
      teamApi.assignTeamCard(input.cardId, input.memberId),
    onSuccess: () => saved(),
  })
}

export function useSetTeamCardStatus() {
  const saved = useCardsSaved()
  return useMutation({
    mutationFn: (input: { cardId: string; status: CardStatus }) =>
      teamApi.setTeamCardStatus(input.cardId, input.status),
    onSuccess: () => saved(),
  })
}
