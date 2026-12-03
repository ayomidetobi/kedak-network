/**
 * Gifting (shop phase 3) for staff: store gifting settings and the Pro gift codes issued by paid
 * gift-bundle orders. Ops staff read, superusers write (`canEdit`); writes are audited by the API
 * (`store.gifting_updated`, `gift.voided`).
 *
 * Endpoints (shop phase 3 contract):
 *   GET  /ops/catalog/gifting                    -> StaffGiftingSettings
 *   PUT  /ops/catalog/gifting                    { giftingEnabled, giftCodeValidMonths } -> StaffGiftingSettings
 *   GET  /ops/gift-codes?q&status&cursor&limit   -> { data: StaffGiftCode[], next, canEdit }
 *   POST /ops/gift-codes/{code}/void             -> StaffGiftCode (admins; 409 gift_not_voidable
 *                                                unless `issued`). Production staff get 403.
 */
import { del, get, patch, post, put } from '../../../services/http'
import type { Money } from '../../shop/types'
import type { Paged } from '../types'

export interface StaffGiftingSettings {
  giftingEnabled: boolean
  /** 1–36: how long a new code stays redeemable. */
  giftCodeValidMonths: number
  canEdit: boolean
  updatedAt: string | null
}

export type GiftingSettingsInput = Pick<
  StaffGiftingSettings,
  'giftingEnabled' | 'giftCodeValidMonths'
>

export const GIFT_VALID_MONTHS = { min: 1, max: 36 }

/** Ops list statuses (`expired` = issued but past its expiry date). */
export type StaffGiftCodeStatus = 'issued' | 'redeemed' | 'void' | 'expired'

export interface StaffGiftCode {
  code: string
  orderId: string
  productName: string
  proMonths: number
  /** Phase 4 (assumed on this list): Team codes carry plan and seats; older codes are Pro. */
  plan?: 'pro' | 'team'
  seats?: number | null
  status: StaffGiftCodeStatus
  issuedAt: string
  expiresAt: string
  redeemedAt: string | null
  redeemedByEmail: string | null
}

export interface GiftCodePage extends Paged<StaffGiftCode> {
  canEdit: boolean
}

export interface GiftCodeFilters {
  q?: string
  status?: StaffGiftCodeStatus
}

export function getGiftingSettings(): Promise<StaffGiftingSettings> {
  return get<StaffGiftingSettings>('/ops/catalog/gifting')
}

export function updateGiftingSettings(input: GiftingSettingsInput): Promise<StaffGiftingSettings> {
  return put<StaffGiftingSettings>('/ops/catalog/gifting', input)
}

export async function findGiftCodes(
  query: GiftCodeFilters & { limit: number; cursor: string | null },
): Promise<GiftCodePage> {
  const params = Object.fromEntries(
    Object.entries({
      q: query.q?.trim(),
      status: query.status,
      cursor: query.cursor,
      limit: query.limit,
    }).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  )
  const page = await get<{
    data: StaffGiftCode[]
    next?: string | null
    nextCursor?: string | null
    canEdit?: boolean
  }>('/ops/gift-codes', params)
  return {
    data: page.data,
    nextCursor: page.next ?? page.nextCursor ?? null,
    canEdit: page.canEdit === true,
  }
}

export function voidGiftCode(code: string): Promise<StaffGiftCode> {
  return post<StaffGiftCode>(`/ops/gift-codes/${encodeURIComponent(code)}/void`)
}

// --- Gift subscription offers (shop phase 4) -----------------------------------------------------
//   GET    /ops/gift-offers          -> { data: StaffGiftOffer[], canEdit, currency }
//   POST   /ops/gift-offers          GiftOfferInput -> StaffGiftOffer (admins)
//   PATCH  /ops/gift-offers/{id}     Partial<GiftOfferInput> -> StaffGiftOffer (admins)
//   DELETE /ops/gift-offers/{id}     -> GiftOfferList (admins; 409 gift_offer_in_use once ordered)
// 409 gift_offer_exists (plan + months taken); 422 /isActive price_required; 422 /maxSeats.
// Audited gift_offer.created|updated|deleted.

export type GiftOfferPlan = 'pro' | 'team'

export interface StaffGiftOffer {
  id: number
  plan: GiftOfferPlan
  months: number
  price: Money
  /** Minor units of the store currency; for Team it is per seat. */
  priceAmount: number
  perSeat: boolean
  minSeats: number | null
  maxSeats: number | null
  isActive: boolean
  displayOrder: number
  orderCount: number
  canDelete: boolean
  updatedAt?: string | null
  updatedBy?: string | null
}

export interface GiftOfferInput {
  plan: GiftOfferPlan
  months: number
  priceAmount: number
  minSeats?: number | null
  maxSeats?: number | null
  isActive: boolean
  displayOrder: number
}

export interface GiftOfferList {
  data: StaffGiftOffer[]
  canEdit: boolean
  currency: string
}

export const GIFT_OFFER_LIMITS = { months: { min: 1, max: 36 }, seats: { min: 2, max: 50 } }

export function listGiftOffers(): Promise<GiftOfferList> {
  return get<GiftOfferList>('/ops/gift-offers')
}

export function createGiftOffer(input: GiftOfferInput): Promise<StaffGiftOffer> {
  return post<StaffGiftOffer>('/ops/gift-offers', input)
}

export function updateGiftOffer(
  id: number,
  input: Partial<GiftOfferInput>,
): Promise<StaffGiftOffer> {
  return patch<StaffGiftOffer>(`/ops/gift-offers/${id}`, input)
}

/** Answers the refreshed list. */
export function deleteGiftOffer(id: number): Promise<GiftOfferList> {
  return del<GiftOfferList>(`/ops/gift-offers/${id}`)
}

/** Staff copy for the offer error codes (the API's message is used for anything else). */
export const GIFT_OFFER_ERROR_COPY: Record<string, string> = {
  gift_offer_exists: 'There is already an offer for this plan and number of months.',
  gift_offer_in_use: 'This offer has been ordered, so it can’t be deleted. Deactivate it instead.',
}
