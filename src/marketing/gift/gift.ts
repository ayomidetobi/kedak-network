import { planPrice } from '../../features/plans'

/** Data behind the Gift page. Change amounts, durations and delivery copy here. */

export type GiftCurrency = 'EUR' | 'GBP'

export const CURRENCIES: { code: GiftCurrency; symbol: string; label: string }[] = [
  { code: 'EUR', symbol: '€', label: 'EUR €' },
  { code: 'GBP', symbol: '£', label: 'GBP £' },
]

/** Indicative only: 1 EUR in GBP. Pro is priced in EUR; the GBP figure is a guide, not a quote. */
export const GBP_PER_EUR = 0.86

/** Voucher amounts per currency (whole units). */
export const VOUCHER_AMOUNTS: Record<GiftCurrency, number[]> = {
  EUR: [100, 150, 200],
  GBP: [90, 130, 175],
}

/** Months of Kedak Connect Pro that can be gifted. */
export const PRO_DURATIONS = [6, 12] as const
export type ProMonths = (typeof PRO_DURATIONS)[number]

export const BUNDLE_PRO_MONTHS: ProMonths = 12

export type VoucherFormat = 'digital' | 'printed'

export const VOUCHER_VALID_MONTHS = 12
export const GIFT_MAILTO = 'mailto:support@kedak.site?subject=Kedak%20gift%20order'
export const SHOP_URL = 'https://kedak-card.netlify.app'

/** Gift code shape, e.g. KDG-AB12-CD34 (letters and digits without I, O, 0, 1 are not enforced). */
export const GIFT_CODE_PATTERN = /^KDG-[A-Z0-9]{4}-[A-Z0-9]{4}$/

export function normaliseGiftCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/^KDG/, '')
    .slice(0, 8)
    .replace(/^(.{4})(.+)$/, '$1-$2')
    .replace(/^/, 'KDG-')
}

export function isGiftCode(value: string): boolean {
  return GIFT_CODE_PATTERN.test(value)
}

export function symbolOf(currency: GiftCurrency): string {
  return CURRENCIES.find((c) => c.code === currency)!.symbol
}

/** "€150", "£1.50", "€76.80". */
export function money(value: number, currency: GiftCurrency): string {
  const rounded = Math.round(value * 100) / 100
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2)
  return `${symbolOf(currency)}${text}`
}

/** Pro price for a gift of N months, in EUR, following the pricing data. */
export function proPriceEur(months: ProMonths): number {
  if (months === 12) return planPrice('pro', 'year').billedYearly ?? 0
  return Math.round(planPrice('pro', 'month').perMonth * months * 100) / 100
}

/** Pro price in the chosen display currency (GBP is an indicative conversion). */
export function proPrice(months: ProMonths, currency: GiftCurrency): number {
  const eur = proPriceEur(months)
  return currency === 'EUR' ? eur : Math.round(eur * GBP_PER_EUR * 100) / 100
}

export const GBP_NOTE = `Pro is priced in euros. Pounds shown are indicative, at about £${GBP_PER_EUR.toFixed(2)} per €1; the final amount is confirmed when you order.`

export interface DeliveryRegion {
  region: string
  detail: string
  days: string
  icon: string
}

/** Approximate ranges for printed gift cards, shipped tracked from Lisbon. */
export const DELIVERY_REGIONS: DeliveryRegion[] = [
  {
    region: 'Portugal and Spain',
    detail: 'Lisbon is close by, so these are the quickest.',
    days: 'about 2 to 4 working days',
    icon: 'pi pi-map-marker',
  },
  {
    region: 'France, Germany, Benelux, Italy, Ireland',
    detail: 'Most of western and central Europe.',
    days: 'about 3 to 6 working days',
    icon: 'pi pi-compass',
  },
  {
    region: 'United Kingdom',
    detail: 'Tracked, with customs paperwork handled by the carrier.',
    days: 'about 4 to 8 working days',
    icon: 'pi pi-globe',
  },
  {
    region: 'Nordics, Eastern and Southern Europe',
    detail: 'Further out, so allow a little longer.',
    days: 'about 5 to 9 working days',
    icon: 'pi pi-send',
  },
]
