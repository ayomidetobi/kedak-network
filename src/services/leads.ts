/**
 * Leads: details visitors leave through a profile's contact-exchange form (Kedak Connect API).
 *
 * Endpoints (docs/networking-api-requirements.md#leads-contact-exchange--lead-capture,
 * #bulk-operations): GET /connect/leads, GET /connect/leads/counts,
 * GET/PATCH/DELETE /connect/leads/{id}, POST /connect/leads/{id}/convert,
 * public POST /connect/public/profiles/{slug}/leads.
 */
import type { Lead, LeadStatus, LeadSubmission, Profile } from '../types/network'
import { ServiceError } from './errors'
import { del, get, patch, post } from './http'

export const LEAD_STATUSES: { value: LeadStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'converted', label: 'Saved to contacts' },
  { value: 'archived', label: 'Archived' },
]

export interface LeadFilters {
  q?: string
  status?: LeadStatus
  profileId?: string
}

/** Account id of the built-in example profile (/@example): it never posts. */
const EXAMPLE_ACCOUNT = 'example'

export type LeadCounts = Record<LeadStatus | 'all', number>

/** Query parameters the API expects (empty values left out). */
export function leadQuery(filters: LeadFilters = {}): Record<string, string> {
  const params: Record<string, string> = {}
  const q = filters.q?.trim()
  if (q) params.q = q
  if (filters.status) params.status = filters.status
  if (filters.profileId) params.profileId = filters.profileId
  return params
}

/** Every matching lead, newest first (cursor pages of 100, bounded). */
export async function listLeads(filters: LeadFilters = {}): Promise<Lead[]> {
  const rows: Lead[] = []
  let cursor: string | null = null
  for (let index = 0; index < 50; index += 1) {
    const page: { data: Lead[]; nextCursor: string | null } = await get('/connect/leads', {
      ...leadQuery(filters),
      limit: 100,
      ...(cursor ? { cursor } : {}),
    })
    rows.push(...page.data)
    cursor = page.nextCursor
    if (!cursor) break
  }
  return rows
}

/** Counts per status for the tabs (same search and profile filter, any status). */
export async function getLeadCounts(
  filters: Omit<LeadFilters, 'status'> = {},
): Promise<LeadCounts> {
  return get<LeadCounts>(
    '/connect/leads/counts',
    leadQuery({ q: filters.q, profileId: filters.profileId }),
  )
}

export async function getLead(id: string): Promise<Lead> {
  return get<Lead>(`/connect/leads/${encodeURIComponent(id)}`)
}

export async function updateLeadStatus(id: string, status: LeadStatus): Promise<Lead> {
  return patch<Lead>(`/connect/leads/${encodeURIComponent(id)}`, { status })
}

export async function deleteLead(id: string): Promise<void> {
  await del(`/connect/leads/${encodeURIComponent(id)}`)
}

/** Saves the lead as a contact (source: lead-form) and marks it converted. */
export async function convertLead(id: string): Promise<Lead> {
  return post<Lead>(`/connect/leads/${encodeURIComponent(id)}/convert`)
}

/**
 * A visitor shares their details from a public profile. The example profile never posts.
 * Only the fields the owner enabled are sent (the API rejects the others).
 */
export async function submitLead(
  accountId: string,
  profile: Profile,
  input: LeadSubmission,
): Promise<void> {
  if (accountId === EXAMPLE_ACCOUNT || profile.slug === 'example') {
    throw new ServiceError(
      'This is an example profile, so details aren’t sent anywhere. Create your own profile to collect leads.',
      'example',
    )
  }
  if (!profile.leadCapture.enabled) {
    throw new ServiceError('This profile isn’t collecting contact details right now.', 'disabled')
  }
  const enabled = profile.leadCapture.fields
  const body: Record<string, string> = {
    fullName: input.fullName.trim(),
    email: input.email.trim(),
  }
  for (const key of ['phone', 'company', 'jobTitle', 'message'] as const) {
    const value = input[key]?.trim()
    if (value && enabled[key]) body[key] = value
  }
  await post(`/connect/public/profiles/${encodeURIComponent(profile.slug)}/leads`, body)
}
