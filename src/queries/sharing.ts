import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import * as cardsApi from '../services/cards'
import * as profilesApi from '../services/profiles'
import * as sharingApi from '../services/sharing'
import * as teamApi from '../services/team'
import type { NfcCard } from '../types/network'

/**
 * Sharing module hooks: smart cards (['cards', ...]) and per-profile share settings
 * (['sharing', ...]). Profile changes (username) go through useUpdateProfile in
 * queries/profiles.ts so the profile caches stay correct.
 */
export const sharingKeys = {
  cards: {
    all: () => ['cards'] as const,
    list: () => ['cards', 'list'] as const,
    detail: (id: string) => ['cards', 'detail', id] as const,
  },
  qr: (profileId: string) => ['sharing', 'qr', profileId] as const,
  signature: (profileId: string) => ['sharing', 'signature', profileId] as const,
  background: (profileId: string) => ['sharing', 'background', profileId] as const,
  slug: (slug: string, profileId: string) => ['sharing', 'slug-check', slug, profileId] as const,
  members: () => ['sharing', 'team-members'] as const,
}

// --- Cards -------------------------------------------------------------------------------

export function useCards() {
  return useQuery({ queryKey: sharingKeys.cards.list(), queryFn: () => cardsApi.listCards() })
}

export function useCard(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => sharingKeys.cards.detail(toValue(id))),
    queryFn: () => cardsApi.getCard(toValue(id)),
    enabled: computed(() => Boolean(toValue(id))),
  })
}

function useCardSaved() {
  const client = useQueryClient()
  return (card?: NfcCard) => {
    if (card) client.setQueryData(sharingKeys.cards.detail(card.id), card)
    void client.invalidateQueries({ queryKey: sharingKeys.cards.all() })
  }
}

export function useRegisterCard() {
  const saved = useCardSaved()
  return useMutation({ mutationFn: cardsApi.registerCard, onSuccess: (card) => saved(card) })
}

export function useUpdateCard() {
  const saved = useCardSaved()
  return useMutation({
    mutationFn: (input: { id: string; patch: Parameters<typeof cardsApi.updateCard>[1] }) =>
      cardsApi.updateCard(input.id, input.patch),
    onSuccess: (card) => saved(card),
  })
}

export function useSetCardStatus() {
  const saved = useCardSaved()
  return useMutation({
    mutationFn: (input: { id: string; action: cardsApi.CardAction }) =>
      cardsApi.setCardStatus(input.id, input.action),
    onSuccess: (card) => saved(card),
  })
}

export function useRemoveCard() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: cardsApi.removeCard,
    onSuccess: (_result, id) => {
      client.removeQueries({ queryKey: sharingKeys.cards.detail(id) })
      void client.invalidateQueries({ queryKey: sharingKeys.cards.all() })
    },
  })
}

/** Team members, to show who holds a team card (read-only here; the team module manages them). */
export function useCardMembers() {
  return useQuery({
    queryKey: sharingKeys.members(),
    queryFn: () => teamApi.listTeamMembers(),
    staleTime: 60_000,
  })
}

// --- Username availability ---------------------------------------------------------------

export function useSlugCheck(
  slug: MaybeRefOrGetter<string>,
  profileId: MaybeRefOrGetter<string | null | undefined>,
) {
  return useQuery({
    queryKey: computed(() => sharingKeys.slug(toValue(slug), toValue(profileId) ?? '')),
    queryFn: () => profilesApi.checkSlug(toValue(slug), toValue(profileId) ?? undefined),
    enabled: computed(() => Boolean(toValue(slug)) && Boolean(toValue(profileId))),
    staleTime: 10_000,
  })
}

// --- Per-profile settings ----------------------------------------------------------------

function idOf(profileId: MaybeRefOrGetter<string | null | undefined>) {
  return toValue(profileId) ?? ''
}

export function useQrStyle(profileId: MaybeRefOrGetter<string | null | undefined>) {
  return useQuery({
    queryKey: computed(() => sharingKeys.qr(idOf(profileId))),
    queryFn: () => sharingApi.getQrStyle(idOf(profileId)),
    enabled: computed(() => Boolean(toValue(profileId))),
  })
}

export function useSaveQrStyle() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { profileId: string; style: sharingApi.QrStyle }) =>
      sharingApi.saveQrStyle(input.profileId, input.style),
    onSuccess: (style, input) => client.setQueryData(sharingKeys.qr(input.profileId), style),
  })
}

export function useSignatureSettings(profileId: MaybeRefOrGetter<string | null | undefined>) {
  return useQuery({
    queryKey: computed(() => sharingKeys.signature(idOf(profileId))),
    queryFn: () => sharingApi.getSignatureSettings(idOf(profileId)),
    enabled: computed(() => Boolean(toValue(profileId))),
  })
}

export function useSaveSignatureSettings() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      profileId: string
      settings: Omit<sharingApi.SignatureSettings, 'updatedAt'>
    }) => sharingApi.saveSignatureSettings(input.profileId, input.settings),
    onSuccess: (settings, input) =>
      client.setQueryData(sharingKeys.signature(input.profileId), settings),
  })
}

export function useBackgroundSettings(profileId: MaybeRefOrGetter<string | null | undefined>) {
  return useQuery({
    queryKey: computed(() => sharingKeys.background(idOf(profileId))),
    queryFn: () => sharingApi.getBackgroundSettings(idOf(profileId)),
    enabled: computed(() => Boolean(toValue(profileId))),
  })
}

export function useSaveBackgroundSettings() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { profileId: string; settings: sharingApi.BackgroundSettings }) =>
      sharingApi.saveBackgroundSettings(input.profileId, input.settings),
    onSuccess: (settings, input) =>
      client.setQueryData(sharingKeys.background(input.profileId), settings),
  })
}

// --- Wallet ------------------------------------------------------------------------------

export function useAddToWallet() {
  return useMutation({
    mutationFn: (input: { kind: sharingApi.WalletKind; profileId: string }) =>
      sharingApi.addToWallet(input.kind, input.profileId),
  })
}
