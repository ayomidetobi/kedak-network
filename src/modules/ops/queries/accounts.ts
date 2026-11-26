import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  compPlan,
  deleteAccount,
  endComp,
  getAccount,
  getAccountAudit,
  getAccountStats,
  moderateProfile,
  reactivateAccount,
  removeFeatureOverride,
  sendPasswordReset,
  setFeatureOverride,
  suspendAccount,
} from '../services/accounts'
import type {
  AccountListQuery,
  CompPlanInput,
  FeatureOverrideInput,
  OpsAccountRecord,
  ProfileModerationAction,
} from '../types'
import { opsKeys } from './keys'

export const accountKeys = {
  all: () => [...opsKeys.all(), 'accounts'] as const,
  list: (filters: AccountListQuery) => [...accountKeys.all(), 'list', filters] as const,
  stats: () => [...accountKeys.all(), 'stats'] as const,
  detail: (id: string) => [...accountKeys.all(), 'detail', id] as const,
  audit: (id: string, limit: number) => [...accountKeys.all(), 'audit', id, limit] as const,
}

/** Counts for the list's filter tiles (GET /connect/ops/accounts/summary). */
export function useAccountStats() {
  return useQuery({ queryKey: accountKeys.stats(), queryFn: () => getAccountStats() })
}

/** One account's ops record (GET /connect/ops/accounts/{id}). */
export function useAccount(id: MaybeRefOrGetter<string | null>) {
  return useQuery({
    queryKey: computed(() => accountKeys.detail(toValue(id) ?? '')),
    queryFn: () => getAccount(toValue(id)!),
    enabled: computed(() => Boolean(toValue(id))),
  })
}

/** Latest audit entries about one account (GET /connect/ops/accounts/{id}/audit). */
export function useAccountAudit(id: MaybeRefOrGetter<string | null>, limit = 8) {
  return useQuery({
    queryKey: computed(() => accountKeys.audit(toValue(id) ?? '', limit)),
    queryFn: () => getAccountAudit(toValue(id)!, limit),
    enabled: computed(() => Boolean(toValue(id))),
  })
}

/**
 * After any account write: put the fresh record in the cache, then mark everything else in the
 * ops area stale (lists, tiles, overview, audit, and the cards / teams / subscriptions a comp or
 * delete touches). Active queries refetch in the background, keeping their data on screen.
 */
function useAccountWrite<V>(write: (vars: V) => Promise<OpsAccountRecord>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: write,
    onSuccess: (record) => {
      client.setQueryData(accountKeys.detail(record.id), record)
      const detailKey = JSON.stringify(accountKeys.detail(record.id))
      void client.invalidateQueries({
        queryKey: opsKeys.all(),
        predicate: (query) => JSON.stringify(query.queryKey) !== detailKey,
      })
    },
  })
}

export function useSuspendAccount() {
  return useAccountWrite((vars: { id: string; reason: string }) =>
    suspendAccount(vars.id, vars.reason),
  )
}

export function useReactivateAccount() {
  return useAccountWrite((vars: { id: string; reason: string }) =>
    reactivateAccount(vars.id, vars.reason),
  )
}

export function useModerateProfile() {
  return useAccountWrite(
    (vars: {
      accountId: string
      profileId: string
      action: ProfileModerationAction
      reason: string
    }) => moderateProfile(vars.accountId, vars.profileId, vars.action, vars.reason),
  )
}

export function useCompPlan() {
  return useAccountWrite((vars: { id: string; input: CompPlanInput }) =>
    compPlan(vars.id, vars.input),
  )
}

export function useEndComp() {
  return useAccountWrite((vars: { id: string; reason: string }) => endComp(vars.id, vars.reason))
}

export function useSetFeatureOverride() {
  return useAccountWrite((vars: { id: string; input: FeatureOverrideInput }) =>
    setFeatureOverride(vars.id, vars.input),
  )
}

export function useRemoveFeatureOverride() {
  return useAccountWrite((vars: { id: string; feature: string }) =>
    removeFeatureOverride(vars.id, vars.feature),
  )
}

/** Sends one reset email; refetches the record so the cooldown shows. */
export function useSendPasswordReset() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => sendPasswordReset(id),
    onSettled: (_result, _error, id) => {
      void client.invalidateQueries({ queryKey: accountKeys.detail(id) })
      void client.invalidateQueries({ queryKey: accountKeys.all() })
      void client.invalidateQueries({ queryKey: opsKeys.audit() })
    },
  })
}

/** Deletes the account: drops its cache entry and marks the whole ops area stale. */
export function useDeleteAccount() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteAccount(id),
    onSuccess: (_result, id) => {
      client.removeQueries({ queryKey: accountKeys.detail(id) })
      void client.invalidateQueries({ queryKey: opsKeys.all() })
    },
  })
}
