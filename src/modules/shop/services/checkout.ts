/**
 * Cart, logo uploads, delivery quote and payments for the shop (same endpoints as the card
 * storefront; Connect only sends product items).
 *
 * Endpoints (shop phase 1 contract + documented shop additions):
 *   POST /cart/validate                    { items, couponCode?, email? } -> CartValidationResult
 *                                          (discount, coupon, couponIssue: shop phase 2)
 *   POST /uploads/artwork                  multipart { file }   -> UploadedLogo (png/jpeg/webp, 5 MB)
 *   POST /shipping/quote                   { deliveryAddress }  -> ShippingQuote
 *   GET  /payments/providers?amount=       -> { data: AvailablePaymentProvider[] }
 *   POST /orders/{id}/payments             { provider }         -> CheckoutStart (hosted page URL)
 *   POST /orders/{id}/payments/confirm     -> Order (asks the provider server-side)
 */
import { get, post } from '../../../services/http'
import type {
  AvailablePaymentProvider,
  CartValidationResult,
  CheckoutStart,
  DeliveryAddress,
  Order,
  ProductCartItemInput,
  ShippingQuote,
  UploadedLogo,
} from '../types'
import { accessHeaders } from './orderAccess'

export const LOGO_MAX_BYTES = 5 * 1024 * 1024
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const UPLOAD_TIMEOUT_MS = 60_000

/** Optional coupon fields for POST /cart/validate. `email` lets it check "once per customer". */
export interface CartCouponInput {
  couponCode?: string | null
  email?: string | null
}

export function validateCart(
  items: ProductCartItemInput[],
  coupon: CartCouponInput = {},
  signal?: AbortSignal,
): Promise<CartValidationResult> {
  const body: { items: ProductCartItemInput[]; couponCode?: string; email?: string } = { items }
  if (coupon.couponCode) {
    body.couponCode = coupon.couponCode
    if (coupon.email) body.email = coupon.email
  }
  return post<CartValidationResult>('/cart/validate', body, { signal })
}

/** The logo for a `name-logo` product. The browser sets the multipart boundary itself. */
export function uploadLogo(file: File): Promise<UploadedLogo> {
  const form = new FormData()
  form.append('file', file, file.name)
  return post<UploadedLogo>('/uploads/artwork', form, { timeout: UPLOAD_TIMEOUT_MS })
}

export function quoteShipping(
  deliveryAddress: DeliveryAddress,
  signal?: AbortSignal,
): Promise<ShippingQuote> {
  return post<ShippingQuote>('/shipping/quote', { deliveryAddress }, { signal })
}

export async function listPaymentProviders(
  amount?: number | null,
  signal?: AbortSignal,
): Promise<AvailablePaymentProvider[]> {
  const result = await get<{ data: AvailablePaymentProvider[] }>(
    '/payments/providers',
    amount ? { amount } : undefined,
    { signal },
  )
  return result.data
}

export function startPayment(orderId: string, provider: string): Promise<CheckoutStart> {
  return post<CheckoutStart>(
    `/orders/${encodeURIComponent(orderId)}/payments`,
    { provider },
    { headers: accessHeaders(orderId) },
  )
}

export function confirmPayment(orderId: string): Promise<Order> {
  return post<Order>(`/orders/${encodeURIComponent(orderId)}/payments/confirm`, undefined, {
    headers: accessHeaders(orderId),
  })
}

/** Presentation copy for the providers the API lists. */
export const PROVIDER_COPY: Record<string, { name: string; tagline: string }> = {
  stripe: { name: 'Stripe', tagline: 'Card, Apple Pay or Google Pay' },
  paystack: { name: 'Paystack', tagline: 'Card, bank transfer or USSD' },
}

export function providerName(id: string | null | undefined): string {
  if (!id) return ''
  return PROVIDER_COPY[id]?.name ?? id.charAt(0).toUpperCase() + id.slice(1)
}
