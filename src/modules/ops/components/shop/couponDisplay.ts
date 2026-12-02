import { formatDate } from '../../../../utils/format'
import { formatMoney } from '../../format'
import { couponAmountOff, couponMinSubtotal, type StaffCoupon } from '../../services/coupons'

/** "20% off" / "€5 off". */
export function couponValueLabel(coupon: StaffCoupon, currency: string): string {
  if (coupon.kind === 'percent') return `${coupon.percentOff ?? 0}% off`
  const money = couponAmountOff(coupon, currency)
  return money ? `${formatMoney(money)} off` : 'Fixed amount off'
}

/** "Min €50 · 2 products" (empty when it applies to everything without a minimum). */
export function couponScopeLabel(coupon: StaffCoupon, currency: string): string {
  const parts: string[] = []
  const min = couponMinSubtotal(coupon, currency)
  if (min && min.amount > 0) parts.push(`Min ${formatMoney(min)}`)
  const count = coupon.productSlugs.length
  parts.push(count ? `${count} product${count === 1 ? '' : 's'}` : 'All products')
  if (coupon.oncePerCustomer) parts.push('Once per customer')
  return parts.join(' · ')
}

/** "3 / 100" or "3" without a limit. */
export function couponUsesLabel(coupon: StaffCoupon): string {
  return coupon.maxRedemptions ? `${coupon.uses} / ${coupon.maxRedemptions}` : String(coupon.uses)
}

/** "1 Dec 2026 – 31 Dec 2026", "From 1 Dec 2026", "Until …", "No dates". */
export function couponDatesLabel(coupon: StaffCoupon): string {
  if (coupon.startsAt && coupon.endsAt)
    return `${formatDate(coupon.startsAt)} – ${formatDate(coupon.endsAt)}`
  if (coupon.startsAt) return `From ${formatDate(coupon.startsAt)}`
  if (coupon.endsAt) return `Until ${formatDate(coupon.endsAt)}`
  return 'No end date'
}
