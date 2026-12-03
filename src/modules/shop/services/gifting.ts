/**
 * Gifting (shop phase 3): store gifting settings, Pro gift codes and redeeming them.
 *
 * Endpoints (shop phase 3 contract):
 *   GET  /gifting                  -> GiftingSettings (public, cached like /products)
 *   GET  /connect/gifts/{code}     -> GiftCodePreview (public, throttled; 404 unknown code)
 *   POST /connect/gifts/redeem     { code } -> GiftRedemption (signed in; 429 past 10/hour)
 *                                  422 code (= the /code field code): gift_not_found |
 *                                  gift_expired | gift_already_redeemed | gift_void
 *   GET  /connect/me/gifts         -> { data: MyGift[] } (signed in)
 *
 * Phase 4 (gift subscriptions): GET /gifting gains `offers`; previews and redemptions gain `plan`
 * and `seats` (a Team redemption also `teamId`; 409 gift_team_member for a member of another team);
 *   POST /orders/{id}/gift-email   -> Order: resend the recipient email of a paid digital
 *                                  order (owner or guest token; 409 resend_limit | gift_email_unavailable)
 */
import { get, post, problemFrom } from '../../../services/http'
import type { GiftCodePreview, GiftingSettings, GiftRedemption, MyGift, Order } from '../types'
import { accessHeaders } from './orderAccess'

export function getGiftingSettings(): Promise<GiftingSettings> {
  return get<GiftingSettings>('/gifting')
}

export function previewGiftCode(code: string, signal?: AbortSignal): Promise<GiftCodePreview> {
  return get<GiftCodePreview>(`/connect/gifts/${encodeURIComponent(code)}`, undefined, { signal })
}

export function redeemGiftCode(code: string): Promise<GiftRedemption> {
  return post<GiftRedemption>('/connect/gifts/redeem', { code })
}

export async function listMyGifts(): Promise<MyGift[]> {
  const result = await get<{ data: MyGift[] }>('/connect/me/gifts')
  return result.data
}

/**
 * Resends the recipient email of a paid digital gift order. The response is assumed to be the
 * updated Order; anything else (e.g. 204) gives null and the caller refetches the order.
 */
export async function resendGiftEmail(orderId: string): Promise<Order | null> {
  const result = await post<Order | null | undefined>(
    `/orders/${encodeURIComponent(orderId)}/gift-email`,
    undefined,
    { headers: accessHeaders(orderId) },
  )
  return result && typeof result === 'object' && 'id' in result ? result : null
}

export type GiftErrorCode =
  | 'gift_not_found'
  | 'gift_expired'
  | 'gift_already_redeemed'
  | 'gift_void'
  | 'gift_team_member'
  | (string & {})

/** Customer copy for the gift-subscription cart/order errors (phase 4). */
export const GIFT_ORDER_ERROR_COPY: Record<string, string> = {
  gift_offer_unavailable: 'This gift isn’t on sale any more. Choose another length or plan.',
  gift_seats_invalid: 'That number of seats isn’t available for this gift. Change the seats.',
  gift_subscription_alone: 'Buy a gift subscription on its own, from the Gift page.',
  mixed_cart: 'Buy a gift subscription on its own, from the Gift page.',
  resend_limit: 'You’ve resent this gift email the maximum number of times.',
  gift_email_unavailable:
    'This gift email can’t be resent: the order isn’t paid yet, or the code was already redeemed, expired or voided.',
}

/**
 * The gift error code behind a failed redeem: the problem's `code`, or the code of its `/code`
 * field error (the contract allows either). Empty when it isn't a gift error.
 */
export function giftErrorCode(error: unknown): GiftErrorCode {
  const problem = problemFrom(error)
  if (!problem) return ''
  if (problem.code.startsWith('gift_')) return problem.code
  const field = problem.errors?.find((item) => item.pointer === '/code')
  return field?.code ?? ''
}

export const GIFT_THROTTLED_COPY =
  'Too many attempts. For your security, please wait an hour before trying another code.'

/** Friendly copy for a failed preview or redeem, or '' to fall back to the API's message. */
export function giftErrorCopy(error: unknown): string {
  const status = (error as { cause?: { status?: number } } | null)?.cause?.status
  if (status === 429) return GIFT_THROTTLED_COPY
  return GIFT_ERROR_COPY[giftErrorCode(error)] ?? ''
}

/** Customer copy for each gift error (the API's message is used for anything else). */
export const GIFT_ERROR_COPY: Record<string, string> = {
  gift_not_found: 'We can’t find that gift code. Check it against your email or gift box.',
  gift_expired: 'This gift code has expired.',
  gift_already_redeemed: 'This gift code has already been redeemed.',
  gift_void: 'This gift code is no longer valid.',
  gift_team_member:
    'You’re a member of someone else’s team, so a Team gift can’t start on this account. Leave your current team first, or redeem with another account.',
}
