import type { CouponStatus, RedemptionStatus } from '../services/coupons'
import type { StaffGiftCodeStatus } from '../services/gifting'
import type {
  AccountStatus,
  CardStatus,
  DemoRequestStatus,
  PlanKey,
  SubscriptionStatus,
} from '../types'

/** Badge colours: ok = green, info = blue, warn = amber, danger = red, neutral = grey. */
export type StatusTone = 'ok' | 'info' | 'warn' | 'danger' | 'neutral'
export type StatusKind =
  'account' | 'card' | 'subscription' | 'demo' | 'coupon' | 'redemption' | 'gift'

interface StatusMeta {
  label: string
  tone: StatusTone
  icon: string
}

/** One table for every status label and colour, so lists, details and filters agree. */
export const STATUS_META = {
  account: {
    active: { label: 'Active', tone: 'ok', icon: 'pi pi-check-circle' },
    suspended: { label: 'Suspended', tone: 'danger', icon: 'pi pi-ban' },
  } satisfies Record<AccountStatus, StatusMeta>,
  card: {
    unclaimed: { label: 'In stock', tone: 'neutral', icon: 'pi pi-box' },
    active: { label: 'Active', tone: 'ok', icon: 'pi pi-check-circle' },
    unassigned: { label: 'No profile', tone: 'info', icon: 'pi pi-link' },
    lost: { label: 'Lost', tone: 'warn', icon: 'pi pi-exclamation-triangle' },
    deactivated: { label: 'Deactivated', tone: 'danger', icon: 'pi pi-power-off' },
  } satisfies Record<CardStatus, StatusMeta>,
  subscription: {
    active: { label: 'Active', tone: 'ok', icon: 'pi pi-check-circle' },
    trialing: { label: 'Trial', tone: 'info', icon: 'pi pi-clock' },
    past_due: { label: 'Past due', tone: 'warn', icon: 'pi pi-exclamation-triangle' },
    canceled: { label: 'Canceled', tone: 'neutral', icon: 'pi pi-times-circle' },
  } satisfies Record<SubscriptionStatus, StatusMeta>,
  demo: {
    pending: { label: 'Pending', tone: 'info', icon: 'pi pi-inbox' },
    approved: { label: 'Approved', tone: 'ok', icon: 'pi pi-check-circle' },
    declined: { label: 'Declined', tone: 'neutral', icon: 'pi pi-times-circle' },
    revoked: { label: 'Revoked', tone: 'danger', icon: 'pi pi-ban' },
    expired: { label: 'Expired', tone: 'warn', icon: 'pi pi-clock' },
  } satisfies Record<DemoRequestStatus, StatusMeta>,
  coupon: {
    active: { label: 'Active', tone: 'ok', icon: 'pi pi-check-circle' },
    scheduled: { label: 'Scheduled', tone: 'info', icon: 'pi pi-calendar' },
    expired: { label: 'Expired', tone: 'neutral', icon: 'pi pi-clock' },
    disabled: { label: 'Disabled', tone: 'danger', icon: 'pi pi-ban' },
    'used-up': { label: 'Used up', tone: 'warn', icon: 'pi pi-exclamation-triangle' },
  } satisfies Record<CouponStatus, StatusMeta>,
  redemption: {
    reserved: { label: 'Reserved', tone: 'info', icon: 'pi pi-clock' },
    redeemed: { label: 'Redeemed', tone: 'ok', icon: 'pi pi-check-circle' },
    released: { label: 'Released', tone: 'neutral', icon: 'pi pi-replay' },
  } satisfies Record<RedemptionStatus, StatusMeta>,
  gift: {
    issued: { label: 'Issued', tone: 'info', icon: 'pi pi-gift' },
    redeemed: { label: 'Redeemed', tone: 'ok', icon: 'pi pi-check-circle' },
    void: { label: 'Void', tone: 'danger', icon: 'pi pi-ban' },
    expired: { label: 'Expired', tone: 'neutral', icon: 'pi pi-clock' },
  } satisfies Record<StaffGiftCodeStatus, StatusMeta>,
} as const

export function statusMeta(kind: StatusKind, status: string): StatusMeta {
  const table = STATUS_META[kind] as Record<string, StatusMeta>
  return table[status] ?? { label: status, tone: 'neutral', icon: 'pi pi-circle' }
}

/** Filter options for a kind, e.g. a status Select: [{ value: 'active', label: 'Active' }, …]. */
export function statusOptions(kind: StatusKind): { value: string; label: string }[] {
  return Object.entries(STATUS_META[kind]).map(([value, meta]) => ({ value, label: meta.label }))
}

export const PLAN_LABELS: Record<PlanKey, string> = { free: 'Free', pro: 'Pro', team: 'Team' }
