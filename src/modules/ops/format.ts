import type { RouteLocationRaw } from 'vue-router'
import type { AuditTarget, Money } from './types'

/** Money in minor units -> "€1,234.50" (the value's own currency; whole amounts drop the cents). */
export function formatMoney(money: Money | null | undefined): string {
  if (!money) return ''
  const value = money.amount / 100
  return new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: money.currency,
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value)
}

/**
 * Money typed in major units ("9.50", "9,5", "€12") -> minor units (950). Null when it isn't a
 * plain amount with at most two decimals.
 */
export function parseMoneyInput(text: string): number | null {
  const clean = text.trim().replace(/^€\s*/, '').replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null
  const [whole, cents = ''] = clean.split('.')
  return Number(whole) * 100 + Number(cents.padEnd(2, '0'))
}

/** Readable labels for audit actions (`<area>.<verb>`). Builders add their actions here. */
export const AUDIT_ACTION_LABELS: Record<string, string> = {
  'account.update': 'Updated account',
  'account.suspend': 'Suspended account',
  'account.reactivate': 'Reactivated account',
  'account.password_reset': 'Sent password reset',
  'account.delete': 'Deleted Connect data',
  'account.profile_unpublish': 'Unpublished profile',
  'account.profile_republish': 'Republished profile',
  'account.profile_hide_discovery': 'Hid profile from people search',
  'account.profile_restore_discovery': 'Lifted people-search hold',
  'account.feature_grant': 'Granted feature',
  'account.feature_revoke': 'Revoked feature',
  'account.feature_override_remove': 'Removed feature override',
  'subscription.comp_end': 'Ended comped plan',
  'store.gifting_updated': 'Changed gifting settings',
  'gift.voided': 'Voided gift code',
  'gift.email_resent': 'Resent gift email',
  'gift_offer.created': 'Added gift subscription offer',
  'gift_offer.updated': 'Changed gift subscription offer',
  'gift_offer.deleted': 'Deleted gift subscription offer',
  'gift.redeemed': 'Redeemed gift code',
  'card.batch_add': 'Added card batch',
  'card.claimed': 'Card claimed by customer',
  'card.secrets_regenerated': 'Regenerated card link and activation code',
  'card.assign': 'Assigned card',
  'card.unassign': 'Unassigned card',
  'card.mark_lost': 'Marked card lost',
  'card.deactivate': 'Deactivated card',
  'card.reactivate': 'Reactivated card',
  'card.delete': 'Deleted card',
  'card.release': 'Released card from its owner',
  'card.reassign': 'Reassigned card',
  'team.update': 'Updated team',
  'team.seats_update': 'Changed team seats',
  'team.transfer_owner': 'Transferred team ownership',
  'team.member_remove': 'Removed team member',
  'team.suspend': 'Suspended team',
  'team.reactivate': 'Reactivated team',
  'subscription.comp': 'Comped plan',
  'subscription.cancel': 'Canceled subscription',
  'subscription.update': 'Updated subscription',
  'plan.update': 'Updated plan',
  'plan.price_update': 'Changed plan price',
  'plan.visibility': 'Changed plan visibility',
  'feature.override': 'Changed feature override',
  'feature.flag_update': 'Changed feature flag',
  'subscription.cancel_at_period_end': 'Set subscription to end',
  'subscription.resume': 'Resumed subscription',
  'feature.flag_reset': 'Reset feature flag to default',
  'catalog.product_created': 'Created shop product',
  'catalog.product_updated': 'Updated shop product',
  'catalog.product_deleted': 'Deleted shop product',
  'catalog.product_image_added': 'Added shop product photo',
  'catalog.product_image_removed': 'Removed shop product photo',
  'coupon.created': 'Created coupon',
  'coupon.updated': 'Updated coupon',
  'coupon.deleted': 'Deleted coupon',
}

/** "account.suspend" -> "Suspended account"; unknown actions get a readable fallback. */
export function auditActionLabel(action: string): string {
  const known = AUDIT_ACTION_LABELS[action]
  if (known) return known
  const text = action.replace(/[._]/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Where an audit target lives in the ops area (null when it has no page). */
export function auditTargetRoute(target: AuditTarget): RouteLocationRaw | null {
  switch (target.type) {
    case 'account':
      return { name: 'ops-account', params: { id: target.id } }
    case 'card':
      return { name: 'ops-card', params: { id: target.id } }
    case 'team':
      return { name: 'ops-team', params: { id: target.id } }
    case 'subscription':
      return { name: 'ops-subscriptions', query: { q: target.label } }
    case 'plan':
    case 'feature':
      return { name: 'ops-plans' }
    default:
      return null
  }
}
