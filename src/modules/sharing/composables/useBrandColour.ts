import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useFeatures } from '../../../features/useFeatures'
import type { Profile } from '../../../types/network'
import { brandColourFor, isLight, readableOn } from '../utils/brand'

/**
 * The profile's brand colour for share outputs. Pro and Team (`profile.custom-branding`) get
 * the Branding accent; everyone else gets Kedak copper, so a downgraded account's old accent
 * isn't used. Matches the API (apps/connect_sharing/branding.py).
 */
export function useBrandColour(profile: MaybeRefOrGetter<Profile | null | undefined>) {
  const { can, ready } = useFeatures()
  const branded = computed(() => can('profile.custom-branding'))
  const brand = computed(() => brandColourFor(toValue(profile)?.branding?.accent, branded.value))
  return {
    /** Plan access has loaded (before that, `branded` is false). */
    ready,
    branded,
    brand,
    /** Dark enough for QR modules on white. */
    scannable: computed(() => !isLight(brand.value)),
    onBrand: computed(() => readableOn(brand.value)),
  }
}
