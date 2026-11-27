import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  changeCardStatus,
  deleteCard,
  generateCards,
  getCardSummary,
  getOpsCard,
  reassignCard,
  regenerateCardSecrets,
  releaseCard,
  searchCardAccounts,
} from '../services/cards'
import type { CardBatchInput, CardFilters, CardStatusAction, OpsCardDetail } from '../types'
import { opsKeys } from './keys'

export const cardKeys = {
  all: () => [...opsKeys.all(), 'cards'] as const,
  list: (filters: CardFilters & { limit: number }) => [...cardKeys.all(), 'list', filters] as const,
  summary: () => [...cardKeys.all(), 'summary'] as const,
  detail: (id: string) => [...cardKeys.all(), 'detail', id] as const,
  accountSearch: (q: string) => [...cardKeys.all(), 'account-search', q] as const,
}

/** Stat tiles and filter options (GET /connect/ops/cards/summary). */
export function useCardSummary() {
  return useQuery({ queryKey: cardKeys.summary(), queryFn: () => getCardSummary() })
}

/** One card with history and permissions (GET /connect/ops/cards/{id}). */
export function useOpsCard(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => cardKeys.detail(toValue(id))),
    queryFn: () => getOpsCard(toValue(id)),
    retry: false,
  })
}

/** Accounts for the reassign picker (GET /connect/ops/accounts?q=). */
export function useCardAccountSearch(q: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => cardKeys.accountSearch(toValue(q))),
    queryFn: () => searchCardAccounts(toValue(q)),
    enabled: computed(() => toValue(q).trim().length > 1),
  })
}

/**
 * After any card write: card lists and summary, overview counts, audit, and the areas that show
 * cards (accounts card counts, team card lists).
 */
function useAfterCardWrite() {
  const client = useQueryClient()
  return (card?: OpsCardDetail) => {
    if (card) client.setQueryData(cardKeys.detail(card.id), card)
    void client.invalidateQueries({
      queryKey: cardKeys.all(),
      predicate: (query) => !card || query.queryKey[3] !== card.id,
    })
    void client.invalidateQueries({ queryKey: opsKeys.overview() })
    void client.invalidateQueries({ queryKey: opsKeys.audit() })
    void client.invalidateQueries({ queryKey: [...opsKeys.all(), 'accounts'] })
    void client.invalidateQueries({ queryKey: [...opsKeys.all(), 'teams'] })
  }
}

export function useChangeCardStatus() {
  const after = useAfterCardWrite()
  return useMutation({
    mutationFn: (input: { id: string; action: CardStatusAction; reason?: string }) =>
      changeCardStatus(input.id, input.action, input.reason),
    onSuccess: (card) => after(card),
  })
}

export function useReleaseCard() {
  const after = useAfterCardWrite()
  return useMutation({
    mutationFn: (input: { id: string; reason: string }) => releaseCard(input.id, input.reason),
    onSuccess: (card) => after(card),
  })
}

export function useReassignCard() {
  const after = useAfterCardWrite()
  return useMutation({
    mutationFn: (input: { id: string; accountId: string; reason: string }) =>
      reassignCard(input.id, input.accountId, input.reason),
    onSuccess: (card) => after(card),
  })
}

export function useDeleteCard() {
  const client = useQueryClient()
  const after = useAfterCardWrite()
  return useMutation({
    mutationFn: (id: string) => deleteCard(id),
    onSuccess: (_, id) => {
      client.removeQueries({ queryKey: cardKeys.detail(id) })
      after()
    },
  })
}

/** Generate cards: the result carries the one-time factory CSV. */
export function useGenerateCards() {
  const after = useAfterCardWrite()
  return useMutation({
    mutationFn: (input: CardBatchInput) => generateCards(input),
    onSuccess: () => after(),
  })
}

/** New tap URL and activation code for an unclaimed card (shown once). */
export function useRegenerateCardSecrets() {
  const after = useAfterCardWrite()
  return useMutation({
    mutationFn: (input: { id: string; reason?: string }) =>
      regenerateCardSecrets(input.id, input.reason),
    onSuccess: () => after(),
  })
}
