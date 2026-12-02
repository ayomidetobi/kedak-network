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
import { get, post, put } from '../../../services/http'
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
