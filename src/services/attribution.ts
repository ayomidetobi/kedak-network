/**
 * Audience & acquisition (cookie-free). Endpoint: POST /connect/attribution
 * (docs/networking-api-requirements.md#analytics-data).
 *
 * - `captureFirstTouch()` runs once when the app boots on any Connect page: the first visit's
 *   UTM parameters, referring domain (other sites only), landing path (no query string) and time
 *   are kept in localStorage for 90 days. No cookie, no identifier, nothing sent yet.
 * - `sendSignupAttribution()` posts it once after a successful sign-up (email or Google). The API
 *   keeps the first write and ignores accounts older than a day, so a Google sign-in of an
 *   existing account changes nothing.
 * - `pageAcquisition()` gives the public profile page the UTM values of its own URL and the
 *   referring domain to send with its events.
 */
import { post } from './http'

export const FIRST_TOUCH_KEY = 'kedak-connect:first-touch'
const FIRST_TOUCH_DAYS = 90
const UTM_MAX = 100

export interface Acquisition {
  utmSource?: string
  utmMedium?: string
  utmCampaign?: string
  referrerDomain?: string
}

export interface FirstTouch extends Acquisition {
  landingPath: string
  firstSeenAt: string
}

function clean(value: string | null): string | undefined {
  const text = (value ?? '').trim().replace(/\s+/g, ' ').toLowerCase().slice(0, UTM_MAX)
  return text || undefined
}

/** UTM values from a query string (`?utm_source=...`). */
export function utmFrom(search: string): Acquisition {
  const params = new URLSearchParams(search)
  const result: Acquisition = {}
  const source = clean(params.get('utm_source'))
  const medium = clean(params.get('utm_medium'))
  const campaign = clean(params.get('utm_campaign'))
  if (source) result.utmSource = source
  if (medium) result.utmMedium = medium
  if (campaign) result.utmCampaign = campaign
  return result
}

/** The referring site's host (`www.` removed), or undefined for none, our own site or junk. */
export function referrerDomainOf(referrer: string, ownHost: string): string | undefined {
  if (!referrer) return undefined
  let host: string
  try {
    const url = new URL(referrer)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined
    host = url.hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return undefined
  }
  const own = ownHost.toLowerCase().replace(/^www\./, '')
  if (!host || host === own || host.endsWith(`.${own}`)) return undefined
  return host
}

function storage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function readFirstTouch(): FirstTouch | null {
  try {
    const raw = storage()?.getItem(FIRST_TOUCH_KEY)
    if (!raw) return null
    const value = JSON.parse(raw) as FirstTouch
    const age = Date.now() - new Date(value.firstSeenAt).getTime()
    if (!Number.isFinite(age) || age > FIRST_TOUCH_DAYS * 86_400_000) return null
    return value
  } catch {
    return null
  }
}

/** Keep the first visit (once per 90 days). Safe to call on every boot. */
export function captureFirstTouch(
  location: Pick<Location, 'pathname' | 'search' | 'hostname'> = window.location,
  referrer: string = document.referrer,
  now: Date = new Date(),
) {
  if (readFirstTouch()) return
  const touch: FirstTouch = {
    ...utmFrom(location.search),
    landingPath: location.pathname.slice(0, 200) || '/',
    firstSeenAt: now.toISOString(),
  }
  const referrerDomain = referrerDomainOf(referrer, location.hostname)
  if (referrerDomain) touch.referrerDomain = referrerDomain
  try {
    storage()?.setItem(FIRST_TOUCH_KEY, JSON.stringify(touch))
  } catch {
    // Storage blocked or full: no attribution for this visitor.
  }
}

/**
 * Post the first touch after a successful sign-up. Fire and forget: never blocks or breaks the
 * sign-up. The stored touch is removed once the API recorded it.
 */
export async function sendSignupAttribution(): Promise<void> {
  const touch = readFirstTouch()
  if (!touch) return
  try {
    const result = await post<{ recorded: boolean }>('/connect/attribution', touch)
    if (result?.recorded) storage()?.removeItem(FIRST_TOUCH_KEY)
  } catch {
    // Analytics only: ignore failures.
  }
}

/** UTM values of the current page plus the referring domain (public profile events). */
export function pageAcquisition(
  search: string = window.location.search,
  referrer: string = document.referrer,
  ownHost: string = window.location.hostname,
): Acquisition {
  const result = utmFrom(search)
  const referrerDomain = referrerDomainOf(referrer, ownHost)
  if (referrerDomain) result.referrerDomain = referrerDomain
  return result
}
