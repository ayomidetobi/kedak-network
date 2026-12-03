/**
 * Gift codes (shop phase 3): `KDG-XXXX-XXXX`, letters and digits without the look-alikes I, O, 0
 * and 1. The API also accepts lower case and codes without dashes; we always send this form.
 */
export const GIFT_CODE_PATTERN = /^KDG-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/

const PREFIX = 'KDG'

/**
 * What the visitor typed or pasted -> the code as it should read, for formatting while typing:
 * "kdg ab23cd45" -> "KDG-AB23-CD45", "ab23" -> "KDG-AB23". "K" and "KD" stay as typed (they may
 * be the start of the prefix) and deleting back into the prefix doesn't re-add it.
 */
export function normaliseGiftCode(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (!clean) return ''
  if (PREFIX.startsWith(clean)) return clean
  const body = (clean.startsWith(PREFIX) ? clean.slice(PREFIX.length) : clean).slice(0, 8)
  if (!body) return clean
  return `${PREFIX}-${body.slice(0, 4)}${body.length > 4 ? `-${body.slice(4)}` : ''}`
}

export function isGiftCode(value: string): boolean {
  return GIFT_CODE_PATTERN.test(value)
}

/** "12 months of Pro", "1 month of Pro". */
export function proMonthsLabel(months: number, product = 'Pro'): string {
  return `${months} month${months === 1 ? '' : 's'} of ${product}`
}

// --- Gift subscriptions (shop phase 4) ---------------------------------------------------------

export type GiftPlanId = 'pro' | 'team'

export const PLAN_NAMES: Record<GiftPlanId, string> = {
  pro: 'Kedak Connect Pro',
  team: 'Kedak Connect Team',
}

export function planName(plan: GiftPlanId | null | undefined): string {
  return PLAN_NAMES[plan ?? 'pro'] ?? PLAN_NAMES.pro
}

export function monthsLabel(months: number): string {
  return `${months} month${months === 1 ? '' : 's'}`
}

export function seatsLabel(seats: number): string {
  return `${seats} seat${seats === 1 ? '' : 's'}`
}

/** "12 months of Kedak Connect Team · 5 seats", "6 months of Kedak Connect Pro". */
export function giftPlanLabel(
  plan: GiftPlanId | null | undefined,
  months: number,
  seats?: number | null,
): string {
  const base = proMonthsLabel(months, planName(plan))
  return plan === 'team' && seats ? `${base} · ${seatsLabel(seats)}` : base
}
