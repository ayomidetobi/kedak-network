import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useProfiles } from '../../../queries/profiles'
import type { Profile } from '../../../types/network'

/**
 * The profile the sharing pages work on: `?profile=` in the URL (so it survives reloads and
 * moving between Share pages), else the primary profile. Profiles are listed primary first.
 */
export function useSelectedProfile() {
  const route = useRoute()
  const router = useRouter()
  const profilesQuery = useProfiles()

  const profiles = computed<Profile[]>(() =>
    [...(profilesQuery.data.value ?? [])].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary)),
  )

  const profileId = computed<string | null>({
    get() {
      const wanted = typeof route.query.profile === 'string' ? route.query.profile : ''
      if (wanted && profiles.value.some((profile) => profile.id === wanted)) return wanted
      return profiles.value[0]?.id ?? null
    },
    set(id) {
      const primary = profiles.value[0]?.id
      const query = { ...route.query }
      if (!id || id === primary) delete query.profile
      else query.profile = id
      void router.replace({ query })
    },
  })

  const profile = computed(() => profiles.value.find((item) => item.id === profileId.value) ?? null)

  return {
    profiles,
    profileId,
    profile,
    isPending: profilesQuery.isPending,
    error: profilesQuery.error,
  }
}
