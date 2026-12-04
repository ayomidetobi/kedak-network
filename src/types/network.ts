/**
 * Domain types for Kedak Connect (the networking app). These mirror the API contracts proposed
 * in docs/networking-api-requirements.md, so swapping a mock service for a real one needs no
 * changes in views or components.
 *
 * Conventions: ids are opaque strings, dates are ISO 8601 strings, money is not used here.
 */

export type Id = string

// --- Account -----------------------------------------------------------------------------

/** Kedak-wide role from /auth/me `access.role` (admin = superuser). Staff roles open /ops. */
export type AccountRole = 'customer' | 'production' | 'ops' | 'admin'

export interface Account {
  id: Id
  name: string
  email: string
  createdAt: string
  /** Display only: the API enforces every permission. Defaults to 'customer'. */
  role: AccountRole
  /** How the account signs in: Google accounts may have no password. */
  provider?: 'email' | 'google'
  /** Set for a read-only demo session (POST /connect/demo/sessions): when it ends. */
  demo?: { endsAt: string } | null
  /** Staff only: two-step sign-in state. Ops stays locked until `verified` (the API enforces it). */
  staffMfa?: StaffMfaState
}

export interface StaffMfaState {
  required: boolean
  /** An authenticator app is set up (otherwise Ops asks to set one up first). */
  enabled: boolean
  /** This session entered a code recently enough (the API asks again after 12 hours). */
  verified: boolean
}

// --- Profiles ----------------------------------------------------------------------------

export type SocialPlatform =
  | 'linkedin'
  | 'instagram'
  | 'x'
  | 'facebook'
  | 'tiktok'
  | 'youtube'
  | 'whatsapp'
  | 'github'
  | 'telegram'
  | 'snapchat'

export interface SocialLink {
  id: Id
  platform: SocialPlatform
  /** Handle or full URL, as the owner typed it. */
  value: string
}

export interface CustomLink {
  id: Id
  title: string
  url: string
  /** PrimeIcons class, e.g. 'pi pi-globe'. */
  icon: string
}

export interface GalleryImage {
  id: Id
  /** Data URL or remote URL. Mock storage keeps small images as data URLs. */
  url: string
  caption: string
}

export interface EmbeddedVideo {
  id: Id
  title: string
  /** The page URL the owner pasted (YouTube or Vimeo). */
  url: string
}

export interface ProfileFile {
  id: Id
  name: string
  size: number
  type: string
  /** Data URL in mock storage; a signed URL from the API later. */
  url: string
}

export type CardTone = 'dark' | 'light'
export type CardStyle = 'default' | 'clay' | 'neu'

/** A moderation hold set by Kedak staff: why and when (the staff member stays internal). */
export interface StaffHold {
  reason: string
  at: string
}

export interface ProfileBranding {
  /** Hex colour used for the profile header and buttons. */
  accent: string
  /** Colour of the profile and company cards on the public page. */
  cardTone: CardTone
  /** Card design: default, clay (claymorphism) or neu (neumorphism). */
  cardStyle: CardStyle
  coverUrl: string | null
  logoUrl: string | null
}

export interface LeadCaptureSettings {
  enabled: boolean
  headline: string
  /** Which optional fields visitors are asked for (name and email are always asked). */
  fields: { phone: boolean; company: boolean; jobTitle: boolean; message: boolean }
  /** Show the form automatically when the profile opens. */
  autoPrompt: boolean
}

export interface CompanyProfile {
  name: string
  description: string
  website: string
  industry: string
  size: string
  address: string
  logoUrl: string | null
}

export interface Profile {
  id: Id
  /** Unique, URL-safe username; the public profile lives at /@{slug}. */
  slug: string
  /** Label shown only to the owner ("Work", "Freelance"...). */
  label: string
  isPrimary: boolean
  /**
   * The public page (/@{slug}) loads for anyone with the link. Unpublished = the link shows
   * "not available". Independent of `discoverable`.
   */
  isPublished: boolean
  /**
   * Search visibility ONLY: appear in Kedak people search, discovery and suggestions.
   * Turning it off never blocks the direct profile link.
   */
  discoverable: boolean
  /**
   * Kedak staff moderation holds (owner view only). While set, the owner can't publish the
   * profile / turn people search back on (the API answers 409 staff_hold).
   */
  staffHolds?: { publish: StaffHold | null; discovery: StaffHold | null }
  fullName: string
  jobTitle: string
  company: string
  bio: string
  photoUrl: string | null
  email: string
  phone: string
  website: string
  location: string
  /** Used by people search filters. */
  industry: string
  branding: ProfileBranding
  socialLinks: SocialLink[]
  customLinks: CustomLink[]
  gallery: GalleryImage[]
  videos: EmbeddedVideo[]
  files: ProfileFile[]
  leadCapture: LeadCaptureSettings
  companyProfile: CompanyProfile
  /** Show the owner's team on the public profile. */
  showTeam: boolean
  createdAt: string
  updatedAt: string
}

export type ProfileInput = Partial<Omit<Profile, 'id' | 'createdAt' | 'updatedAt'>>

// --- Connections -------------------------------------------------------------------------

export type ContactSource = 'exchange' | 'lead-form' | 'manual' | 'scan' | 'import'

export interface Tag {
  id: Id
  name: string
  /** One of the tag palette keys (see TAG_COLOURS). */
  colour: TagColour
}

export type TagColour = 'copper' | 'ink' | 'blue' | 'green' | 'purple' | 'red'

export interface ContactNote {
  id: Id
  body: string
  createdAt: string
}

export interface Contact {
  id: Id
  fullName: string
  email: string
  phone: string
  company: string
  jobTitle: string
  website: string
  location: string
  photoUrl: string | null
  source: ContactSource
  /** Which of the owner's profiles the contact came through. */
  profileId: Id | null
  tagIds: Id[]
  notes: ContactNote[]
  favourite: boolean
  /** Team member who owns the contact (team contacts). */
  ownerId: Id | null
  createdAt: string
  updatedAt: string
}

export type ContactInput = Partial<Omit<Contact, 'id' | 'createdAt' | 'updatedAt' | 'notes'>>

export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'converted' | 'archived'

export interface Lead {
  id: Id
  profileId: Id
  fullName: string
  email: string
  phone: string
  company: string
  jobTitle: string
  message: string
  status: LeadStatus
  /** Set once the lead is saved to contacts. */
  contactId: Id | null
  createdAt: string
}

export interface LeadSubmission {
  fullName: string
  email: string
  phone?: string
  company?: string
  jobTitle?: string
  message?: string
}

// --- Analytics ---------------------------------------------------------------------------

export type AnalyticsRange = '7d' | '30d' | '90d' | '12m'

export interface DailyPoint {
  date: string
  value: number
}

export interface LinkEngagement {
  linkId: Id
  label: string
  kind: 'social' | 'custom' | 'file' | 'video'
  clicks: number
}

export interface NetworkingAnalytics {
  range: AnalyticsRange
  totals: {
    views: number
    uniqueVisitors: number
    linkClicks: number
    exchanges: number
    leads: number
  }
  /** Same totals for the previous period, for change indicators. */
  previous: { views: number; linkClicks: number; exchanges: number; leads: number }
  views: DailyPoint[]
  exchanges: DailyPoint[]
  leads: DailyPoint[]
  links: LinkEngagement[]
  sources: { source: 'nfc' | 'qr' | 'link' | 'wallet' | 'email-signature'; count: number }[]
}

// --- Integrations ------------------------------------------------------------------------

export type IntegrationStatus = 'connected' | 'not-connected' | 'planned' | 'error'

export interface Integration {
  id: Id
  name: string
  description: string
  icon: string
  status: IntegrationStatus
  /** Planned integrations show their roadmap note instead of a connect button. */
  plannedNote?: string
  config: Record<string, string | boolean>
  connectedAt: string | null
}

// --- Sharing -----------------------------------------------------------------------------

export type CardStatus = 'active' | 'unassigned' | 'lost' | 'deactivated'

export interface NfcCard {
  id: Id
  /** Printed on the card; used to register it. */
  serial: string
  label: string
  finish: 'Black' | 'Silver' | 'Gold' | 'Signature'
  status: CardStatus
  profileId: Id | null
  /** Team member the card is assigned to (team cards). */
  memberId: Id | null
  taps: number
  lastTapAt: string | null
  registeredAt: string
}

// --- Team --------------------------------------------------------------------------------

export type TeamRoleKey = 'owner' | 'admin' | 'manager' | 'member'

export type TeamPermission =
  | 'team.manage'
  | 'members.invite'
  | 'members.remove'
  | 'roles.assign'
  | 'contacts.view-all'
  | 'contacts.export'
  | 'analytics.view-team'
  | 'cards.manage'
  | 'profiles.edit-team'

export interface TeamRole {
  key: TeamRoleKey
  name: string
  description: string
  permissions: TeamPermission[]
  /** Owner can't be edited. */
  locked: boolean
}

export type MemberStatus = 'active' | 'invited' | 'suspended'

export interface TeamMember {
  id: Id
  fullName: string
  email: string
  jobTitle: string
  photoUrl: string | null
  role: TeamRoleKey
  status: MemberStatus
  profileId: Id | null
  joinedAt: string | null
  invitedAt: string
  stats: { views: number; exchanges: number; leads: number }
  lastActiveAt: string | null
}

export interface Team {
  id: Id
  name: string
  logoUrl: string | null
  plan: 'starter' | 'business' | 'enterprise'
  seats: number
}

export interface TeamActivity {
  id: Id
  memberId: Id
  kind: 'joined' | 'lead' | 'exchange' | 'card-assigned' | 'profile-updated' | 'invited'
  summary: string
  createdAt: string
}
