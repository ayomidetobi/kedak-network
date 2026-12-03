/**
 * Kedak shop (phase 1: ready-made products) — API shapes. Contract: the shop phase 1 contract
 * shared with kedak-bank-api (Product, cart union, orders with `flow`, ops catalogue). Connect
 * only ever sends PRODUCT cart items; card conversion is sold on the card storefront, never here.
 */

/** Money in minor units of `currency` (ISO 4217). `formatted` when the API adds it. */
export interface Money {
  amount: number
  currency: string
  formatted?: string
}

export type PersonalisationType = 'none' | 'name-logo' | 'profile'

export interface ProductImage {
  id: number
  url: string
  alt: string
}

/** GET /products, GET /products/{slug} (published only). */
export interface Product {
  slug: string
  name: string
  summary: string
  description: string
  included: string[]
  price: Money
  inStock: boolean
  personalisation: PersonalisationType
  images: ProductImage[]
  /** Gifting (phase 3): months of Kedak Connect Pro included; > 0 = a gift bundle. */
  proMonths: number
}

/** `name-logo`: at least one of the two. `name` ≤ 22 characters (printed / engraved). */
export interface NameLogoPersonalisation {
  name?: string
  logoUploadId?: string
}

/** `profile`: printed on the profile card. `profileUrl` must be https. */
export interface ProfilePersonalisation {
  fullName: string
  jobTitle?: string
  company?: string
  profileUrl?: string
}

export type Personalisation = NameLogoPersonalisation | ProfilePersonalisation

/** Cart item sent to POST /cart/validate and POST /orders (product items only). */
export interface ProductCartItemInput {
  product: string
  quantity: number
  personalisation: Personalisation | null
}

/**
 * Gift subscription cart item (shop phase 4): an admin-priced offer for Kedak Connect Pro or Team.
 * `seats` only for Team (min..max of the offer). Always quantity 1, alone in its cart.
 */
export interface GiftSubscriptionCartItemInput {
  giftSubscription: { offer: number; seats?: number }
  quantity: 1
}

/** Any item Connect sends to POST /cart/validate and POST /orders. */
export type CartItemInput = ProductCartItemInput | GiftSubscriptionCartItemInput

export type CartIssueCode =
  | 'product_unavailable'
  | 'personalisation_required'
  | 'mixed_cart'
  | 'gift_offer_unavailable'
  | 'gift_seats_invalid'
  | 'gift_subscription_alone'
  | (string & {})

export interface CartIssue {
  code: CartIssueCode
  message: string
}

export interface CartValidationItem {
  index: number
  finish: null
  product?: string
  /** Gift subscription lines (phase 4). */
  giftSubscription?: {
    offer: number
    plan: GiftPlan
    months: number
    seats: number | null
  } | null
  name?: string
  quantity: number
  unitPrice: Money
  lineTotal?: Money
  issues: CartIssue[]
}

// --- Coupons (shop phase 2) -------------------------------------------------------------------

/** Why a code sent to POST /cart/validate can't apply. Informational: it never blocks checkout. */
export type CouponIssueCode =
  | 'coupon_not_found'
  | 'coupon_inactive'
  | 'coupon_not_started'
  | 'coupon_expired'
  | 'coupon_used_up'
  | 'coupon_already_used'
  | 'coupon_min_subtotal'
  | 'coupon_not_applicable'
  | (string & {})

export interface CouponIssue {
  code: CouponIssueCode
  message: string
}

export type CouponKind = 'percent' | 'fixed'

/** The coupon applied to a cart. `productSlugs` empty = every product line is discounted. */
export interface AppliedCoupon {
  code: string
  kind: CouponKind
  percentOff: number | null
  amountOff: Money | null
  discount: Money
  productSlugs: string[]
}

export interface CartValidationResult {
  canCheckout: boolean
  subtotal: Money
  /** Phase 2: 0 when no coupon applies (older APIs leave it out). */
  discount?: Money
  delivery: Money
  /** subtotal − discount + delivery. */
  total: Money
  items: CartValidationItem[]
  coupon?: AppliedCoupon | null
  /** A code was sent but can't apply. */
  couponIssue?: CouponIssue | null
}

/** The logo a customer uploaded (POST /uploads/artwork). `url` is signed and short-lived. */
export interface UploadedLogo {
  id: string
  name: string
  size: number
  type: string
  url: string
}

// --- Checkout ----------------------------------------------------------------------------------

export interface Phone {
  /** ISO 3166-1 alpha-2 calling region. */
  countryCode: string
  number: string
}

export interface ContactDetails {
  email: string
  fullName: string
  /** Required for shipped orders (the courier); optional for a digital gift subscription. */
  phone?: Phone
}

export interface DeliveryAddress {
  address: string
  city: string
  postcode: string
  country: string
  /** ISO 3166-1 alpha-2; live shipping rates need it. */
  countryCode: string
}

/** POST /orders. `acknowledgement` is only for card conversions, so it is never sent here. */
export interface PlaceOrderRequest {
  contact: ContactDetails
  /** Optional (and ignored) for a digital gift-subscription order (phase 4). */
  deliveryAddress?: DeliveryAddress
  items: CartItemInput[]
  /** quoteToken from POST /shipping/quote. */
  shippingQuote?: string
  /** 422 pointer /couponCode (code = the CouponIssue) when it can't apply at placement. */
  couponCode?: string
  /** Gifting (phase 3): deliveryAddress is then the recipient's. 422 /gift gifting_disabled. */
  gift?: GiftDetails
}

export interface ShippingQuote {
  delivery: Money
  source: 'live' | 'flat'
  carrier: string | null
  service: string | null
  estimatedDays: number | null
  quoteToken: string | null
}

export type PaymentProviderId = 'stripe' | 'paystack' | (string & {})

export interface AvailablePaymentProvider {
  id: PaymentProviderId
  name: string
  currency: string
  estimate: { amount: number; currency: string } | null
}

export interface CheckoutStart {
  provider: string
  checkoutUrl: string
  expiresAt: string | null
  charged: { amount: number; currency: string }
  exchangeRate: string
  total: Money
}

// --- Orders ------------------------------------------------------------------------------------

export type OrderFlow = 'conversion' | 'products'

/**
 * Products flow: confirmed → in-production → dispatched → delivered; cancelled while confirmed;
 * refund-requested → refunded after delivery. Conversion statuses can appear on other orders.
 */
export type OrderStatus =
  | 'confirmed'
  | 'awaiting-card'
  | 'card-received'
  | 'assessed'
  | 'in-production'
  | 'dispatched'
  | 'delivered'
  | 'cancelled'
  | 'refund-requested'
  | 'refunded'

export type PaymentStatus = 'not-collected' | 'paid' | 'refunded' | 'partially-refunded'
export type RefundState = 'pending' | 'requested' | 'approved' | 'completed' | 'declined'

/** Personalisation snapshot on a product line (`logo` once the order claimed the upload). */
export interface LinePersonalisation {
  name?: string
  logoUploadId?: string
  fullName?: string
  jobTitle?: string
  company?: string
  profileUrl?: string
  /** Staff and owners: the claimed logo with a signed download URL. */
  logo?: { id?: string; name?: string; size?: number; type?: string; url?: string } | null
}

export interface OrderLine {
  finish: string | null
  quantity: number
  unitPrice: Money
  /** Product lines. */
  product?: string | null
  productName?: string | null
  /** Product lines: how to read `personalisation` (null for none). */
  personalisationType?: PersonalisationType | null
  personalisation?: LinePersonalisation | null
  /** Gift subscription lines (phase 4); `productName` reads "Kedak Connect Team · 12 months · 5 seats". */
  giftSubscription?: { plan: GiftPlan; months: number; seats: number | null } | null
  /** Conversion lines (not sold here, shown generically if ever present). */
  designName?: string
  holderName?: string
}

export interface OrderCancellation {
  reason: string
  details: string
  cancelledAt: string
  returnOriginalCard?: boolean
}

export interface OrderRefund {
  amount: Money
  state: RefundState
  reason: string
  details: string
  requestedAt: string
  decisionNote?: string
}

/** Phase 4: `digital` when the only line is a gift subscription (no delivery, emailed). */
export type OrderFulfilment = 'shipped' | 'digital'

export interface Order {
  id: string
  flow?: OrderFlow
  fulfilment?: OrderFulfilment
  email: string
  customerName: string
  placedAt: string
  deliveredAt?: string | null
  refundDeadline?: string | null
  status: OrderStatus
  lines: OrderLine[]
  subtotal: Money
  /** Coupon discount (phase 2); total = subtotal − discount + delivery. */
  discount?: Money
  couponCode?: string | null
  delivery: Money
  total: Money
  payment: { status: PaymentStatus; provider?: string | null }
  cancellation?: OrderCancellation
  refund?: OrderRefund
  /** Gifting (phase 3, owner + staff only). */
  gift?: GiftDetails | null
  /** Gifting (phase 3): Pro codes of gift-bundle lines; [] until the order is paid. */
  giftCodes?: OrderGiftCode[]
  /** Assumed addition: the carrier tracking number once dispatched (customer view). */
  trackingNumber?: string | null
  trackingUrl?: string | null
}

export interface OrderSummary {
  id: string
  flow?: OrderFlow
  placedAt: string
  status: OrderStatus
  total: Money
  discount?: Money
  couponCode?: string | null
  itemsSummary: string
  /** Ops list (when the API adds them). */
  customerName?: string
  email?: string
}

export interface OrderSummaryPage {
  data: OrderSummary[]
  nextCursor: string | null
  total?: number
}

export interface PlacedOrder {
  order: Order
  orderAccessToken: string
}

export interface OrderAccessGrant {
  order: Order
  orderAccessToken: string
  expiresAt: string
}

export interface Eligibility {
  allowed: boolean
  message: string
}

export interface OrderEligibility {
  cancellation: Eligibility
  refund: Eligibility
  refundDeadline: string | null
}

export const CANCEL_REASONS = [
  'I changed my mind',
  'I ordered by mistake',
  'It’s taking too long',
  'Something else',
] as const
export type CancelReason = (typeof CANCEL_REASONS)[number]
export const REASON_NEEDING_DETAILS: CancelReason = 'Something else'

// --- Gifting (shop phase 3) --------------------------------------------------------------------

/**
 * The gift option at checkout (recipientName 1–150, message ≤ 300, hidePrices defaults to true);
 * also the order's `gift` block (null when the order isn't a gift).
 */
export interface GiftDetails {
  recipientName: string
  recipientEmail?: string | null
  message?: string | null
  hidePrices: boolean
  /** Digital gifts (phase 4): when the recipient email went out, resends used and left (max 3). */
  emailSentAt?: string | null
  emailResends?: number
  resendsLeft?: number
}

export type GiftCodeStatus = 'issued' | 'redeemed' | 'void' | 'expired'

/** A gift code on the buyer's order (Pro bundles; phase 4 also gift subscriptions). */
export interface OrderGiftCode {
  code: string
  proMonths: number
  plan?: GiftPlan
  seats?: number | null
  status: GiftCodeStatus
  expiresAt: string
}

/** GET /gifting (public, cached). */
export interface GiftingSettings {
  giftingEnabled: boolean
  giftCodeValidMonths: number
  currency: string
  /** Phase 4: active gift subscription offers, in display order (absent on older APIs). */
  offers?: GiftOffer[]
}

/** GET /connect/gifts/{code} (public): what a code is, before sign-in. */
export interface GiftCodePreview {
  code: string
  /** Months of the plan (Pro or Team). */
  proMonths: number
  /** Phase 4 (older codes are Pro). */
  plan?: GiftPlan
  seats?: number | null
  status: GiftCodeStatus
  expiresAt: string
}

/** POST /connect/gifts/redeem. */
export interface GiftRedemption {
  code: string
  proMonths: number
  proStartsAt: string
  proEndsAt: string
  plan: GiftPlan
  /** Team codes (phase 4). */
  seats?: number | null
  teamId?: number | string | null
  /** Assumed: the team's name, when the API includes it. */
  teamName?: string | null
}

/** GET /connect/me/gifts: the signed-in user's redeemed gifts. */
export interface MyGift {
  code: string
  proMonths: number
  plan?: GiftPlan
  seats?: number | null
  proStartsAt: string
  proEndsAt: string
}

export const GIFT_LIMITS = { recipientName: 150, message: 300 }

// --- Gift subscriptions (shop phase 4) -----------------------------------------------------------

export type GiftPlan = 'pro' | 'team'

/** An active gift subscription offer (GET /gifting `offers`). Team prices are per seat. */
export interface GiftOffer {
  id: number
  plan: GiftPlan
  months: number
  price: Money
  perSeat: boolean
  minSeats: number | null
  maxSeats: number | null
}

export const GIFT_RESEND_LIMIT = 3
