/**
 * Shop coupons (shop phase 2): discount codes for the Kedak Connect products shop. Ops staff
 * read, superusers write (`canEdit` on every payload); the API audits every write
 * (`coupon.created|updated|deleted`).
 *
 * Endpoints (shop phase 2 contract):
 *   GET    /ops/coupons?q&status&cursor&limit     -> { data: StaffCoupon[], next, canEdit, currency }
 *   POST   /ops/coupons                           CouponInput -> 201 StaffCoupon (409 coupon_exists, 422)
 *   GET    /ops/coupons/{code}                    -> StaffCoupon
 *   PATCH  /ops/coupons/{code}                    Partial<CouponInput> -> StaffCoupon
 *                                                 (422 /code or /kind coupon_in_use after the first use)
 *   DELETE /ops/coupons/{code}                    -> 204 (409 coupon_in_use: disable it instead)
 *   GET    /ops/coupons/{code}/redemptions?cursor -> { data: CouponRedemption[], next }
 */
import { del, get, patch, post } from '../../../services/http'
import type { CouponKind, Money } from '../../shop/types'
import type { Paged } from '../types'

export type CouponStatus = 'active' | 'scheduled' | 'expired' | 'disabled' | 'used-up'
export type RedemptionStatus = 'reserved' | 'redeemed' | 'released'

export interface CouponInput {
  code: string
  /** Internal note (≤ 200), never shown to customers. */
  description: string
  kind: CouponKind
  /** percent: 1–100. */
  percentOff?: number | null
  /** fixed: minor units of the store currency, 1..1_000_000. */
  amountOff?: number | null
  minSubtotalAmount?: number | null
  startsAt?: string | null
  endsAt?: string | null
  maxRedemptions?: number | null
  oncePerCustomer: boolean
  /** Empty = every product. */
  productSlugs: string[]
  isActive: boolean
}

/** CouponInput fields (amounts in minor units) plus Money copies for display. */
export interface StaffCoupon extends CouponInput {
  percentOff: number | null
  amountOff: number | null
  minSubtotalAmount: number | null
  startsAt: string | null
  endsAt: string | null
  maxRedemptions: number | null
  amountOffMoney: Money | null
  minSubtotalMoney: Money | null
  status: CouponStatus
  /** Reserved + redeemed. */
  uses: number
  redeemed: number
  canDelete: boolean
  canEdit: boolean
  createdAt: string
  updatedAt: string | null
  updatedBy: string | null
}

export interface CouponPage extends Paged<StaffCoupon> {
  canEdit: boolean
  currency: string
}

export interface CouponFilters {
  q?: string
  status?: CouponStatus
}

export interface CouponRedemption {
  orderId: string
  email: string
  discount: Money
  status: RedemptionStatus
  at: string
}

export const COUPON_LIMITS = {
  codeMin: 3,
  codeMax: 32,
  description: 200,
  amountMax: 1_000_000,
}
export const COUPON_CODE_RE = /^[A-Z0-9-]{3,32}$/

/** The fixed amount off as Money (the API's display copy, else built from minor units). */
export function couponAmountOff(coupon: StaffCoupon, currency: string): Money | null {
  if (coupon.amountOffMoney) return coupon.amountOffMoney
  return coupon.amountOff === null ? null : { amount: coupon.amountOff, currency }
}

export function couponMinSubtotal(coupon: StaffCoupon, currency: string): Money | null {
  if (coupon.minSubtotalMoney) return coupon.minSubtotalMoney
  return coupon.minSubtotalAmount === null ? null : { amount: coupon.minSubtotalAmount, currency }
}

function couponPath(code: string, suffix = ''): string {
  return `/ops/coupons/${encodeURIComponent(code)}${suffix}`
}

interface RawPage<T> {
  data: T[]
  next?: string | null
  nextCursor?: string | null
}

function clean(params: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    ),
  )
}

export async function findCoupons(
  query: CouponFilters & { limit: number; cursor: string | null },
): Promise<CouponPage> {
  const page = await get<RawPage<StaffCoupon> & { canEdit: boolean; currency: string }>(
    '/ops/coupons',
    clean({ q: query.q?.trim(), status: query.status, cursor: query.cursor, limit: query.limit }),
  )
  return {
    data: page.data,
    nextCursor: page.next ?? page.nextCursor ?? null,
    canEdit: page.canEdit === true,
    currency: page.currency,
  }
}

export function getCoupon(code: string): Promise<StaffCoupon> {
  return get<StaffCoupon>(couponPath(code))
}

export function createCoupon(input: CouponInput): Promise<StaffCoupon> {
  return post<StaffCoupon>('/ops/coupons', input)
}

export function updateCoupon(code: string, changes: Partial<CouponInput>): Promise<StaffCoupon> {
  return patch<StaffCoupon>(couponPath(code), changes)
}

export function deleteCoupon(code: string): Promise<void> {
  return del<void>(couponPath(code))
}

export async function findRedemptions(
  code: string,
  query: { limit: number; cursor: string | null },
): Promise<Paged<CouponRedemption>> {
  const page = await get<RawPage<CouponRedemption>>(
    couponPath(code, '/redemptions'),
    clean({ cursor: query.cursor, limit: query.limit }),
  )
  return { data: page.data, nextCursor: page.next ?? page.nextCursor ?? null }
}

/** A random code that is easy to read out (no 0/O, 1/I). */
export function generateCouponCode(length = 8): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint8Array(length)
  globalThis.crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join('')
}
