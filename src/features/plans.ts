import type { PlanKey } from './catalog'

/** Subscription plans. Prices are display copy; billing itself lives on the server. */
export interface PlanDefinition {
  key: PlanKey
  name: string
  audience: 'individual' | 'team'
  tagline: string
  /** Display price, e.g. "€8 / month". */
  price: string
  /** Shown on the plan card. */
  highlight?: string
}

export const PLANS: PlanDefinition[] = [
  {
    key: 'free',
    name: 'Free',
    audience: 'individual',
    tagline: 'A digital profile for your Kedak card.',
    price: '€0',
  },
  {
    key: 'pro',
    name: 'Pro',
    audience: 'individual',
    tagline: 'For professionals who network every week.',
    price: '€8 / month',
    highlight: 'Most popular',
  },
  {
    key: 'team',
    name: 'Team',
    audience: 'team',
    tagline: 'One brand, shared leads and cards for your whole team.',
    price: '€6 / member / month',
  },
]

export type LimitKey = 'profiles' | 'contacts' | 'galleryImages' | 'teamSeats'

/** `null` = unlimited. Change a number here to change the limit everywhere. */
export const PLAN_LIMITS: Record<PlanKey, Record<LimitKey, number | null>> = {
  free: { profiles: 1, contacts: 250, galleryImages: 0, teamSeats: 0 },
  pro: { profiles: 5, contacts: null, galleryImages: 24, teamSeats: 0 },
  team: { profiles: 3, contacts: null, galleryImages: 24, teamSeats: 10 },
}

export const LIMIT_LABELS: Record<LimitKey, string> = {
  profiles: 'Profiles',
  contacts: 'Contacts',
  galleryImages: 'Gallery images',
  teamSeats: 'Team seats',
}

export function planByKey(key: PlanKey): PlanDefinition {
  return PLANS.find((plan) => plan.key === key) ?? PLANS[0]!
}

// --- Billing intervals ------------------------------------------------------------------------

export type BillingInterval = 'month' | 'year'

/** Yearly billing discount, in percent. Change it here: every price and "Save X%" label follows. */
export const YEARLY_DISCOUNT_PERCENT = 20

/** List prices in EUR per month (per member for Team). Billing itself lives on the server. */
export const PLAN_PRICING: Record<PlanKey, { monthly: number; perMember: boolean }> = {
  free: { monthly: 0, perMember: false },
  pro: { monthly: 8, perMember: false },
  team: { monthly: 6, perMember: true },
}

export interface PlanPrice {
  /** Effective price per month for the interval, e.g. 6.4. */
  perMonth: number
  /** Amount charged per year (yearly billing only), e.g. 76.8; null for monthly or free. */
  billedYearly: number | null
  /** Display amount, e.g. "€6.40" or "€0". */
  amount: string
  /** Display period, e.g. "/ month" or "per member / month"; empty for free. */
  period: string
  /** Small print, e.g. "€76.80 billed yearly"; empty when not relevant. */
  note: string
  /** Percentage saved versus monthly billing (0 for monthly or free). */
  savingPercent: number
}

const euros = (value: number) => `€${Number.isInteger(value) ? value : value.toFixed(2)}`

/** One plan's price for a billing interval (yearly = monthly price less the yearly discount). */
export function planPrice(key: PlanKey, interval: BillingInterval): PlanPrice {
  const { monthly, perMember } = PLAN_PRICING[key]
  if (monthly === 0) {
    return { perMonth: 0, billedYearly: null, amount: '€0', period: '', note: '', savingPercent: 0 }
  }
  const yearly = interval === 'year'
  const perMonth = yearly ? Math.round(monthly * (100 - YEARLY_DISCOUNT_PERCENT)) / 100 : monthly
  const billedYearly = yearly ? Math.round(perMonth * 12 * 100) / 100 : null
  return {
    perMonth,
    billedYearly,
    amount: euros(perMonth),
    period: perMember ? 'per member / month' : '/ month',
    note:
      billedYearly !== null
        ? `${euros(billedYearly)}${perMember ? ' per member' : ''} billed yearly`
        : 'Billed monthly',
    savingPercent: yearly ? YEARLY_DISCOUNT_PERCENT : 0,
  }
}
