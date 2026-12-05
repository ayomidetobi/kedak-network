/**
 * Public pricing data, derived from features/catalog.ts and features/plans.ts (never duplicated):
 * moving a feature between plans or changing a limit there updates the landing teaser, the plan
 * cards and the comparison table here.
 */
import { flagEnabled } from '../features/access'
import {
  FEATURE_CATEGORIES,
  FEATURE_KEYS,
  FEATURES,
  type FeatureCategory,
  type FeatureKey,
  type PlanKey,
} from '../features/catalog'
import { envFlags } from '../features/flags'
import {
  LIMIT_LABELS,
  PLAN_LIMITS,
  visiblePlans,
  type LimitKey,
  type PlanDefinition,
  type BillingInterval,
} from '../features/plans'

const FLAGS = { flags: envFlags() }

/** Features released to everyone (a feature with its flag off is not advertised). */
export const PUBLIC_FEATURES: FeatureKey[] = FEATURE_KEYS.filter((key) => flagEnabled(key, FLAGS))

export const LIMIT_ORDER: LimitKey[] = [
  'profiles',
  'contacts',
  'galleryImages',
  'teamSeats',
  'printCardDownloads',
  'cardScans',
]

/** Value for a table cell: "Unlimited", "—" for none, or the number. */
export function limitValue(plan: PlanKey, key: LimitKey): string {
  const value = PLAN_LIMITS[plan][key]
  if (value === null) return 'Unlimited'
  if (value === 0) return '—'
  return String(value)
}

/** Sentence for a plan card ("1 profile", "Unlimited contacts"); null when the plan has none. */
export function limitLine(plan: PlanKey, key: LimitKey): string | null {
  const value = PLAN_LIMITS[plan][key]
  const label = LIMIT_LABELS[key].toLowerCase()
  if (value === null) return `Unlimited ${label}`
  if (value === 0) return null
  return `${value} ${value === 1 ? label.replace(/s$/, '') : label}`
}

export function limitLines(plan: PlanKey): string[] {
  return LIMIT_ORDER.map((key) => limitLine(plan, key)).filter((line): line is string => !!line)
}

/**
 * The plan shown before this one (Free -> Pro -> Team). Hidden plans are skipped: with Free hidden,
 * Pro has no previous plan, so its card lists everything it includes instead of "Everything in Free".
 */
export function previousPlan(plan: PlanKey): PlanDefinition | null {
  const shown = visiblePlans()
  const index = shown.findIndex((item) => item.key === plan)
  return index > 0 ? shown[index - 1]! : null
}

/** Features this plan adds over the previous shown plan (all of its features when it is the first). */
export function planAdds(plan: PlanKey): FeatureKey[] {
  const previous = previousPlan(plan)
  return PUBLIC_FEATURES.filter((key) => {
    const plans: readonly PlanKey[] = FEATURES[key].plans
    return plans.includes(plan) && !(previous && plans.includes(previous.key))
  })
}

export function includes(plan: PlanKey, key: FeatureKey): boolean {
  const plans: readonly PlanKey[] = FEATURES[key].plans
  return plans.includes(plan)
}

export interface ComparisonGroup {
  category: FeatureCategory
  features: FeatureKey[]
}

export const COMPARISON_GROUPS: ComparisonGroup[] = FEATURE_CATEGORIES.map((category) => ({
  category,
  features: PUBLIC_FEATURES.filter((key) => FEATURES[key].category === category),
})).filter((group) => group.features.length > 0)

/** URL query value (?billing=yearly) <-> interval. Yearly is the default. */
export function intervalFromQuery(value: unknown): BillingInterval {
  return value === 'monthly' ? 'month' : 'year'
}

export function intervalToQuery(interval: BillingInterval): 'monthly' | 'yearly' {
  return interval === 'month' ? 'monthly' : 'yearly'
}
