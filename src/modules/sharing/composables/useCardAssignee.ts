import { computed } from 'vue'
import { useProfiles } from '../../../queries/profiles'
import { useCardMembers } from '../../../queries/sharing'
import type { NfcCard, Profile, TeamMember } from '../../../types/network'

/** Who a card opens: one of my profiles, or a team member's card (managed in Team cards). */
export function useCardAssignee() {
  const profiles = useProfiles()
  const members = useCardMembers()

  const profileById = computed(
    () => new Map<string, Profile>((profiles.data.value ?? []).map((p) => [p.id, p])),
  )
  const memberById = computed(
    () => new Map<string, TeamMember>((members.data.value ?? []).map((m) => [m.id, m])),
  )

  function profileOf(card: NfcCard): Profile | null {
    return card.profileId ? (profileById.value.get(card.profileId) ?? null) : null
  }

  function memberOf(card: NfcCard): TeamMember | null {
    return card.memberId ? (memberById.value.get(card.memberId) ?? null) : null
  }

  /** Short text for lists. */
  function describe(card: NfcCard): string {
    const profile = profileOf(card)
    if (profile) return `${profile.label} · /@${profile.slug}`
    if (card.memberId) {
      const member = memberOf(card)
      return member ? `${member.fullName} (team)` : `Team member ${card.memberId}`
    }
    return ''
  }

  return { profileOf, memberOf, describe, profiles, members }
}
