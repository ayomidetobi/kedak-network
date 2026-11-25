/**
 * Global feature flags from the build environment, for rollouts without a deploy of code changes:
 *
 *   VITE_FEATURE_FLAGS="sharing.wallet:off,team.analytics:on"
 *
 * These are merged under the server's flags (and the preview tools' local flags), so the
 * catalog default < build env < server / preview.
 */
import { FEATURES, type FeatureKey } from './catalog'

export function envFlags(
  raw = String(import.meta.env.VITE_FEATURE_FLAGS ?? ''),
): Partial<Record<FeatureKey, boolean>> {
  const flags: Partial<Record<FeatureKey, boolean>> = {}
  for (const part of raw.split(',')) {
    const [key, value] = part.split(':').map((item) => item?.trim())
    if (key && key in FEATURES && (value === 'on' || value === 'off')) {
      flags[key as FeatureKey] = value === 'on'
    }
  }
  return flags
}
