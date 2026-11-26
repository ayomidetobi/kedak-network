/**
 * Read-only demo access (docs/networking-api-requirements.md#demo-access).
 *
 * Endpoints:
 *   POST /connect/demo-requests   anonymous request form. Always 201 { status: 'received' } for an
 *                                 accepted, duplicate or honeypot request (never reveals whether an
 *                                 email already asked). 422 field errors, 429 throttled. No email.
 *   POST /connect/demo/sessions   { token } from the approval email's one-time link. 200 starts a
 *                                 read-only demo session (normal JWT cookies). 404 demo_link_invalid;
 *                                 410 demo_link_used | demo_link_expired | demo_access_revoked |
 *                                 demo_ended; 429.
 *
 * In a demo session every unsafe request answers 403 `demo_read_only` (http.ts shows a toast).
 */
import type { Account } from '../types/network'
import { toAccount, type ApiUser } from './auth'
import { ServiceError } from './errors'
import { post, resetCsrf } from './http'

export const TEAM_SIZES = ['1-10', '11-50', '51-200', '201-1000', '1000+'] as const
export type TeamSize = (typeof TEAM_SIZES)[number]

export const TEAM_SIZE_OPTIONS: { value: TeamSize; label: string }[] = [
  { value: '1-10', label: '1–10 people' },
  { value: '11-50', label: '11–50 people' },
  { value: '51-200', label: '51–200 people' },
  { value: '201-1000', label: '201–1,000 people' },
  { value: '1000+', label: 'More than 1,000' },
]

/** Pages that link to the request form (`?from=`), sent as `source`. */
export const DEMO_SOURCES = ['demo', 'teams', 'pricing', 'landing'] as const
export type DemoSource = (typeof DEMO_SOURCES)[number]

export function demoSource(value: unknown): DemoSource {
  return (DEMO_SOURCES as readonly unknown[]).includes(value) ? (value as DemoSource) : 'demo'
}

export const MESSAGE_MAX = 1000

export interface DemoRequestInput {
  name: string
  email: string
  company: string
  teamSize: TeamSize | ''
  message: string
  source: DemoSource
  /** Honeypot: a hidden field people never fill. Sent as is; the API quietly drops filled ones. */
  website: string
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Client-side checks (same limits as the API); returns field -> message. */
export function validateDemoRequest(input: DemoRequestInput): Record<string, string> {
  const errors: Record<string, string> = {}
  const name = input.name.trim()
  if (name.length < 2) errors.name = 'Enter your full name.'
  else if (name.length > 120) errors.name = 'Keep your name under 120 characters.'
  if (!EMAIL.test(input.email.trim())) errors.email = 'Enter a valid work email.'
  const company = input.company.trim()
  if (!company) errors.company = 'Enter your company.'
  else if (company.length > 120) errors.company = 'Keep the company under 120 characters.'
  if (!input.teamSize) errors.teamSize = 'Choose your team size.'
  if (input.message.length > MESSAGE_MAX)
    errors.message = `Keep the message under ${MESSAGE_MAX} characters.`
  return errors
}

/** POST /connect/demo-requests. Resolves on 201 (whatever happened server-side). */
export async function requestDemo(input: DemoRequestInput): Promise<void> {
  await post<{ status: string }>('/connect/demo-requests', {
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    company: input.company.trim(),
    teamSize: input.teamSize,
    message: input.message.trim() || undefined,
    source: input.source,
    website: input.website,
  })
}

/** Codes for a link that can't start a demo (friendly page with "Request a new demo"). */
export const DEAD_LINK_CODES = new Set([
  'demo_link_invalid',
  'demo_link_used',
  'demo_link_expired',
  'demo_access_revoked',
  'demo_ended',
  'not_found',
])

export function isDeadDemoLink(error: unknown): boolean {
  return error instanceof ServiceError && DEAD_LINK_CODES.has(error.code)
}

interface DemoSession {
  user: ApiUser
  expiresAt: string
  demo: { endsAt: string }
}

/** POST /connect/demo/sessions { token }: signs this browser into the read-only demo. */
export async function startDemoSession(token: string): Promise<Account> {
  const session = await post<DemoSession>('/connect/demo/sessions', { token })
  resetCsrf()
  const account = toAccount(session.user)
  return { ...account, demo: account.demo ?? session.demo ?? null }
}
