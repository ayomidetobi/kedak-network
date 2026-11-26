/**
 * Audience & acquisition for ops (aggregate only: no IPs, no user agents, no cookies).
 *
 * Endpoints (see docs/ops-api-requirements.md#audience):
 *   GET /connect/ops/audience?range=7d|30d|90d|12m              (cached 5 min server-side)
 *   GET /connect/ops/audience/export.csv?range=7d|30d|90d|12m   (CSV, UTF-8 with BOM)
 */
import { download, get } from '../../../services/http'
import type { AudienceRange, OpsAudience } from '../types'

export const AUDIENCE_RANGES: { value: AudienceRange; label: string; long: string }[] = [
  { value: '7d', label: '7 days', long: 'last 7 days' },
  { value: '30d', label: '30 days', long: 'last 30 days' },
  { value: '90d', label: '90 days', long: 'last 90 days' },
  { value: '12m', label: '12 months', long: 'last 12 months' },
]

/** GET /connect/ops/audience?range= -> 200 OpsAudience. Permission: ops, admin. 422 bad range. */
export function getAudience(range: AudienceRange): Promise<OpsAudience> {
  return get<OpsAudience>('/connect/ops/audience', { range })
}

/** GET /connect/ops/audience/export.csv?range= -> the CSV file and a filename to save it as. */
export async function exportAudienceCsv(
  range: AudienceRange,
): Promise<{ filename: string; blob: Blob }> {
  const blob = await download('/connect/ops/audience/export.csv', { range })
  const stamp = new Date().toISOString().slice(0, 10)
  return { filename: `kedak-audience-${range}-${stamp}.csv`, blob }
}

const UNKNOWN = 'Unknown'
const DEVICE_LABELS: Record<string, string> = {
  mobile: 'Mobile',
  tablet: 'Tablet',
  desktop: 'Desktop',
}
const OS_LABELS: Record<string, string> = {
  ios: 'iOS',
  android: 'Android',
  windows: 'Windows',
  macos: 'macOS',
  chromeos: 'ChromeOS',
  linux: 'Linux',
  other: 'Other',
}
const BROWSER_LABELS: Record<string, string> = {
  chrome: 'Chrome',
  safari: 'Safari',
  firefox: 'Firefox',
  edge: 'Edge',
  samsung: 'Samsung Internet',
  opera: 'Opera',
  instagram: 'Instagram (in-app)',
  facebook: 'Facebook (in-app)',
  linkedin: 'LinkedIn (in-app)',
  other: 'Other',
}

export function deviceLabel(value: string | null): string {
  return value ? (DEVICE_LABELS[value] ?? value) : UNKNOWN
}
export function osLabel(value: string | null): string {
  return value ? (OS_LABELS[value] ?? value) : UNKNOWN
}
export function browserLabel(value: string | null): string {
  return value ? (BROWSER_LABELS[value] ?? value) : UNKNOWN
}

let regionNames: Intl.DisplayNames | null | undefined
/** "PT" -> "Portugal" (browser locale names), "Unknown" for none. */
export function countryLabel(code: string | null): string {
  if (!code) return UNKNOWN
  if (regionNames === undefined) {
    try {
      regionNames = new Intl.DisplayNames(['en'], { type: 'region' })
    } catch {
      regionNames = null
    }
  }
  try {
    return regionNames?.of(code) ?? code
  } catch {
    return code
  }
}

/** "linkedin / social" with the campaign as a second line; "Direct or untagged" when empty. */
export function campaignLabel(row: {
  source: string | null
  medium: string | null
  campaign: string | null
}): { label: string; meta?: string } {
  if (!row.source && !row.medium && !row.campaign) return { label: 'Direct or untagged' }
  const label = [row.source ?? '(no source)', row.medium].filter(Boolean).join(' / ')
  return row.campaign ? { label, meta: row.campaign } : { label }
}
