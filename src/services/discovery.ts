/**
 * People discovery: search Kedak users by name, title, company, industry and location.
 *
 * Two independent concepts, never mixed:
 * - `discoverable` controls ONLY whether a profile appears here (search, filters, suggestions,
 *   popular industries, and any future "nearby" feature).
 * - The public profile link (/@slug) always loads for anyone, signed in or not, as long as the
 *   profile is published; see getPublicProfile in ./profiles.
 *
 * API (docs/networking-api-requirements.md#people-discovery-details): GET /connect/directory/search,
 * GET /connect/directory/facets (+ ?counts=industries), GET /connect/directory/suggestions,
 * GET /connect/directory/saved?slugs= and POST /connect/directory/{slug}/save. The server filters
 * out non-discoverable and unpublished profiles in the query itself and returns public card
 * fields only. Privacy settings use PATCH /connect/profiles/{id} (./profiles).
 */
import type { Contact, Profile } from '../types/network'
import { get, post } from './http'

/** What search results expose: public card fields only. */
export interface DirectoryPerson {
  slug: string
  fullName: string
  jobTitle: string
  company: string
  industry: string
  location: string
  bio: string
  photoUrl: string | null
  accent: string
  /** The website the person put on their public profile ('' when none). */
  website: string
  /** True when the result is one of the signed-in user's own profiles. */
  isYou: boolean
}

export interface DirectoryFilters {
  q?: string
  industry?: string
  location?: string
  company?: string
}

export interface DirectoryFacets {
  industries: string[]
  locations: string[]
  companies: string[]
}

export interface IndustryCount {
  industry: string
  count: number
}

interface DirectoryPage {
  data: DirectoryPerson[]
  nextCursor: string | null
  total: number
}

/** Page size asked of the API (its maximum). */
const PAGE_SIZE = 50
/** Pages followed per search: the list shows up to 200 people; narrower searches find the rest. */
const MAX_PAGES = 4

/**
 * How one of your own profiles looks as a search result (privacy page preview). Same public
 * fields as a real result, whether or not the profile is discoverable.
 */
export function previewPersonFor(profile: Profile): DirectoryPerson {
  return {
    slug: profile.slug,
    fullName: profile.fullName,
    jobTitle: profile.jobTitle,
    company: profile.company,
    industry: profile.industry,
    location: profile.location,
    bio: profile.bio,
    photoUrl: profile.photoUrl,
    accent: profile.branding.accent,
    website: profile.website,
    isYou: true,
  }
}

/** Country part of "City, Country" (the location facet). */
export function countryOf(location: string): string {
  return location.split(',').at(-1)?.trim() ?? ''
}

function searchParams(filters: DirectoryFilters): Record<string, string> {
  const params: Record<string, string> = {}
  for (const key of ['q', 'industry', 'location', 'company'] as const) {
    const value = filters[key]?.trim()
    if (value) params[key] = value
  }
  return params
}

/** Ranked results (the server ranks; the caller's own profiles come last). */
export async function searchPeople(filters: DirectoryFilters = {}): Promise<DirectoryPerson[]> {
  const params = searchParams(filters)
  const people: DirectoryPerson[] = []
  let cursor: string | null = null
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result: DirectoryPage = await get<DirectoryPage>('/connect/directory/search', {
      ...params,
      limit: PAGE_SIZE,
      ...(cursor ? { cursor } : {}),
    })
    people.push(...result.data)
    cursor = result.nextCursor
    if (!cursor) break
  }
  return people
}

/** Filter options built from discoverable profiles only. */
export function directoryFacets(): Promise<DirectoryFacets> {
  return get<DirectoryFacets>('/connect/directory/facets')
}

/** Industries with the most discoverable people (quick filter chips). */
export async function popularIndustries(limit = 6): Promise<IndustryCount[]> {
  const result = await get<{ industries: IndustryCount[] }>('/connect/directory/facets', {
    counts: 'industries',
    limit,
  })
  return result.industries
}

// --- Saving a discovered person -----------------------------------------------------------

/** Matching key for "already in your contacts": the person's slug (the API stores the profile). */
export function personKey(person: { slug: string }): string {
  return person.slug
}

/** Keys (personKey) of the given people that are already in the signed-in user's contacts. */
export async function listSavedPersonKeys(slugs: string[] = []): Promise<string[]> {
  const unique = [...new Set(slugs.filter(Boolean))]
  if (!unique.length) return []
  const saved: string[] = []
  for (let index = 0; index < unique.length; index += 100) {
    const batch = unique.slice(index, index + 100)
    const result = await get<{ data: string[] }>('/connect/directory/saved', {
      slugs: batch.join(','),
    })
    saved.push(...result.data)
  }
  return saved
}

export async function isPersonSaved(person: Pick<DirectoryPerson, 'slug'>): Promise<boolean> {
  return (await listSavedPersonKeys([person.slug])).includes(person.slug)
}

/**
 * Adds a discovered person to contacts (public card fields only; source 'manual').
 * Errors: 409 `already_saved`, 422 `own_profile`.
 */
export function savePersonToContacts(
  person: DirectoryPerson,
  profileId: string | null = null,
): Promise<Contact> {
  return post<Contact>(
    `/connect/directory/${encodeURIComponent(person.slug)}/save`,
    profileId ? { profileId } : {},
  )
}

/**
 * "People you may know": discoverable profiles sharing the signed-in user's industry or city.
 * Never includes the user, anyone who isn't discoverable, or people already in their contacts.
 */
export async function suggestedPeople(limit = 6): Promise<DirectoryPerson[]> {
  const result = await get<{ data: DirectoryPerson[] }>('/connect/directory/suggestions', {
    limit,
  })
  return result.data
}
