import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  cancelAtPeriodEnd,
  endSubscription,
  getSubscriptionStats,
  resumeSubscription,
} from '../services/subscriptions'
import type { OpsSubscription, SubscriptionQuery } from '../types'
import { opsKeys } from './keys'

export const subscriptionKeys = {
  all: () => [...opsKeys.all(), 'subscriptions'] as const,
  list: (filters: SubscriptionQuery) => [...subscriptionKeys.all(), 'list', filters] as const,
  stats: () => [...subscriptionKeys.all(), 'stats'] as const,
}

/** Tiles above the list (GET /connect/ops/subscriptions/stats). */
export function useSubscriptionStats() {
  return useQuery({ queryKey: subscriptionKeys.stats(), queryFn: () => getSubscriptionStats() })
}

/**
 * Subscription writes (admin, manual only). The list rows are refetched (cursor pages can't be
 * patched safely); a subscription change also moves the account's plan, so accounts, teams and
 * the overview go stale too, and every write adds an audit entry.
 */
function useSubscriptionWrite<V>(write: (vars: V) => Promise<OpsSubscription>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: write,
    onSuccess: () => {
      for (const area of ['subscriptions', 'accounts', 'teams'])
        void client.invalidateQueries({ queryKey: [...opsKeys.all(), area] })
      void client.invalidateQueries({ queryKey: opsKeys.overview() })
      void client.invalidateQueries({ queryKey: opsKeys.audit() })
    },
  })
}

export function useCancelAtPeriodEnd() {
  return useSubscriptionWrite((vars: { id: string; note?: string }) =>
    cancelAtPeriodEnd(vars.id, vars.note),
  )
}

export function useResumeSubscription() {
  return useSubscriptionWrite((vars: { id: string; note?: string }) =>
    resumeSubscription(vars.id, vars.note),
  )
}

export function useEndSubscription() {
  return useSubscriptionWrite((vars: { id: string; note: string }) =>
    endSubscription(vars.id, vars.note),
  )
}
