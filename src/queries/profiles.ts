import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import * as profilesApi from '../services/profiles'
import * as teamApi from '../services/team'
import type { Profile, ProfileInput } from '../types/network'
import { queryKeys } from './query-keys'

/** My profiles. `enabled` lets public pages skip the call when nobody is signed in. */
export function useProfiles(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: queryKeys.profiles.all(),
    queryFn: () => profilesApi.listProfiles(),
    enabled: computed(() => toValue(enabled)),
  })
}

export function useProfile(id: MaybeRefOrGetter<string | null | undefined>) {
  return useQuery({
    queryKey: computed(() => queryKeys.profiles.detail(toValue(id) ?? '')),
    queryFn: () => profilesApi.getProfile(toValue(id)!),
    enabled: computed(() => Boolean(toValue(id))),
  })
}

export function usePublicProfile(slug: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => queryKeys.profiles.public(toValue(slug))),
    queryFn: () => profilesApi.getPublicProfile(toValue(slug)),
    staleTime: 0,
    retry: false,
  })
}

/** Live username check for the editor (debounce the slug before passing it in). */
export function useSlugAvailability(
  slug: MaybeRefOrGetter<string>,
  profileId: MaybeRefOrGetter<string>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  return useQuery({
    queryKey: computed(
      () => ['profiles', 'slug-check', toValue(slug), toValue(profileId)] as const,
    ),
    queryFn: () => profilesApi.checkSlug(toValue(slug), toValue(profileId)),
    enabled: computed(() => toValue(enabled) && toValue(slug).length > 0),
    staleTime: 0,
  })
}

/** The owner's team (null without one) and its members, for the editor's Team tab. */
export function useProfileTeamDirectory(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: ['profiles', 'team-directory'] as const,
    queryFn: async () => {
      const [team, members] = await Promise.all([teamApi.getTeam(), teamApi.listTeamMembers()])
      return { team, members }
    },
    enabled: computed(() => toValue(enabled)),
  })
}

/** Public team directory for a profile with `showTeam` on (no login). */
export function usePublicTeam(
  slug: MaybeRefOrGetter<string>,
  _accountId: MaybeRefOrGetter<string | null | undefined>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  return useQuery({
    queryKey: computed(() => [...queryKeys.profiles.public(toValue(slug)), 'team'] as const),
    // The API finds the team from the profile slug (the account id is no longer needed).
    queryFn: () => teamApi.getPublicTeam(toValue(slug)),
    enabled: computed(() => toValue(enabled) && Boolean(toValue(slug))),
  })
}

function useProfilesSaved() {
  const client = useQueryClient()
  return (profile?: Profile) => {
    if (profile) client.setQueryData(queryKeys.profiles.detail(profile.id), profile)
    void client.invalidateQueries({ queryKey: queryKeys.profiles.all() })
    void client.invalidateQueries({ queryKey: ['public-profile'] })
  }
}

export function useUpdateProfile() {
  const saved = useProfilesSaved()
  return useMutation({
    mutationFn: (input: { id: string; patch: ProfileInput }) =>
      profilesApi.updateProfile(input.id, input.patch),
    onSuccess: (profile) => saved(profile),
  })
}

export function useCreateProfile() {
  const saved = useProfilesSaved()
  return useMutation({
    mutationFn: profilesApi.createProfile,
    onSuccess: (profile) => saved(profile),
  })
}

export function useDuplicateProfile() {
  const saved = useProfilesSaved()
  return useMutation({
    mutationFn: (id: string) => profilesApi.duplicateProfile(id),
    onSuccess: (profile) => saved(profile),
  })
}

export function useDeleteProfile() {
  const saved = useProfilesSaved()
  const client = useQueryClient()
  return useMutation({
    mutationFn: profilesApi.deleteProfile,
    onSuccess: (_result, id) => {
      client.removeQueries({ queryKey: queryKeys.profiles.detail(id) })
      saved()
    },
  })
}

export function useSetPrimaryProfile() {
  const saved = useProfilesSaved()
  const client = useQueryClient()
  return useMutation({
    mutationFn: profilesApi.setPrimaryProfile,
    onSuccess: (list) => {
      list.forEach((profile) => client.setQueryData(queryKeys.profiles.detail(profile.id), profile))
      saved()
    },
  })
}

/** Image upload (mock: data URL). */
export function useUploadImage() {
  return useMutation({
    mutationFn: (input: { file: File; purpose: profilesApi.ImagePurpose }) =>
      profilesApi.uploadImage(input.file, input.purpose),
  })
}

export function useUploadFile() {
  return useMutation({ mutationFn: (file: File) => profilesApi.uploadFile(file) })
}
