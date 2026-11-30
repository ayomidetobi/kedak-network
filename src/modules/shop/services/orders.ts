/**
 * Shop orders for customers: signed-in owners use their session cookie, guests the order access
 * token (orderAccess.ts) returned when placing the order or after a lookup.
 *
 * Endpoints:
 *   POST /orders                       Idempotency-Key       -> PlacedOrder { order, orderAccessToken }
 *   POST /orders/lookup                { reference, email }  -> OrderAccessGrant
 *   GET  /orders/{id}                  -> Order               401/403/404 when not the owner
 *   GET  /orders/{id}/eligibility      -> OrderEligibility
 *   POST /orders/{id}/cancellation     { reason, details }, Idempotency-Key -> Order
 *   GET  /account/orders?flow=products -> OrderSummaryPage (signed in)
 */
import { get, post } from '../../../services/http'
import type {
  CancelReason,
  Order,
  OrderAccessGrant,
  OrderEligibility,
  OrderSummaryPage,
  PlacedOrder,
  PlaceOrderRequest,
} from '../types'
import { accessHeaders, rememberOrderAccess } from './orderAccess'

function orderPath(orderId: string, suffix = ''): string {
  return `/orders/${encodeURIComponent(orderId)}${suffix}`
}

/** One key per submission attempt: a retry with the same key can't create a second order. */
export function newIdempotencyKey(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0
    return (char === 'x' ? random : (random & 0x3) | 0x8).toString(16)
  })
}

export async function placeOrder(payload: PlaceOrderRequest, idempotencyKey: string) {
  const placed = await post<PlacedOrder>('/orders', payload, {
    headers: { 'Idempotency-Key': idempotencyKey },
  })
  rememberOrderAccess(placed.order.id, placed.orderAccessToken)
  return placed.order
}

export async function lookupOrder(reference: string, email: string): Promise<Order> {
  const grant = await post<OrderAccessGrant>('/orders/lookup', {
    reference: reference.trim(),
    email: email.trim(),
  })
  rememberOrderAccess(grant.order.id, grant.orderAccessToken, grant.expiresAt)
  return grant.order
}

export function getOrder(orderId: string, signal?: AbortSignal): Promise<Order> {
  return get<Order>(orderPath(orderId), undefined, { headers: accessHeaders(orderId), signal })
}

export function getOrderEligibility(
  orderId: string,
  signal?: AbortSignal,
): Promise<OrderEligibility> {
  return get<OrderEligibility>(orderPath(orderId, '/eligibility'), undefined, {
    headers: accessHeaders(orderId),
    signal,
  })
}

export function cancelOrder(
  orderId: string,
  input: { reason: CancelReason; details: string },
  idempotencyKey: string,
): Promise<Order> {
  return post<Order>(orderPath(orderId, '/cancellation'), input, {
    headers: { ...accessHeaders(orderId), 'Idempotency-Key': idempotencyKey },
  })
}

/**
 * The signed-in customer's shop orders. Asks for `flow=products` and keeps `flow === products`
 * client-side, so card conversion orders never show here even if the API ignores the filter.
 */
export async function listMyShopOrders(cursor?: string | null): Promise<OrderSummaryPage> {
  const page = await get<OrderSummaryPage>('/account/orders', {
    limit: 20,
    cursor: cursor ?? undefined,
    flow: 'products',
  })
  return { ...page, data: page.data.filter((order) => order.flow === 'products') }
}
