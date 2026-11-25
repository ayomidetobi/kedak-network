/**
 * Networking analytics: profile views, unique visitors, link clicks, contact exchanges, leads
 * and traffic sources for one profile or all of them.
 *
 * API: GET /connect/analytics?range=&profileId= (response NetworkingAnalytics), see
 * docs/networking-api-requirements.md#analytics. Events come from the public
 * POST /connect/public/events endpoint (./profiles). `7d` needs `analytics.basic`; longer ranges
 * need `analytics.advanced` (403 `feature_not_in_plan`); link engagement and sources are empty
 * lists without `analytics.advanced`.
 *
 * Buckets (server): 7d / 30d daily, 90d weekly (13 weeks starting Monday), 12m monthly (12);
 * each point's `date` is the bucket start; empty buckets are 0.
 */
import type { AnalyticsRange, NetworkingAnalytics } from '../types/network'
import { get } from './http'

export type TrafficSource = NetworkingAnalytics['sources'][number]['source']

export const ANALYTICS_RANGES: { value: AnalyticsRange; label: string; long: string }[] = [
  { value: '7d', label: '7 days', long: 'the last 7 days' },
  { value: '30d', label: '30 days', long: 'the last 30 days' },
  { value: '90d', label: '90 days', long: 'the last 90 days' },
  { value: '12m', label: '12 months', long: 'the last 12 months' },
]

export const TRAFFIC_SOURCES: { value: TrafficSource; label: string; icon: string }[] = [
  { value: 'nfc', label: 'NFC card tap', icon: 'pi pi-wifi' },
  { value: 'qr', label: 'QR code scan', icon: 'pi pi-qrcode' },
  { value: 'link', label: 'Shared link', icon: 'pi pi-link' },
  { value: 'wallet', label: 'Wallet pass', icon: 'pi pi-wallet' },
  { value: 'email-signature', label: 'Email signature', icon: 'pi pi-envelope' },
]

/** Bucket size of the series for a range (the API returns the same). */
export function bucketOf(range: AnalyticsRange): 'day' | 'week' | 'month' {
  return range === '90d' ? 'week' : range === '12m' ? 'month' : 'day'
}

/** Local calendar date, YYYY-MM-DD (the format of a point's `date`). */
export function dateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export interface AnalyticsQuery {
  range: AnalyticsRange
  /** One profile, or every profile when empty. */
  profileId?: string | null
}

export function getNetworkingAnalytics(query: AnalyticsQuery): Promise<NetworkingAnalytics> {
  return get<NetworkingAnalytics>('/connect/analytics', {
    range: query.range,
    ...(query.profileId ? { profileId: query.profileId } : {}),
  })
}
