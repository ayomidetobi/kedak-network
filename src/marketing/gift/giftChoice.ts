import type { GiftPlan } from '../../modules/shop/types'

/**
 * The gift subscription being bought (Gift page chooser -> /gift/checkout), kept for this tab in
 * sessionStorage so it survives a reload, the trip to the payment page and coming back to change
 * it. Cleared once the order is paid.
 */
export interface GiftChoice {
  plan: GiftPlan
  offerId: number
  /** Team only. */
  seats: number | null
  recipientName: string
  recipientEmail: string
  message: string
}

export const GIFT_CHOICE_KEY = 'kedak-gift-subscription-choice'

export function loadGiftChoice(): GiftChoice | null {
  try {
    const raw = sessionStorage.getItem(GIFT_CHOICE_KEY)
    if (!raw) return null
    const saved = JSON.parse(raw) as Partial<GiftChoice> | null
    if (!saved || (saved.plan !== 'pro' && saved.plan !== 'team')) return null
    if (typeof saved.offerId !== 'number') return null
    return {
      plan: saved.plan,
      offerId: saved.offerId,
      seats: typeof saved.seats === 'number' ? saved.seats : null,
      recipientName: typeof saved.recipientName === 'string' ? saved.recipientName : '',
      recipientEmail: typeof saved.recipientEmail === 'string' ? saved.recipientEmail : '',
      message: typeof saved.message === 'string' ? saved.message : '',
    }
  } catch {
    return null
  }
}

export function saveGiftChoice(choice: GiftChoice) {
  try {
    sessionStorage.setItem(GIFT_CHOICE_KEY, JSON.stringify(choice))
  } catch {
    // Storage blocked: the choice lives for this page only.
  }
}

export function clearGiftChoice() {
  try {
    sessionStorage.removeItem(GIFT_CHOICE_KEY)
  } catch {
    // Nothing to clear.
  }
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
