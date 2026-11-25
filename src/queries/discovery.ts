import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import * as discoveryApi from '../services/discovery'
import type { DirectoryFilters, DirectoryPerson } from '../services/discovery'
import * as profilesApi from '../services/profiles'
import type { ProfileInput } from '../types/network'
import { useUpdateProfile } from './profiles'
import { queryKeys } from './query-keys'

/** Discovery keys live under their own root, so one invalidation refreshes every list. */
export const discoveryKeys = {
  all: () => ['discovery'] as const,
  search: (filters: DirectoryFilters) => ['discovery', 'search', filters] as const,
  facets: () => ['discovery', 'facets'] as const,
  popular: () => ['discovery', 'popular'] as const,
  suggestions: (limit: number) => ['discovery', 'suggestions', limit] as const,
  saved: (slugs?: readonly string[]) =>
    slugs ? (['discovery', 'saved', slugs] as const) : (['discovery', 'saved'] as const),
  slug: (slug: string, profileId: string) => ['discovery', 'slug', slug, profileId] as const,
}

export function useDirectorySearch(filters: MaybeRefOrGetter<DirectoryFilters>) {
  return useQuery({
    queryKey: computed(() => discoveryKeys.search(toValue(filters))),
    queryFn: () => discoveryApi.searchPeople(toValue(filters)),
    placeholderData: keepPreviousData,
    staleTime: 0,
  })
}

export function useDirectoryFacets() {
  return useQuery({
    queryKey: discoveryKeys.facets(),
    queryFn: () => discoveryApi.directoryFacets(),
  })
}

export function usePopularIndustries() {
  return useQuery({
    queryKey: discoveryKeys.popular(),
    queryFn: () => discoveryApi.popularIndustries(),
  })
}

export function useSuggestedPeople(limit = 6) {
  return useQuery({
    queryKey: discoveryKeys.suggestions(limit),
    queryFn: () => discoveryApi.suggestedPeople(limit),
    staleTime: 0,
  })
}

/** personKeys (slugs) of the shown people that are already in contacts ("Saved" on cards). */
export function useSavedPersonKeys(slugs: MaybeRefOrGetter<string[]> = []) {
  const sorted = computed(() => [...new Set(toValue(slugs))].sort())
  return useQuery({
    queryKey: computed(() => discoveryKeys.saved(sorted.value)),
    queryFn: () => discoveryApi.listSavedPersonKeys(sorted.value),
    placeholderData: keepPreviousData,
    staleTime: 0,
  })
}

/** Debounced availability is the caller's job; this only runs for a changed, non-empty slug. */
export function useSlugCheck(
  slug: MaybeRefOrGetter<string>,
  profileId: MaybeRefOrGetter<string>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  return useQuery({
    queryKey: computed(() => discoveryKeys.slug(toValue(slug), toValue(profileId))),
    queryFn: () => profilesApi.checkSlug(toValue(slug), toValue(profileId)),
    enabled: computed(() => toValue(enabled) && Boolean(toValue(slug))),
    staleTime: 0,
    gcTime: 0,
  })
}

export function useSavePerson() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { person: DirectoryPerson; profileId?: string | null }) =>
      discoveryApi.savePersonToContacts(input.person, input.profileId ?? null),
    onSuccess: (_contact, input) => {
      client.setQueriesData<string[]>({ queryKey: discoveryKeys.saved() }, (keys = []) => [
        ...new Set([...keys, discoveryApi.personKey(input.person)]),
      ])
      void client.invalidateQueries({ queryKey: queryKeys.contacts.all() })
      void client.invalidateQueries({ queryKey: discoveryKeys.saved() })
    },
  })
}

/**
 * Saves a privacy setting (discoverable, isPublished, slug) through the profiles mutation, then
 * refreshes every discovery list, since the profile may have joined or left the directory.
 */
export function useUpdatePrivacy() {
  const update = useUpdateProfile()
  const client = useQueryClient()
  async function save(id: string, patch: ProfileInput) {
    const profile = await update.mutateAsync({ id, patch })
    await client.invalidateQueries({ queryKey: discoveryKeys.all() })
    return profile
  }
  return { save, isPending: update.isPending }
}
