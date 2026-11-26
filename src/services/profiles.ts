/**
 * Networking profiles over the Kedak Connect API. A user can own several profiles (Work,
 * Speaking...), one primary. Endpoints (docs/networking-api-requirements.md, docs/openapi.yaml):
 * GET/POST /connect/profiles, GET/PATCH/DELETE /connect/profiles/{id},
 * POST /connect/profiles/{id}/primary, POST /connect/profiles/{id}/duplicate,
 * GET /connect/profiles/slug-availability, POST /connect/uploads (purpose photo|cover|logo|
 * gallery|company-logo|file|signature), GET /connect/public/profiles/{slug},
 * POST /connect/public/profiles/{slug}/events (with utm* and referrerDomain). Team directory data comes from the Team
 * endpoints via src/services/team.ts.
 */
import type { CustomLink, EmbeddedVideo, Profile, ProfileInput, SocialLink } from '../types/network'
import type { Acquisition } from './attribution'
import { ServiceError } from './errors'
import { get, del, patch, post, problemFrom } from './http'
import { exampleProfile } from './exampleProfile'

/** Upload limits enforced by the API (checked here too for instant feedback). */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const MAX_FILE_BYTES = 10 * 1024 * 1024
/** Limits the editor shows next to the fields. */
export const BIO_MAX = 500
export const LABEL_MAX = 30
export const GALLERY_MAX = 12
export const LINKS_MAX = 20

const SLUG_RULE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/
/** Paths the app itself uses, so nobody can claim them as a username (same list as the API). */
const RESERVED_SLUGS = new Set([
  'app',
  'login',
  'signup',
  'admin',
  'api',
  'settings',
  'help',
  'example',
])

export function validateSlug(slug: string): string {
  if (!SLUG_RULE.test(slug)) return 'Use 3–40 lowercase letters, numbers or hyphens.'
  if (slug.includes('--')) return 'Avoid two hyphens in a row.'
  if (RESERVED_SLUGS.has(slug)) return 'That name is reserved. Try another.'
  return ''
}

// --- Pure helpers (shared by the service validation and the editor) ---------------------

export interface ParsedVideo {
  provider: 'youtube' | 'vimeo'
  id: string
  /** Privacy-friendly player URL (youtube-nocookie / player.vimeo.com). */
  embedUrl: string
  thumbnailUrl: string | null
}

/** Parses a YouTube or Vimeo page URL into its embed details; null when it isn't one. */
export function parseVideoUrl(input: string): ParsedVideo | null {
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return null
  }
  if (!/^https?:$/.test(url.protocol)) return null
  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, '')
  let youtubeId = ''
  if (host === 'youtu.be') youtubeId = url.pathname.slice(1).split('/')[0] ?? ''
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') youtubeId = url.searchParams.get('v') ?? ''
    else {
      const match = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/)
      youtubeId = match?.[1] ?? ''
    }
  }
  if (youtubeId) {
    if (!/^[A-Za-z0-9_-]{11}$/.test(youtubeId)) return null
    return {
      provider: 'youtube',
      id: youtubeId,
      embedUrl: `https://www.youtube-nocookie.com/embed/${youtubeId}`,
      thumbnailUrl: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
    }
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const match = url.pathname.match(/(?:^|\/)(\d{6,12})(?:\/|$)/)
    if (!match) return null
    return {
      provider: 'vimeo',
      id: match[1]!,
      embedUrl: `https://player.vimeo.com/video/${match[1]}`,
      thumbnailUrl: null,
    }
  }
  return null
}

/** True for `#rgb` / `#rrggbb`. */
export function isHexColour(value: string): boolean {
  return /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim())
}

/**
 * Normalises a web address the owner typed: adds https:// when there's no scheme. Returns ''
 * when it isn't a valid http(s) URL with a dotted host.
 */
export function normaliseWebUrl(value: string): string {
  const trimmed = value.trim()
  if (!trimmed || /\s/.test(trimmed)) return ''
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(withScheme)
    if (!/^https?:$/.test(url.protocol) || !/\.[a-z]{2,}$/i.test(url.hostname)) return ''
    return url.toString()
  } catch {
    return ''
  }
}

const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RULE = /^\+?[0-9 ()-]{6,20}$/
const HANDLE_RULE = /^@?[A-Za-z0-9._-]{1,60}$/

/** Problem with a social link value ('' when fine): a handle, a phone (WhatsApp) or a URL. */
export function validateSocialValue(platform: SocialLink['platform'], value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return 'Enter a username or link.'
  if (/^https?:\/\//i.test(trimmed) || /^[\w-]+(\.[\w-]+)+\//i.test(trimmed)) {
    return normaliseWebUrl(trimmed) ? '' : 'Enter a valid link.'
  }
  if (platform === 'whatsapp') {
    return PHONE_RULE.test(trimmed)
      ? ''
      : 'Enter the number with country code, e.g. +351 912 345 678.'
  }
  return HANDLE_RULE.test(trimmed) ? '' : 'Use a username like @name, or paste the full link.'
}

/** Field errors for a profile patch, keyed like the API's error pointers. */
export function validateProfileInput(input: ProfileInput): Record<string, string> {
  const fields: Record<string, string> = {}
  if (input.fullName !== undefined && input.fullName.trim().length < 2)
    fields.fullName = 'Enter your name.'
  if (
    input.label !== undefined &&
    (input.label.trim().length < 1 || input.label.trim().length > LABEL_MAX)
  ) {
    fields.label = `Use 1–${LABEL_MAX} characters.`
  }
  if (input.email && !EMAIL_RULE.test(input.email.trim()))
    fields.email = 'Enter a valid email address.'
  if (input.phone && !PHONE_RULE.test(input.phone.trim()))
    fields.phone = 'Enter a valid phone number.'
  if (input.website && !normaliseWebUrl(input.website))
    fields.website = 'Enter a valid web address.'
  if (input.bio !== undefined && input.bio.length > BIO_MAX)
    fields.bio = `Keep it under ${BIO_MAX} characters.`
  if (input.branding && !isHexColour(input.branding.accent)) {
    fields['branding.accent'] = 'Use a hex colour like #c4622d.'
  }
  if (input.leadCapture && input.leadCapture.headline.length > 80) {
    fields['leadCapture.headline'] = 'Keep it under 80 characters.'
  }
  if (input.companyProfile?.website && !normaliseWebUrl(input.companyProfile.website)) {
    fields['companyProfile.website'] = 'Enter a valid web address.'
  }
  input.socialLinks?.forEach((link: SocialLink) => {
    const problem = validateSocialValue(link.platform, link.value)
    if (problem) fields[`socialLinks.${link.id}`] = problem
  })
  input.customLinks?.forEach((link: CustomLink) => {
    if (!link.title.trim()) fields[`customLinks.${link.id}`] = 'Give the link a title.'
    else if (!normaliseWebUrl(link.url))
      fields[`customLinks.${link.id}`] = 'Enter a valid web address.'
  })
  input.videos?.forEach((video: EmbeddedVideo) => {
    if (!parseVideoUrl(video.url)) fields[`videos.${video.id}`] = 'Paste a YouTube or Vimeo link.'
  })
  if (
    (input.socialLinks?.length ?? 0) > LINKS_MAX ||
    (input.customLinks?.length ?? 0) > LINKS_MAX
  ) {
    fields.links = `Up to ${LINKS_MAX} links of each kind.`
  }
  if ((input.gallery?.length ?? 0) > GALLERY_MAX) fields.gallery = `Up to ${GALLERY_MAX} photos.`
  return fields
}

/**
 * The editor keys field errors by path (`branding.accent`, `socialLinks.soc_…`), while the
 * API sends JSON pointers (`/branding/accent`). Rebuild the error with path keys.
 */
function withPathFields(error: unknown): unknown {
  if (!(error instanceof ServiceError)) return error
  const problem = problemFrom(error)
  if (!problem?.errors?.length) return error
  const fields: Record<string, string> = {}
  for (const item of problem.errors) {
    const key = item.pointer.replace(/^\//, '').split('/').join('.')
    if (key && key !== 'feature' && key !== 'limit' && !(key in fields)) fields[key] = item.message
  }
  if (!Object.keys(fields).length) return error
  const mapped = new ServiceError(error.message, error.code, fields)
  Object.defineProperty(mapped, 'cause', { value: (error as { cause?: unknown }).cause })
  return mapped
}

async function mapped<T>(request: Promise<T>): Promise<T> {
  try {
    return await request
  } catch (error) {
    throw withPathFields(error)
  }
}

// --- Profiles ----------------------------------------------------------------------------

interface ProfileList {
  data: Profile[]
}

let cachedPrimaryId: string | null = null

function remember(list: Profile[]): Profile[] {
  cachedPrimaryId = list.find((profile) => profile.isPrimary)?.id ?? cachedPrimaryId
  return list
}

/**
 * Id of the signed-in account's primary profile, from the last profile list loaded (null
 * before the first `listProfiles`). Kept for services that still need it synchronously.
 */
export function primaryProfileId(): string | null {
  return cachedPrimaryId
}

/** My profiles: the primary first, then oldest to newest (a starter profile is created). */
export async function listProfiles(): Promise<Profile[]> {
  const result = await get<ProfileList>('/connect/profiles')
  return remember(result.data)
}

export async function getProfile(id: string): Promise<Profile> {
  return get<Profile>(`/connect/profiles/${encodeURIComponent(id)}`)
}

export async function checkSlug(slug: string, profileId?: string) {
  const result = await get<{ slug: string; available: boolean; problem: string | null }>(
    '/connect/profiles/slug-availability',
    { slug, ...(profileId ? { profileId } : {}) },
  )
  return { slug: result.slug, available: result.available, problem: result.problem ?? '' }
}

export async function createProfile(input: {
  label: string
  fullName?: string
  copyFromId?: string
}) {
  const body: Record<string, string> = { label: input.label.trim() }
  if (input.fullName?.trim()) body.fullName = input.fullName.trim()
  if (input.copyFromId) body.copyFromId = input.copyFromId
  return mapped(post<Profile>('/connect/profiles', body))
}

/** Copy of a profile ("Work copy"), unpublished until the owner reviews it. */
export async function duplicateProfile(id: string): Promise<Profile> {
  return mapped(post<Profile>(`/connect/profiles/${encodeURIComponent(id)}/duplicate`, {}))
}

export async function updateProfile(id: string, input: ProfileInput): Promise<Profile> {
  if (input.slug !== undefined) {
    const problem = validateSlug(input.slug)
    if (problem) throw new ServiceError(problem, 'invalid_slug', { slug: problem })
  }
  const fields = validateProfileInput(input)
  if (Object.keys(fields).length) {
    const only =
      Object.keys(fields).length === 1 ? Object.values(fields)[0]! : 'Check the highlighted fields.'
    throw new ServiceError(only, 'invalid', fields)
  }
  const updated = await mapped(patch<Profile>(`/connect/profiles/${encodeURIComponent(id)}`, input))
  if (updated.isPrimary) cachedPrimaryId = updated.id
  return updated
}

export async function setPrimaryProfile(id: string): Promise<Profile[]> {
  const result = await post<ProfileList>(`/connect/profiles/${encodeURIComponent(id)}/primary`)
  return remember(result.data)
}

export async function deleteProfile(id: string): Promise<void> {
  await del(`/connect/profiles/${encodeURIComponent(id)}`)
  if (cachedPrimaryId === id) cachedPrimaryId = null
}

// --- Uploads -----------------------------------------------------------------------------

export type ImagePurpose = 'photo' | 'cover' | 'logo' | 'gallery' | 'company-logo' | 'signature'

interface UploadResult {
  id: string
  url: string
  name: string
  size: number
  type: string
  width?: number
  height?: number
}

function uploadForm(file: File, purpose: string): FormData {
  const form = new FormData()
  form.append('file', file)
  form.append('purpose', purpose)
  return form
}

/** Uploads an image; the API resizes and re-encodes it and returns its stored URL. */
export async function uploadImage(file: File, purpose: ImagePurpose = 'photo'): Promise<string> {
  if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) {
    throw new ServiceError('Choose a PNG, JPG or WebP image.', 'invalid_type')
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new ServiceError('Images can be up to 5 MB.', 'too_large')
  }
  const result = await post<UploadResult>('/connect/uploads', uploadForm(file, purpose))
  return result.url
}

export async function uploadFile(
  file: File,
): Promise<{ name: string; size: number; type: string; url: string }> {
  if (file.size > MAX_FILE_BYTES) {
    throw new ServiceError('Files can be up to 10 MB.', 'too_large')
  }
  if (file.size === 0) throw new ServiceError('That file is empty.', 'empty')
  const result = await post<UploadResult>('/connect/uploads', uploadForm(file, 'file'))
  return { name: file.name || result.name, size: result.size, type: result.type, url: result.url }
}

// --- Public (no session) -----------------------------------------------------------------

export interface PublicProfile {
  /**
   * Handle other public lookups (team directory, lead form) key by. The API never exposes
   * account ids, so this is the profile slug.
   */
  accountId: string
  profile: Profile
  /** "Made with Kedak Connect": false when the owner's plan removes the badge. */
  showKedakBadge: boolean
}

/** Account id used for the built-in example profile (/@example); it has no stored data. */
export const EXAMPLE_ACCOUNT = 'example'

type PublicProfileBody = Omit<
  Profile,
  'id' | 'label' | 'isPrimary' | 'isPublished' | 'discoverable' | 'createdAt' | 'updatedAt'
> & { showKedakBadge: boolean }

/** Public slug -> requested slug, so events go to the profile actually shown (old slugs). */
const publicSlugs = new Map<string, string>()

/** The published profile behind /@{slug}, or NotFoundError. */
export async function getPublicProfile(slug: string): Promise<PublicProfile> {
  if (slug === 'example') {
    return { accountId: EXAMPLE_ACCOUNT, profile: exampleProfile(), showKedakBadge: true }
  }
  const body = await get<PublicProfileBody>(`/connect/public/profiles/${encodeURIComponent(slug)}`)
  const { showKedakBadge, ...rest } = body
  const profile: Profile = {
    ...rest,
    // Public responses carry no ids or settings: the slug identifies the profile here.
    id: body.slug,
    label: '',
    isPrimary: false,
    isPublished: true,
    discoverable: false,
    createdAt: '',
    updatedAt: '',
  }
  publicSlugs.set(body.slug, body.slug)
  return { accountId: body.slug, profile, showKedakBadge }
}

export type EventSource = 'nfc' | 'qr' | 'link' | 'wallet' | 'email-signature'
export const EVENT_SOURCES: EventSource[] = ['nfc', 'qr', 'link', 'wallet', 'email-signature']

/**
 * Record a public profile event (view, link click, save contact). Fire and forget: a failed
 * event never disturbs the visitor. `accountId` is the handle from `getPublicProfile`.
 */
export function recordPublicEvent(
  accountId: string,
  event: {
    profileId: string
    kind: 'view' | 'click' | 'save-contact'
    linkId?: string
    source?: string
  } & Acquisition,
) {
  if (accountId === EXAMPLE_ACCOUNT) return
  const slug = publicSlugs.get(event.profileId) ?? publicSlugs.get(accountId) ?? accountId
  if (validateSlug(slug)) return // reserved or malformed: nothing to count
  const body: Record<string, string> = { kind: event.kind }
  if (event.linkId) body.linkId = event.linkId
  if (event.source && (EVENT_SOURCES as string[]).includes(event.source)) body.source = event.source
  for (const key of ['utmSource', 'utmMedium', 'utmCampaign', 'referrerDomain'] as const) {
    const value = event[key]
    if (value) body[key] = value.slice(0, key === 'referrerDomain' ? 253 : 100)
  }
  void post(`/connect/public/profiles/${encodeURIComponent(slug)}/events`, body).catch(
    () => undefined,
  )
}
