import { NotFoundError, NotSignedInError, ServiceError } from '../../services/errors'
import type { HttpFailure } from '../../services/http'
import { formatDate } from '../../utils/format'
import { formatMoney } from '../ops/format'
import type { Order, OrderStatus } from './types'

export { formatMoney }

// --- Countries ---------------------------------------------------------------------------------

/** ISO 3166-1 alpha-2 codes (names come from the browser, in English). */
const COUNTRY_CODES =
  'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW'.split(
    ' ',
  )

function regionNames(): Intl.DisplayNames | null {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' })
  } catch {
    return null
  }
}

const names = regionNames()

/** Delivery countries for the Select: `{ code: 'PT', name: 'Portugal' }`, sorted by name. */
export const COUNTRIES: { code: string; name: string }[] = COUNTRY_CODES.map((code) => ({
  code,
  name: names?.of(code) ?? code,
})).sort((a, b) => a.name.localeCompare(b.name))

export function countryName(code: string): string {
  return COUNTRIES.find((country) => country.code === code)?.name ?? code
}

// --- Order status ------------------------------------------------------------------------------

export type StatusTone = 'progress' | 'done' | 'attention' | 'cancelled'

interface StatusMeta {
  label: string
  tone: StatusTone
  icon: string
  headline: string
  description: string
}

/** Customer-facing status copy for shop (products) orders. */
export const ORDER_STATUS_META: Record<OrderStatus, StatusMeta> = {
  confirmed: {
    label: 'Order confirmed',
    tone: 'progress',
    icon: 'pi pi-check-square',
    headline: 'Order confirmed.',
    description: 'We have your order and will start making it shortly.',
  },
  'awaiting-card': {
    label: 'Order received',
    tone: 'progress',
    icon: 'pi pi-inbox',
    headline: 'Order received.',
    description: 'We have your order.',
  },
  'card-received': {
    label: 'In progress',
    tone: 'progress',
    icon: 'pi pi-inbox',
    headline: 'In progress.',
    description: 'Your order is being worked on.',
  },
  assessed: {
    label: 'In progress',
    tone: 'progress',
    icon: 'pi pi-search',
    headline: 'In progress.',
    description: 'Your order is being worked on.',
  },
  'in-production': {
    label: 'In production',
    tone: 'progress',
    icon: 'pi pi-cog',
    headline: 'In production.',
    description: 'Your items are being made and checked.',
  },
  dispatched: {
    label: 'Dispatched',
    tone: 'progress',
    icon: 'pi pi-truck',
    headline: 'On its way.',
    description: 'Your order is on its way to you with tracked delivery.',
  },
  delivered: {
    label: 'Delivered',
    tone: 'done',
    icon: 'pi pi-check-circle',
    headline: 'Delivered.',
    description: 'Your order has been delivered.',
  },
  cancelled: {
    label: 'Cancelled',
    tone: 'cancelled',
    icon: 'pi pi-times-circle',
    headline: 'Order cancelled.',
    description: 'This order has been cancelled.',
  },
  'refund-requested': {
    label: 'Refund requested',
    tone: 'attention',
    icon: 'pi pi-replay',
    headline: 'Refund requested.',
    description: 'We’ve received your refund request and will email you the next steps.',
  },
  refunded: {
    label: 'Refunded',
    tone: 'done',
    icon: 'pi pi-wallet',
    headline: 'Refunded.',
    description: 'Your refund has been issued to your original payment method.',
  },
}

export function statusMeta(status: string): StatusMeta {
  return (
    ORDER_STATUS_META[status as OrderStatus] ?? {
      label: status,
      tone: 'progress',
      icon: 'pi pi-circle',
      headline: 'Your order.',
      description: '',
    }
  )
}

export interface TimelineStep {
  title: string
  detail: string
  state: 'done' | 'current' | 'upcoming'
}

const PRODUCT_STEPS: { status: OrderStatus; title: string; detail: string }[] = [
  { status: 'confirmed', title: 'Order confirmed', detail: 'We have your order' },
  { status: 'in-production', title: 'In production', detail: 'Made and checked' },
  { status: 'dispatched', title: 'Dispatched', detail: 'Tracked delivery' },
  { status: 'delivered', title: 'Delivered', detail: 'Enjoy it' },
]

export const TIMELINE_STEPS = PRODUCT_STEPS.length

/** Steps for the order page: fulfilment, or the cancellation / refund journey. */
export function orderTimeline(order: Order): TimelineStep[] {
  const money = formatMoney(order.refund?.amount ?? order.total)
  const noPayment = order.payment.status === 'not-collected'

  if (order.status === 'cancelled') {
    return [
      {
        title: 'Order cancelled',
        detail: order.cancellation ? formatDate(order.cancellation.cancelledAt) : '',
        state: 'done',
      },
      {
        title: 'Refund issued',
        detail: noPayment
          ? 'No payment was taken for this order, so there’s nothing to refund'
          : `${money} to your original payment method`,
        state: order.refund?.state === 'completed' || noPayment ? 'done' : 'current',
      },
    ]
  }

  if (order.status === 'refund-requested' || order.status === 'refunded') {
    const refunded = order.status === 'refunded'
    return [
      {
        title: 'Delivered',
        detail: order.deliveredAt ? formatDate(order.deliveredAt) : '',
        state: 'done',
      },
      {
        title: 'Refund requested',
        detail: order.refund ? formatDate(order.refund.requestedAt) : '',
        state: 'done',
      },
      {
        title: 'Refund issued',
        detail: `Up to ${money} to your original payment method`,
        state: refunded ? 'done' : 'current',
      },
    ]
  }

  if (isDigital(order)) return digitalTimeline(order)

  // Conversion-only statuses never apply to shop orders; treat them as "in production".
  const status = ['awaiting-card'].includes(order.status)
    ? 'confirmed'
    : ['card-received', 'assessed'].includes(order.status)
      ? 'in-production'
      : order.status
  const current = PRODUCT_STEPS.findIndex((step) => step.status === status)
  return PRODUCT_STEPS.map((step, index) => ({
    title: step.title,
    detail:
      step.status === 'dispatched' && order.trackingNumber
        ? `Tracking ${order.trackingNumber}`
        : step.status === 'delivered' && order.deliveredAt
          ? formatDate(order.deliveredAt)
          : step.detail,
    state:
      order.status === 'delivered' || index < current
        ? 'done'
        : index === current
          ? 'current'
          : 'upcoming',
  }))
}

// --- Digital orders: gift subscriptions (phase 4) -----------------------------------------------

/** A gift subscription order: nothing ships, the gift is emailed on payment. */
export function isDigital(order: Order | null | undefined): boolean {
  return order?.fulfilment === 'digital'
}

/** Paid → Gift emailed (digital orders go confirmed → delivered on payment). */
function digitalTimeline(order: Order): TimelineStep[] {
  const paid = order.payment.status !== 'not-collected'
  const emailed = paid && (order.status === 'delivered' || Boolean(order.gift?.emailSentAt))
  const to = order.gift?.recipientEmail || order.gift?.recipientName || 'them'
  return [
    {
      title: 'Paid',
      detail: paid ? 'Payment received' : 'Waiting for your payment',
      state: paid ? 'done' : 'current',
    },
    {
      title: 'Gift emailed',
      detail: emailed
        ? `Sent to ${to}${order.gift?.emailSentAt ? ` on ${formatDate(order.gift.emailSentAt)}` : ''}`
        : `We email it to ${to} once it’s paid`,
      state: emailed ? 'done' : paid ? 'current' : 'upcoming',
    },
  ]
}

/** Headline and description for a digital order (instead of the shipping copy). */
export function orderHeadline(order: Order): { headline: string; description: string } {
  const meta = statusMeta(order.status)
  if (!isDigital(order)) return meta
  const name = order.gift?.recipientName || 'them'
  if (order.status === 'delivered')
    return {
      headline: 'Gift sent.',
      description: `We emailed your gift to ${name}. It starts the day they redeem it.`,
    }
  if (order.status === 'confirmed')
    return {
      headline: order.payment.status === 'paid' ? 'Sending your gift.' : 'Waiting for payment.',
      description:
        order.payment.status === 'paid'
          ? `We’re emailing your gift to ${name}.`
          : `We email your gift to ${name} as soon as it’s paid.`,
    }
  return meta
}

/** How many more times the buyer may resend the gift email (`gift.resendsLeft`). */
export function resendsLeft(order: Order | null | undefined, limit: number): number {
  const gift = order?.gift
  if (!gift) return limit
  if (typeof gift.resendsLeft === 'number') return Math.max(0, gift.resendsLeft)
  return Math.max(0, limit - (gift.emailResends ?? 0))
}

/** "Paid with Stripe", "Not paid yet"... */
export function paymentLabel(order: Order, providerName: (id: string) => string): string {
  const via = order.payment.provider ? providerName(order.payment.provider) : ''
  switch (order.payment.status) {
    case 'paid':
      return via ? `Paid with ${via}` : 'Paid'
    case 'refunded':
      return 'Refunded in full'
    case 'partially-refunded':
      return 'Partly refunded'
    default:
      return 'Not paid yet'
  }
}

/**
 * The viewer may not see this order (not the owner, wrong or expired guest token): show the
 * reference + email lookup instead of an error.
 */
export function isNoOrderAccess(error: unknown): boolean {
  if (error instanceof NotFoundError || error instanceof NotSignedInError) return true
  if (!(error instanceof ServiceError)) return false
  const status = (error as { cause?: HttpFailure }).cause?.status
  return status === 403 || error.code === 'order_access_token_invalid'
}

/** Gift-bundle Pro codes to show: the API only sends them once the order is paid. */
export function visibleGiftCodes(order: Order | null | undefined) {
  if (!order?.giftCodes?.length || order.payment.status === 'not-collected') return []
  return order.giftCodes
}

/** An unpaid order that can still be paid (the API keeps it 30 days). */
export function canPay(order: Order): boolean {
  return order.payment.status === 'not-collected' && order.status === 'confirmed'
}
