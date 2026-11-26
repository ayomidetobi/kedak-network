/**
 * Ops & Admin types: the shapes the future `/connect/ops/*` API returns (see
 * docs/ops-api-requirements.md). camelCase, ISO 8601 dates, prefixed ids, money in minor units.
 *
 * One file, one section per area. Builders APPEND to their own section (or add a new one at the
 * end); don't reshape the shared section without telling the others.
 */
import type { StaffRole } from '../../stores/auth'
import type { DailyPoint } from '../../types/network'
import type { FeatureCategory, FeatureKey } from '../../features/catalog'
import type { LimitKey } from '../../features/plans'

// --- Shared --------------------------------------------------------------------------------

export type { StaffRole }

/** Plan keys, same as src/features/plans.ts. */
export type PlanKey = 'free' | 'pro' | 'team'

/** Money in minor units (cents). `currency` is ISO 4217, e.g. 'EUR'. */
export interface Money {
  amount: number
  currency: string
}

/** One cursor page. `nextCursor` is null on the last page; `total` when the API can count cheaply. */
export interface Paged<T> {
  data: T[]
  nextCursor: string | null
  total?: number
}

/** Query every list endpoint accepts. Filters are added per endpoint. */
export interface PageQuery {
  limit?: number
  cursor?: string | null
  q?: string
  sort?: string
}

/**
 * What the signed-in staff member may do with a record (computed by the API per request).
 * The UI hides or disables actions whose flag is false. Keys are per area (e.g. `suspend`).
 */
export type RecordPermissions = Record<string, boolean>

/** A light reference to an account, embedded in other records. */
export interface AccountRef {
  id: string
  name: string
  email: string
}

/** A light reference to a profile, embedded in other records. */
export interface ProfileRef {
  id: string
  slug: string
  name: string
}

// --- Accounts ------------------------------------------------------------------------------

export type AccountStatus = 'active' | 'suspended'

/**
 * A moderation hold staff put on a profile. While it is set, the owner can't undo the change
 * (republish, or turn people search back on) until staff lift it.
 */
export interface StaffHold {
  at: string
  reason: string
  /** Staff member's name at the time. */
  by: string
}

export interface OpsProfileSummary extends ProfileRef {
  /** Public at /@slug. */
  published: boolean
  /** Shows in people search / suggestions only (never affects /@slug). */
  discoverable: boolean
  isPrimary: boolean
  createdAt: string
  /** Unpublished by staff (null/absent: none). */
  publishHold?: StaffHold | null
  /** Hidden from people search by staff (null/absent: none). */
  discoveryHold?: StaffHold | null
}

/** `sort` values for GET /connect/ops/accounts. */
export type AccountSort = 'newest' | 'oldest' | 'name' | 'last_active'
/** `signedUp` filter: accounts created in the last 7 / 30 / 90 / 365 days. */
export type AccountSignupRange = '7d' | '30d' | '90d' | '365d'

/** Query for GET /connect/ops/accounts (q matches name, email and profile slugs). */
export interface AccountListQuery extends PageQuery {
  sort?: AccountSort
  plan?: PlanKey
  status?: AccountStatus
  /** true: owns at least one NFC card; false: none. */
  hasCards?: boolean
  signedUp?: AccountSignupRange
}

/** GET /connect/ops/accounts/summary: counts for the list's filter tiles. */
export interface OpsAccountStats {
  total: number
  free: number
  pro: number
  team: number
  suspended: number
  /** Created in the last 7 days. */
  new7d: number
}

/** Row in GET /connect/ops/accounts. */
export interface OpsAccountSummary {
  id: string
  name: string
  email: string
  plan: PlanKey
  status: AccountStatus
  createdAt: string
  lastActiveAt: string | null
  profileCount: number
  cardCount: number
  /** Team the account belongs to (owner or member), if any. */
  teamId: string | null
}

/** GET /connect/ops/accounts/{id}. */
export interface OpsAccountDetail extends OpsAccountSummary {
  emailVerified: boolean
  provider: 'email' | 'google'
  profiles: OpsProfileSummary[]
  subscriptionId: string | null
  suspendedReason: string | null
  permissions: RecordPermissions
}

/**
 * Flags in `OpsAccountRecord.permissions` (computed per request for the signed-in staff member):
 * ops and admin: canSuspend, canResetPassword, canModerate (profile publish / people search);
 * admin only: canComp, canOverride, canDelete.
 */
export type AccountPermission =
  'canSuspend' | 'canResetPassword' | 'canModerate' | 'canComp' | 'canOverride' | 'canDelete'

/** A plan given by Kedak (manual provider, no charge). */
export interface OpsPlanComp {
  plan: Exclude<PlanKey, 'free'>
  /** Plan drops back to Free at this time; null = until ended by staff. */
  endsAt: string | null
  reason: string | null
  grantedBy: string | null
  grantedAt: string | null
}

/** The subscription that gives the account its plan (its own, or the team's). */
export interface OpsAccountSubscription {
  id: string
  plan: Exclude<PlanKey, 'free'>
  status: SubscriptionStatus
  provider: SubscriptionProvider
  interval: BillingInterval
  amount: Money
  quantity: number
  /** null when the provider hasn’t reported a period end yet. */
  currentPeriodEnd: string | null
  cancelAtPeriodEnd: boolean
  /** Set when provider is `manual` (a comp). */
  comp: OpsPlanComp | null
  /** The plan comes from a team this account is a member of (billed to the owner). */
  viaTeam: AccountRef | null
}

/** One of the account's NFC cards. */
export interface OpsAccountCard {
  id: string
  serial: string
  status: CardStatus
  profile: ProfileRef | null
  taps: number
  lastTapAt: string | null
}

/** The team the account belongs to. */
export interface OpsAccountTeam {
  id: string
  name: string
  role: TeamMemberRole
  owner: AccountRef
  seats: number
  seatsUsed: number
  joinedAt: string
}

export type FeatureOverrideMode = 'grant' | 'revoke'

/** Per-account entitlement override (admin): grant a feature the plan lacks, or revoke one. */
export interface OpsFeatureOverride {
  /** Feature key from src/features/catalog.ts, e.g. `contacts.export`. */
  feature: string
  mode: FeatureOverrideMode
  note: string | null
  /** The override stops applying after this time; null = until removed. */
  expiresAt: string | null
  createdAt: string
  createdBy: string
}

/** GET /connect/ops/accounts/{id}: the account with everything its ops page shows. */
export interface OpsAccountRecord extends OpsAccountDetail {
  subscription: OpsAccountSubscription | null
  cards: OpsAccountCard[]
  team: OpsAccountTeam | null
  featureOverrides: OpsFeatureOverride[]
  /** When the last staff-sent password reset went out (null: never). */
  passwordResetSentAt: string | null
  /** Next reset allowed after this time (10-minute cooldown); null: available now. */
  passwordResetAvailableAt: string | null
  /** Why the account can't be deleted right now (owns a team with members, paid plan); null: it can. */
  deleteBlockedReason: string | null
  /** How the account first found Kedak Connect (first touch); null when not recorded. */
  attribution: OpsAccountAttribution | null
  /** Business card designer downloads this calendar month (UTC). */
  printCardDownloadsThisMonth: number
}

/** First-touch acquisition, sent once by the Connect site after sign-up. */
export interface OpsAccountAttribution {
  utmSource: string | null
  utmMedium: string | null
  utmCampaign: string | null
  referrerDomain: string | null
  /** First page seen (path only, no query string). */
  landingPath: string | null
  firstSeenAt: string | null
  recordedAt: string | null
}

/** POST /connect/ops/accounts/{id}/profiles/{profileId}/moderation. */
export type ProfileModerationAction =
  'unpublish' | 'republish' | 'hide_from_discovery' | 'restore_discovery'

/** PUT /connect/ops/accounts/{id}/comp. */
export interface CompPlanInput {
  plan: Exclude<PlanKey, 'free'>
  /** ISO date-time in the future, or null for no end date. */
  endsAt: string | null
  reason: string
}

/** PUT /connect/ops/accounts/{id}/entitlements/{feature}. */
export interface FeatureOverrideInput {
  feature: string
  mode: FeatureOverrideMode
  note: string
  expiresAt: string | null
}

/** POST /connect/ops/accounts/{id}/password-reset. */
export interface PasswordResetResult {
  sentTo: string
  sentAt: string
  availableAt: string
}

// --- Cards ---------------------------------------------------------------------------------

/**
 * unclaimed: in stock, no owner. active: claimed and pointing at a profile. unassigned: claimed
 * but no profile chosen. lost: reported lost by the owner or ops. deactivated: switched off.
 */
export type CardStatus = 'unclaimed' | 'active' | 'unassigned' | 'lost' | 'deactivated'

/** Row and detail for GET /connect/ops/cards(/{id}). */
export interface OpsCard {
  id: string
  /** Printed/programmed serial, e.g. KD-NFC-004812. The card URL is /c/{serial}. */
  serial: string
  status: CardStatus
  owner: AccountRef | null
  profile: ProfileRef | null
  teamId: string | null
  /** Production batch label, e.g. B-2026-07. */
  batch: string
  taps: number
  lastTapAt: string | null
  claimedAt: string | null
  createdAt: string
  permissions?: RecordPermissions
  /** Stored extras (optional so older stored mock rows stay valid; the API always sends finish). */
  finish?: CardFinish
  notes?: string | null
  /** Set when ops released the card from its owner (a released card counts as claimed once). */
  releasedAt?: string | null
}

/** Metal finish, same values as the backend `CardFinish` (apps/connect_cards/models.py). */
export type CardFinish = 'Black' | 'Silver' | 'Gold' | 'Signature'

/** A light reference to a team, embedded in cards. */
export interface TeamRef {
  id: string
  name: string
}

export type CardSort = 'newest' | 'serial' | 'last_tap' | 'most_taps'

/** Filters for GET /connect/ops/cards (and export.csv). */
export interface CardFilters {
  q?: string
  status?: CardStatus
  batch?: string
  teamId?: string
  finish?: CardFinish
  sort?: CardSort
}

export type CardQuery = PageQuery & CardFilters

/** Row in GET /connect/ops/cards. */
export interface OpsCardRow extends OpsCard {
  finish: CardFinish
  team: TeamRef | null
}

/** What the signed-in staff member may do with a card (see services/cards.ts `cardPermissions`). */
export interface CardPermissions {
  markLost: boolean
  deactivate: boolean
  reactivate: boolean
  /** Remove the owner (back to stock). Ops, admin. */
  release: boolean
  /** Move the card to another account. Ops, admin. */
  reassign: boolean
  /** Admin, and only cards that were never claimed. */
  delete: boolean
  /** Owner shown as a link to the account page (ops, admin); production sees plain text. */
  viewOwner: boolean
}

/** GET /connect/ops/cards/{id}. */
export interface OpsCardDetail extends Omit<OpsCardRow, 'permissions'> {
  notes: string | null
  releasedAt: string | null
  /** The fixed URL programmed on the card: https://<connect site>/c/{serial}. */
  url: string
  /** Audit entries for this card, newest first. */
  history: AuditEntry[]
  permissions: CardPermissions
}

/** GET /connect/ops/cards/summary: stat tiles and filter options. */
export interface OpsCardSummary {
  counts: Record<CardStatus, number> & { total: number }
  batches: { label: string; count: number }[]
  teams: TeamRef[]
  finishes: CardFinish[]
  /** Highest serial number in the inventory + 1 (default start for a range). */
  nextSerialNumber: number
}

export type CardStatusAction = 'lose' | 'deactivate' | 'reactivate'

/** POST /connect/ops/cards/batches body. */
export type CardBatchInput = (
  { mode: 'range'; start: number; count: number } | { mode: 'list'; serials: string[] }
) & {
  batch: string
  finish?: CardFinish | null
  notes?: string | null
  /** Add the new serials and skip duplicates (else 422 `duplicate_serials`). */
  skipDuplicates?: boolean
}

/** POST /connect/ops/cards/batches?dryRun=true: what would happen. */
export interface CardBatchPreview {
  /** New serials that would be added, in order. */
  serials: string[]
  first: string | null
  last: string | null
  /** Serials given more than once (list mode). */
  duplicatesInInput: string[]
  /** Serials already in the inventory. */
  existing: string[]
  /** Lines that aren't a KD-NFC-000000 serial (1-based line numbers). */
  invalid: { line: number; value: string }[]
}

/** POST /connect/ops/cards/batches -> 201. */
export interface CardBatchResult {
  batch: string
  added: number
  skipped: string[]
  first: string | null
  last: string | null
}

/** GET /connect/ops/accounts?q=&limit=8 as used by the card reassign picker. */
export interface CardAccountOption extends AccountRef {
  status: AccountStatus
  plan: PlanKey
  teamId: string | null
}

// --- Teams ---------------------------------------------------------------------------------

export type TeamMemberRole = 'owner' | 'admin' | 'member'

export interface OpsTeamMember extends AccountRef {
  role: TeamMemberRole
  joinedAt: string
}

/** Row in GET /connect/ops/teams. */
export interface OpsTeamSummary {
  id: string
  name: string
  owner: AccountRef
  seats: number
  seatsUsed: number
  createdAt: string
}

/** GET /connect/ops/teams/{id}. */
export interface OpsTeamDetail extends OpsTeamSummary {
  members: OpsTeamMember[]
  subscriptionId: string | null
  permissions: RecordPermissions
}

/** active: members have the Team plan. suspended: admin switched the team off (members on Free). */
export type TeamStatus = 'active' | 'suspended'
export type TeamSort = 'newest' | 'oldest' | 'name' | 'seats_used'
/** Billing filter: the team subscription's status, or `none` (no live subscription). */
export type TeamBillingFilter = SubscriptionStatus | 'none'

export interface TeamFilters {
  q?: string
  billing?: TeamBillingFilter
  /** full: every seat used. available: at least one free seat. */
  seats?: 'full' | 'available'
  status?: TeamStatus
  sort?: TeamSort
}

export type TeamQuery = PageQuery & TeamFilters

/** The team's subscription as embedded in team payloads. */
export interface TeamSubscriptionRef {
  id: string
  status: SubscriptionStatus
  interval: BillingInterval
  quantity: number
}

/**
 * Fields the API adds to every team payload. Kept apart from OpsTeamSummary so the stored mock
 * teams (fixtures.ts MockTeam) stay valid.
 */
export interface OpsTeamExtras {
  status: TeamStatus
  plan: PlanKey
  /** Admins (owner included) and plain members. */
  roleCounts: Record<TeamMemberRole, number>
  subscription: TeamSubscriptionRef | null
}

/** Row in GET /connect/ops/teams. */
export type OpsTeamRow = OpsTeamSummary & OpsTeamExtras

export interface OpsTeamMemberRow extends OpsTeamMember {
  /** The member's account status. */
  status: AccountStatus
}

export interface TeamPermissions {
  /** Admin. */
  changeSeats: boolean
  /** Admin; needs another active member. */
  transferOwner: boolean
  /** Admin, active teams. */
  suspend: boolean
  /** Admin, suspended teams. */
  reactivate: boolean
}

/** GET /connect/ops/teams/{id}. */
export interface OpsTeam extends Omit<OpsTeamDetail, 'members' | 'permissions'>, OpsTeamExtras {
  members: OpsTeamMemberRow[]
  suspendedAt: string | null
  suspendedReason: string | null
  /** Cards registered to the team (first 100). */
  cards: OpsCardRow[]
  cardCount: number
  permissions: TeamPermissions
}

// --- Subscriptions -------------------------------------------------------------------------

export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled'
export type SubscriptionProvider = 'stripe' | 'manual'
export type BillingInterval = 'month' | 'year'

/** Row in GET /connect/ops/subscriptions. `amount` is per interval (all seats for Team). */
export interface OpsSubscription {
  id: string
  account: AccountRef
  plan: Exclude<PlanKey, 'free'>
  status: SubscriptionStatus
  provider: SubscriptionProvider
  /** Stripe subscription id (sub_…) or null for manual / comped plans. */
  providerRef: string | null
  interval: BillingInterval
  amount: Money
  /** Team plan: seats billed. 1 for Pro. */
  quantity: number
  /** Null for a comp without an end date and for ended Stripe subscriptions. */
  currentPeriodEnd: string | null
  cancelAtPeriodEnd: boolean
  createdAt: string
  teamId: string | null
  /**
   * For the requesting staff member (list and write responses): `cancel` (cancel at period
   * end), `resume`, `end` (end a manual comp now). All false for Stripe subscriptions (Stripe is
   * the source of truth; changes arrive by webhook) and for ops (admin only).
   */
  permissions?: RecordPermissions
}

/** Filters for GET /connect/ops/subscriptions (plus PageQuery `q`, `sort`). */
export interface SubscriptionFilters {
  plan?: Exclude<PlanKey, 'free'>
  status?: SubscriptionStatus
  provider?: SubscriptionProvider
  interval?: BillingInterval
}

/** `renewal`: current period end, soonest first. `newest`: created. `amount`: highest first. */
export type SubscriptionSort = 'renewal' | 'newest' | 'amount'

export type SubscriptionQuery = PageQuery & SubscriptionFilters & { sort?: SubscriptionSort }

/** GET /connect/ops/subscriptions/stats (whole table, ignores list filters). */
export interface OpsSubscriptionStats {
  active: number
  trialing: number
  pastDue: number
  canceled: number
  /** Manual (comped / support-made) subscriptions, any status (= ?provider=manual). */
  manual: number
  /** Same rule as the overview: active + past_due, yearly / 12, EUR minor units. */
  mrr: Money
}

// --- Plans & features ----------------------------------------------------------------------

export type { FeatureKey, FeatureCategory } from '../../features/catalog'
export type { LimitKey } from '../../features/plans'
export type OverrideMode = FeatureOverrideMode

/** A staff member referenced by a record (who last changed a flag). */
export interface StaffRef {
  id: string
  name: string
  email: string
}

/** One plan in GET /connect/ops/plans (catalogue from features.py; prices and Free's visibility editable). */
export interface OpsPlan {
  key: PlanKey
  name: string
  audience: 'individual' | 'team'
  tagline: string
  /** Price is per member (Team). */
  perMember: boolean
  /** List price per month (per member for Team). Zero for Free. */
  monthly: Money
  /** Price per month with yearly billing (monthly less `yearlyDiscountPercent`). */
  yearlyPerMonth: Money
  /** Amount charged per year (per member for Team). */
  yearly: Money
  yearlyDiscountPercent: number
  /** `null` = unlimited. */
  limits: Record<LimitKey, number | null>
  /** Feature keys the plan includes (catalogue order). */
  features: FeatureKey[]
  /** Active accounts on this plan right now (Team counts every member). */
  accountCount: number
  /** Shown on the public pricing and sign-up pages. Only Free can be hidden. */
  visible: boolean
  /** Who last changed this plan's price or visibility (null = never, catalogue default). */
  updatedBy: StaffRef | null
  updatedAt: string | null
  permissions: { editPrice: boolean; toggleVisibility: boolean }
  /**
   * Write responses only: whether Stripe got the new prices (null = nothing to send). False when
   * Stripe isn't configured or refused; stripeMessage says what to do. The change is saved anyway.
   */
  stripeSynced?: boolean | null
  stripeMessage?: string | null
}

/** GET /connect/ops/plans: the plans plus the yearly discount they share. */
export interface OpsPlanCatalogue {
  plans: OpsPlan[]
  /** Percent off the monthly price with yearly billing (every paid plan), 0–50. */
  yearlyDiscountPercent: number
  discountUpdatedBy: StaffRef | null
  discountUpdatedAt: string | null
  /** PUT /plans/discount responses only (see OpsPlan.stripeSynced). */
  stripeSynced?: boolean | null
  stripeMessage?: string | null
}

/** PATCH /connect/ops/plans/{key} body. */
export interface PlanUpdateInput {
  /** New list price per month (per seat for Team), minor units. Paid plans only. */
  monthlyPrice?: Money
  /** Free only. */
  visible?: boolean
}

/**
 * One feature's global release state (GET /connect/ops/features). Effective = `override` when
 * set (FeatureFlag row), otherwise `defaultEnabled` (catalogue, or CONNECT_FEATURE_FLAGS env).
 */
export interface OpsFeatureFlag {
  key: FeatureKey
  label: string
  description: string
  category: FeatureCategory
  plans: PlanKey[]
  enabled: boolean
  defaultEnabled: boolean
  /** Where the default comes from: the catalogue, or the server's env override. */
  defaultSource: 'catalog' | 'env'
  /** The DB override (FeatureFlag row), or null when the default applies. */
  override: boolean | null
  /** Last change to the override (null when never set or reset). */
  updatedBy: StaffRef | null
  updatedAt: string | null
  /** Active per-account overrides for this feature. */
  grants: number
  revokes: number
}

/**
 * One per-account exception across all accounts (GET /connect/ops/overrides): the Accounts
 * section's OpsFeatureOverride plus the account it belongs to. Set and removed on the account
 * page (PUT/DELETE /connect/ops/accounts/{id}/entitlements/{feature}).
 */
export interface OpsEntitlementOverride extends OpsFeatureOverride {
  /** `<accountId>:<feature>` (one override per account and feature). */
  id: string
  account: AccountRef
  featureLabel: string
  permissions?: RecordPermissions
}

export interface OverrideFilters {
  feature?: FeatureKey
  mode?: OverrideMode
}

export type OverrideQuery = PageQuery & OverrideFilters & { sort?: 'newest' | 'expiring' }

// --- Audit log -----------------------------------------------------------------------------

export type AuditTargetType = 'account' | 'card' | 'team' | 'subscription' | 'plan' | 'feature'

/** The staff member who acted (or `system` for automatic changes). */
export interface AuditActor {
  id: string
  name: string
  email: string
  role: StaffRole | 'system'
}

export interface AuditTarget {
  type: AuditTargetType
  id: string
  /** Human label at the time of the action (email, serial, team name…). */
  label: string
}

/** One change: field -> before/after. */
export type AuditChanges = Record<string, { from: unknown; to: unknown }>

/** Row in GET /connect/ops/audit. `action` is `<area>.<verb>`, e.g. `account.suspend`. */
export interface AuditEntry {
  id: string
  at: string
  actor: AuditActor
  action: string
  target: AuditTarget
  changes: AuditChanges | null
  /** Optional free-text reason the staff member gave. */
  note: string | null
}

/**
 * Filters for GET /connect/ops/audit (and the CSV export). `q` searches notes and target
 * labels. `action` is an exact action or an area prefix (`account.*`). `from`/`to` are ISO
 * date-times (inclusive / exclusive).
 */
export interface AuditFilters {
  actor?: string
  action?: string
  targetType?: AuditTargetType
  target?: string
  from?: string
  to?: string
}

export type AuditQuery = PageQuery & AuditFilters

// --- Overview ------------------------------------------------------------------------------

/** GET /connect/ops/overview. */
export interface OpsOverview {
  accounts: {
    total: number
    active: number
    suspended: number
    new7d: number
    new30d: number
  }
  /** Active accounts on each paid plan (Team counts every member, billed to the owner). */
  paid: { pro: number; team: number }
  /** Monthly recurring revenue: active subscriptions, yearly ones divided by 12. */
  mrr: Money
  profiles: { total: number; published: number; discoverable: number }
  cards: Record<CardStatus, number> & { total: number }
  /** Sign-ups per week, oldest first (12 weeks; `date` = start of the week). */
  signups: DailyPoint[]
  /** Demo requests waiting for a decision. */
  demoRequests?: { pending: number }
  generatedAt: string
}

// --- Audience & acquisition ----------------------------------------------------------------

/** GET /connect/ops/audience?range= (cached 5 min server-side). */
export type AudienceRange = '7d' | '30d' | '90d' | '12m'

export interface AudienceCampaign {
  source: string | null
  medium: string | null
  campaign: string | null
}

export interface OpsAudience {
  range: AudienceRange
  from: string
  to: string
  /** Profile views (public pages and NFC taps; bots and repeat views excluded). */
  visits: {
    total: number
    countries: { country: string | null; views: number }[]
    devices: { device: 'mobile' | 'tablet' | 'desktop' | null; views: number }[]
    os: { os: string | null; views: number }[]
    browsers: { browser: string | null; views: number }[]
    campaigns: (AudienceCampaign & { views: number })[]
    referrers: { domain: string | null; views: number }[]
    /** Views beyond the top 50 rows of each breakdown. */
    countriesOther: number
    devicesOther: number
    osOther: number
    browsersOther: number
    campaignsOther: number
    referrersOther: number
  }
  /** Connect sign-ups in the range by first touch; paid = paying Pro/Team now. */
  signups: {
    total: number
    paid: number
    campaigns: (AudienceCampaign & { signups: number; paid: number })[]
  }
  generatedAt: string
}

// --- Demo requests (docs/ops-api-requirements.md#demo-requests) ---------------------------------

export type DemoRequestStatus = 'pending' | 'approved' | 'declined' | 'revoked' | 'expired'
export type DemoRequestSort = 'newest' | 'oldest'
export type DemoTeamSize = '1-10' | '11-50' | '51-200' | '201-1000' | '1000+'

/** The approved request's one-time link and demo session. */
export interface DemoAccessInfo {
  id: string
  /** unused: link not opened yet; active: demo running; ended: 7 days over; expired: link unused in 72 h. */
  state: 'unused' | 'active' | 'ended' | 'revoked' | 'expired'
  linkExpiresAt: string
  firstUsedAt: string | null
  endsAt: string | null
  /** Emails sent with a link (approval + at most one resend). */
  sends: number
  lastSentAt: string | null
  /** Set while the 10-minute resend cooldown runs. */
  resendAvailableAt: string | null
}

export interface OpsDemoRequest {
  id: string
  name: string
  email: string
  company: string
  teamSize: DemoTeamSize
  message: string
  source: string | null
  status: DemoRequestStatus
  createdAt: string
  decidedAt: string | null
  decidedBy: AccountRef | null
  declineNote: string | null
  access: DemoAccessInfo | null
  permissions: { approve: boolean; decline: boolean; revoke: boolean; resend: boolean }
}

export interface DemoRequestFilters {
  q?: string
  status?: DemoRequestStatus
  sort?: DemoRequestSort
}

export type DemoRequestQuery = PageQuery & DemoRequestFilters

export interface DemoRequestPage extends Paged<OpsDemoRequest> {
  counts: Record<DemoRequestStatus, number>
  /** Staff notification emails today (capped per UTC day; skipped ones are only logged). */
  notifications: { sentToday: number; skippedToday: number; dailyCap: number }
}
