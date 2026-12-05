import { reactive } from 'vue'
import type { PlanKey } from './catalog'

/** Subscription plans (names and copy). Current prices: planPrice(); offered plans: visiblePlans(). */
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

export type LimitKey =
  'profiles' | 'contacts' | 'galleryImages' | 'teamSeats' | 'printCardDownloads' | 'cardScans'

/**
 * `null` = unlimited. Change a number here to change the limit everywhere (and in the API's
 * connect_core/features.py). `printCardDownloads` and `cardScans` (AI card scans) are per calendar
 * month (UTC), per member on Team.
 */
export const PLAN_LIMITS: Record<PlanKey, Record<LimitKey, number | null>> = {
  free: {
    profiles: 1,
    contacts: 250,
    galleryImages: 0,
    teamSeats: 0,
    printCardDownloads: 0,
    cardScans: 5,
  },
  pro: {
    profiles: 5,
    contacts: null,
    galleryImages: 24,
    teamSeats: 0,
    printCardDownloads: 30,
    cardScans: 100,
  },
  team: {
    profiles: 3,
    contacts: null,
    galleryImages: 24,
    teamSeats: 10,
    printCardDownloads: 30,
    cardScans: 100,
  },
}

export const LIMIT_LABELS: Record<LimitKey, string> = {
  profiles: 'Profiles',
  contacts: 'Contacts',
  galleryImages: 'Gallery images',
  teamSeats: 'Team seats',
  printCardDownloads: 'Print card downloads / month',
  cardScans: 'AI card scans / month',
}

export function planByKey(key: PlanKey): PlanDefinition {
  return PLANS.find((plan) => plan.key === key) ?? PLANS[0]!
}

// --- Billing intervals and live prices ------------------------------------------------------

export type BillingInterval = 'month' | 'year'

/**
 * Code defaults for the yearly discount (percent) and list prices (EUR per month, per member for
 * Team). Kedak admins change the real values in Ops (Plans & features); the API serves them on
 * `GET /connect/plans`. These defaults only show until that answer arrives (or if it fails).
 */
export const YEARLY_DISCOUNT_PERCENT = 20

export const PLAN_PRICING: Record<PlanKey, { monthly: number; perMember: boolean }> = {
  free: { monthly: 0, perMember: false },
  pro: { monthly: 8, perMember: false },
  team: { monthly: 6, perMember: true },
}

/** `GET /connect/plans` (public, cached): visible plans only, money in minor units. */
export interface PublicPlan {
  key: PlanKey
  name: string
  perMember: boolean
  prices: {
    month: { amount: number; currency: string }
    year: { amount: number; currency: string }
  }
  yearlyPerMonth: { amount: number; currency: string }
  yearlyDiscountPercent: number
}

export interface PublicPlanCatalogue {
  data: PublicPlan[]
  yearlyDiscountPercent: number
}

interface LivePlanPrice {
  /** EUR per month (per member for Team). */
  monthly: number
  /** EUR per month with yearly billing. */
  yearlyPerMonth: number
  /** EUR charged per year. */
  yearly: number
  perMember: boolean
}

function defaultPrice(key: PlanKey): LivePlanPrice {
  const { monthly, perMember } = PLAN_PRICING[key]
  const yearlyPerMonth = Math.round(monthly * (100 - YEARLY_DISCOUNT_PERCENT)) / 100
  return { monthly, yearlyPerMonth, yearly: Math.round(yearlyPerMonth * 1200) / 100, perMember }
}

/**
 * The prices every pricing surface reads. Starts from the code defaults; `applyPlanCatalogue`
 * (called by `usePublicPlans`, src/queries/plans.ts) swaps in the API's values, and every
 * `planPrice()` / `visiblePlans()` / `yearlyDiscountPercent()` reader updates reactively.
 */
const live = reactive({
  discount: YEARLY_DISCOUNT_PERCENT,
  prices: {
    free: defaultPrice('free'),
    pro: defaultPrice('pro'),
    team: defaultPrice('team'),
  } as Record<PlanKey, LivePlanPrice>,
  visible: ['free', 'pro', 'team'] as PlanKey[],
})

export function applyPlanCatalogue(catalogue: PublicPlanCatalogue): void {
  const euros = (amount: number) => amount / 100
  live.discount = catalogue.yearlyDiscountPercent
  live.visible = PLANS.map((plan) => plan.key).filter((key) =>
    catalogue.data.some((item) => item.key === key),
  )
  for (const item of catalogue.data) {
    if (!(item.key in live.prices)) continue
    live.prices[item.key] = {
      monthly: euros(item.prices.month.amount),
      yearlyPerMonth: euros(item.yearlyPerMonth.amount),
      yearly: euros(item.prices.year.amount),
      perMember: item.perMember,
    }
  }
}

/** Back to the code defaults (tests). */
export function resetPlanCatalogue(): void {
  live.discount = YEARLY_DISCOUNT_PERCENT
  live.visible = ['free', 'pro', 'team']
  for (const key of ['free', 'pro', 'team'] as PlanKey[]) live.prices[key] = defaultPrice(key)
}

/** The yearly discount every paid plan shares right now, in percent. */
export function yearlyDiscountPercent(): number {
  return live.discount
}

/** Plans offered to new customers (Kedak may hide Free), in catalogue order. */
export function visiblePlans(): PlanDefinition[] {
  return PLANS.filter((plan) => live.visible.includes(plan.key))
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

/** One plan's current price for a billing interval (yearly = monthly less the yearly discount). */
export function planPrice(key: PlanKey, interval: BillingInterval): PlanPrice {
  const { monthly, yearlyPerMonth, yearly: billed, perMember } = live.prices[key]
  if (monthly === 0) {
    return { perMonth: 0, billedYearly: null, amount: '€0', period: '', note: '', savingPercent: 0 }
  }
  const yearly = interval === 'year'
  const perMonth = yearly ? yearlyPerMonth : monthly
  const billedYearly = yearly ? billed : null
  return {
    perMonth,
    billedYearly,
    amount: euros(perMonth),
    period: perMember ? 'per member / month' : '/ month',
    note:
      billedYearly !== null
        ? `${euros(billedYearly)}${perMember ? ' per member' : ''} billed yearly`
        : 'Billed monthly',
    savingPercent: yearly ? live.discount : 0,
  }
}
