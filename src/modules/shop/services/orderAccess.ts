/**
 * Guest order access (`X-Order-Access-Token`) and what must survive the trip to the payment
 * provider's hosted page (a full page navigation that wipes in-memory state).
 *
 * - Tokens live in memory only: never in localStorage, logs or URLs. A reload forgets them and
 *   the guest verifies again with the order reference and email (POST /orders/lookup).
 * - Just before redirecting to Stripe/Paystack, a guest's token and the pending checkout (order
 *   reference + a signature of what was ordered) go to sessionStorage (this tab only). They are
 *   read back, once, when the customer returns to /shop/checkout/return.
 */
import { shallowReactive } from 'vue'

interface Grant {
  token: string
  expiresAt: number | null
}

const grants = shallowReactive(new Map<string, Grant>())

/** " kd-2051 " -> "KD-2051". */
export function normaliseReference(reference: string): string {
  return reference.trim().toUpperCase().replace(/\s+/g, '')
}

export function rememberOrderAccess(reference: string, token: string, expiresAt?: string | null) {
  grants.set(normaliseReference(reference), {
    token,
    expiresAt: expiresAt ? Date.parse(expiresAt) : null,
  })
}

export function orderAccessToken(reference: string): string | null {
  const key = normaliseReference(reference)
  const grant = grants.get(key)
  if (!grant) return null
  if (grant.expiresAt !== null && grant.expiresAt <= Date.now()) {
    grants.delete(key)
    return null
  }
  return grant.token
}

export function hasOrderAccess(reference: string): boolean {
  return orderAccessToken(reference) !== null
}

export function forgetOrderAccess(reference: string) {
  grants.delete(normaliseReference(reference))
}

/** Headers for an order request: the guest token when this tab holds one (owners use cookies). */
export function accessHeaders(reference: string): Record<string, string> {
  const token = orderAccessToken(reference)
  return token ? { 'X-Order-Access-Token': token } : {}
}

// --- Across the payment redirect --------------------------------------------------------------

const HANDOFF_KEY = 'kedak-shop-payment-handoff'

export interface PaymentHandoff {
  orderId: string
  /** Guest token (absent for signed-in owners). */
  token?: string
  /** JSON of the order request without the quote token: an unchanged checkout reuses the order. */
  signature: string
}

function readHandoff(): PaymentHandoff | null {
  try {
    const raw = sessionStorage.getItem(HANDOFF_KEY)
    if (!raw) return null
    const saved = JSON.parse(raw) as PaymentHandoff
    return typeof saved?.orderId === 'string' ? saved : null
  } catch {
    return null
  }
}

/** Saves the order (and a guest's token) just before redirecting to the provider. */
export function stashForPaymentRedirect(orderId: string, signature: string) {
  const token = orderAccessToken(orderId) ?? undefined
  try {
    sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({ orderId, token, signature }))
  } catch {
    // Storage blocked: the guest verifies with reference + email after paying.
  }
}

/**
 * Back from the provider: puts the guest token back in memory. The handoff itself stays until
 * the payment is confirmed (`clearPaymentHandoff`) so an unchanged checkout can reuse the order.
 */
export function restoreAfterPaymentRedirect(orderId: string) {
  const saved = readHandoff()
  if (saved && normaliseReference(saved.orderId) === normaliseReference(orderId) && saved.token) {
    rememberOrderAccess(orderId, saved.token)
  }
}

/** The unpaid order saved for this tab, when it matches `signature` (same cart and details). */
export function pendingOrderFor(signature: string): string | null {
  const saved = readHandoff()
  if (!saved || saved.signature !== signature) return null
  if (saved.token && !hasOrderAccess(saved.orderId)) rememberOrderAccess(saved.orderId, saved.token)
  return saved.orderId
}

export function pendingOrderId(): string | null {
  return readHandoff()?.orderId ?? null
}

export function clearPaymentHandoff() {
  try {
    sessionStorage.removeItem(HANDOFF_KEY)
  } catch {
    // Nothing to clear.
  }
}
