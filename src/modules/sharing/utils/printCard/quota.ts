import type { PlanKey } from '../../../../features/catalog'
import { PLAN_LIMITS } from '../../../../features/plans'
import { problemFrom } from '../../../../services/http'
import type { PrintCardQuota } from '../../../../services/printCard'

/** "Download · 2 left this month" (the button label). */
export function downloadLabel(quota: PrintCardQuota | null | undefined): string {
  if (!quota) return 'Download'
  if (quota.remaining === null) return 'Download'
  if (quota.remaining === 0) return 'Download · none left this month'
  return `Download · ${quota.remaining} left this month`
}

export function isExhausted(quota: PrintCardQuota | null | undefined): boolean {
  return Boolean(quota && quota.remaining !== null && quota.remaining <= 0)
}

/** "1 December" (UTC, when the allowance resets). */
export function resetDateLabel(quota: PrintCardQuota, locale?: string): string {
  return new Date(quota.resetsAt).toLocaleDateString(locale ?? 'en-GB', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })
}

export interface LimitNotice {
  limit: number
  /** The plan that raises the limit, if any. */
  requiredPlan: PlanKey | null
}

/** The cheapest plan whose monthly allowance is above `limit` (null when none is). */
export function planRaising(limit: number): PlanKey | null {
  const order: PlanKey[] = ['free', 'pro', 'team']
  return (
    order.find((plan) => {
      const value = PLAN_LIMITS[plan].printCardDownloads
      return value === null || value > limit
    }) ?? null
  )
}

/** The notice for a used-up allowance, before any download is attempted. */
export function limitNoticeFromQuota(quota: PrintCardQuota | null | undefined): LimitNotice | null {
  if (!quota || quota.limit === null || !isExhausted(quota)) return null
  return { limit: quota.limit, requiredPlan: planRaising(quota.limit) }
}

/** The 409 `limit_reached` answer to a download, or null for any other error. */
export function limitNoticeFrom(error: unknown): LimitNotice | null {
  const problem = problemFrom(error)
  if (!problem || problem.code !== 'limit_reached' || problem.limit !== 'printCardDownloads') {
    return null
  }
  const plan = problem.requiredPlan
  return {
    limit: typeof problem.limitValue === 'number' ? problem.limitValue : 0,
    requiredPlan: plan === 'free' || plan === 'pro' || plan === 'team' ? plan : null,
  }
}

/** Quota after one more download (optimistic update while the server answers). */
export function afterDownload(quota: PrintCardQuota): PrintCardQuota {
  return {
    ...quota,
    used: quota.used + 1,
    remaining: quota.remaining === null ? null : Math.max(quota.remaining - 1, 0),
  }
}
