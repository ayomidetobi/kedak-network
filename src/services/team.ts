/**
 * Team: the account's team, members, invitations, roles, activity, team contacts, analytics
 * and team card assignment, served by the Kedak Connect API (docs/networking-api-requirements.md#team-management):
 *   - GET/POST/PATCH/DELETE /connect/team                  (getTeam, createTeam, updateTeam)
 *   - POST /connect/team/plan                              (changePlan)
 *   - GET /connect/team/me                                 (getTeamContext: my member + permissions)
 *   - GET /connect/team/members?q=&role=&status=&sort=     (listTeamMembers, findTeamMembers)
 *   - GET/PATCH/DELETE /connect/team/members/{id}          (getTeamMember, updateMemberRole,
 *                                                           setMemberStatus, removeMember)
 *   - POST /connect/team/members/bulk-role                 (bulkUpdateRoles)
 *   - POST /connect/team/invitations                       (inviteMember; the API sends the email)
 *   - POST /connect/team/invitations/{memberId}/resend     (resendInvite)
 *   - DELETE /connect/team/invitations/{memberId}          (revokeInvite)
 *   - GET /connect/team/invitations/{token}, POST .../accept (lookupInvitation, acceptInvitation)
 *   - GET/PUT /connect/team/roles, POST /connect/team/roles/reset (listRoles, saveRoles, resetRoles)
 *   - GET /connect/team/activity?memberId=                 (listTeamActivity)
 *   - GET /connect/team/contacts?q=&ownerId=&source=&page= (listTeamContacts)
 *   - PATCH /connect/team/contacts/{id}                    (reassignTeamContact, setTeamContactShared)
 *   - GET /connect/team/contacts/export.csv                (exportTeamContactsCsv)
 *   - GET /connect/team/analytics?range=                   (getTeamAnalytics)
 *   - GET /connect/team/cards, PATCH /connect/team/cards/{id} (listTeamCards, assignTeamCard,
 *                                                           setTeamCardStatus)
 *   - public GET /connect/public/profiles/{slug}/team      (getPublicTeam)
 *
 * The API enforces every permission rule (403 `forbidden`, 409 `last_owner`, ...); the role
 * helpers here only mirror them so the UI can hide actions the caller can't take.
 */
import type {
  AnalyticsRange,
  CardStatus,
  Contact,
  ContactSource,
  MemberStatus,
  NfcCard,
  Team,
  TeamActivity,
  TeamMember,
  TeamPermission,
  TeamRole,
  TeamRoleKey,
} from '../types/network'
import { NotFoundError, ServiceError } from './errors'
import { del, download, get, patch, post, put } from './http'

export const DEFAULT_ROLES: TeamRole[] = [
  {
    key: 'owner',
    name: 'Owner',
    description: 'Full control, including billing and deleting the team.',
    permissions: [
      'team.manage',
      'members.invite',
      'members.remove',
      'roles.assign',
      'contacts.view-all',
      'contacts.export',
      'analytics.view-team',
      'cards.manage',
      'profiles.edit-team',
    ],
    locked: true,
  },
  {
    key: 'admin',
    name: 'Admin',
    description: 'Manages members, roles, cards and team profiles.',
    permissions: [
      'members.invite',
      'members.remove',
      'roles.assign',
      'contacts.view-all',
      'contacts.export',
      'analytics.view-team',
      'cards.manage',
      'profiles.edit-team',
    ],
    locked: false,
  },
  {
    key: 'manager',
    name: 'Manager',
    description: 'Sees team contacts and analytics; invites members.',
    permissions: ['members.invite', 'contacts.view-all', 'analytics.view-team'],
    locked: false,
  },
  {
    key: 'member',
    name: 'Member',
    description: 'Manages their own profile, contacts and card.',
    permissions: [],
    locked: false,
  },
]

/** Every permission, in display order (the permission matrix rows). */
export const ALL_PERMISSIONS: TeamPermission[] = [...DEFAULT_ROLES[0]!.permissions]

/** Owner-only permission: never granted to other roles. */
export const OWNER_ONLY_PERMISSIONS: TeamPermission[] = ['team.manage']

/** A contact collected by a team member. `shared` = visible to the whole team. */
export interface TeamContact extends Contact {
  shared: boolean
}

interface CursorPage<T> {
  data: T[]
  nextCursor: string | null
}

const PAGE_LIMIT = 100
const MAX_PAGES = 20

/** Every page of a cursor list (team lists are small; capped as a safety net). */
async function allPages<T>(url: string, params: Record<string, unknown> = {}): Promise<T[]> {
  const rows: T[] = []
  let cursor: string | null = null
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result: CursorPage<T> = await get<CursorPage<T>>(url, {
      ...params,
      limit: PAGE_LIMIT,
      ...(cursor ? { cursor } : {}),
    })
    rows.push(...result.data)
    cursor = result.nextCursor
    if (!cursor) break
  }
  return rows
}

/** No team (404 `no_team`) or no team plan (403 feature_*): callers outside a team see nothing. */
function isOutsideTeam(error: unknown): boolean {
  if (error instanceof NotFoundError) return true
  return error instanceof ServiceError && error.code.startsWith('feature_')
}

function clean<T extends Record<string, unknown>>(params: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    ),
  ) as Partial<T>
}

// --- Core reads (used by other modules) --------------------------------------------------

export async function getTeam(): Promise<Team | null> {
  try {
    return await get<Team>('/connect/team')
  } catch (error) {
    if (error instanceof NotFoundError) return null
    throw error
  }
}

export async function listTeamMembers(): Promise<TeamMember[]> {
  try {
    return await allPages<TeamMember>('/connect/team/members')
  } catch (error) {
    if (isOutsideTeam(error)) return []
    throw error
  }
}

export async function listRoles(): Promise<TeamRole[]> {
  const result = await get<{ data: TeamRole[] }>('/connect/team/roles')
  return result.data
}

/** Team activity, newest first; `memberId` narrows it to one member. */
export async function listTeamActivity(memberId?: string): Promise<TeamActivity[]> {
  return allPages<TeamActivity>('/connect/team/activity', clean({ memberId }))
}

/** Public team directory shown on a profile with `showTeam` on (active members only). */
export interface PublicTeamMember {
  id: string
  fullName: string
  jobTitle: string
  photoUrl: string | null
}

/**
 * The public team directory of the profile `slug` (the argument used to be the owner's account
 * id; the API looks the team up from the profile). Null when the profile doesn't show a team.
 */
export async function getPublicTeam(
  slug: string,
): Promise<{ name: string; members: PublicTeamMember[] } | null> {
  try {
    return await get<{ name: string; members: PublicTeamMember[] }>(
      `/connect/public/profiles/${encodeURIComponent(slug)}/team`,
    )
  } catch (error) {
    if (error instanceof NotFoundError) return null
    throw error
  }
}

// --- Access ------------------------------------------------------------------------------

/** Who I am in the team and what I may do. `me` is null when there's no team. */
export interface TeamContext {
  team: Team | null
  me: TeamMember | null
  role: TeamRole | null
  permissions: TeamPermission[]
}

export async function getTeamContext(): Promise<TeamContext> {
  try {
    return await get<TeamContext>('/connect/team/me')
  } catch (error) {
    if (error instanceof NotFoundError) return { team: null, me: null, role: null, permissions: [] }
    throw error
  }
}

// --- Team --------------------------------------------------------------------------------

export const PLAN_SEATS: Record<Team['plan'], number> = {
  starter: 5,
  business: 25,
  enterprise: 100,
}

/** Creates the team with the signed-in user as its Owner (accounts start without a team). */
export async function createTeam(input: { name: string }): Promise<Team> {
  return post<Team>('/connect/team', { name: input.name })
}

export async function updateTeam(input: { name: string }): Promise<Team> {
  return patch<Team>('/connect/team', { name: input.name })
}

/**
 * Changes the team tier, keeping the current seats. Seat changes need billing: the API answers
 * 503 (PendingIntegrationError) until Kedak billing is live.
 */
export async function changePlan(plan: Team['plan']): Promise<Team> {
  const current = await get<Team>('/connect/team')
  return post<Team>('/connect/team/plan', { plan, seats: current.seats })
}

// --- Members -----------------------------------------------------------------------------

export type MemberSort = 'role' | 'name' | 'recent' | 'activity'

export interface MemberFilters {
  q?: string
  role?: TeamRoleKey | null
  status?: MemberStatus | null
  sort?: MemberSort
}

/** Members filtered and sorted by the API. */
export async function findTeamMembers(filters: MemberFilters = {}): Promise<TeamMember[]> {
  return allPages<TeamMember>(
    '/connect/team/members',
    clean({
      q: filters.q?.trim(),
      role: filters.role,
      status: filters.status,
      sort: filters.sort ?? 'role',
    }),
  )
}

export async function getTeamMember(id: string): Promise<TeamMember> {
  return get<TeamMember>(`/connect/team/members/${encodeURIComponent(id)}`)
}

/** Seats taken: every member, invited and suspended ones included (they keep their seat). */
export function seatsUsedBy(list: TeamMember[]): number {
  return list.length
}

export interface InviteInput {
  fullName: string
  email: string
  role: TeamRoleKey
}

/** Invites a member; the API sends the invitation email (one per invite). */
export async function inviteMember(input: InviteInput): Promise<TeamMember> {
  return post<TeamMember>('/connect/team/invitations', {
    fullName: input.fullName.trim(),
    email: input.email.trim(),
    role: input.role,
  })
}

/** Sends a new invitation email (new link; at most once per 10 minutes per person). */
export async function resendInvite(id: string): Promise<void> {
  await post<void>(`/connect/team/invitations/${encodeURIComponent(id)}/resend`)
}

/** Cancels a pending invitation and frees the seat. */
export async function revokeInvite(id: string): Promise<void> {
  await del(`/connect/team/invitations/${encodeURIComponent(id)}`)
}

export interface InvitationLookup {
  teamName: string
  inviterName: string
  email: string
  role: TeamRoleKey
  expiresAt: string
}

/** Invitee side: what the emailed link is for (410 `expired` when used, replaced or expired). */
export async function lookupInvitation(token: string): Promise<InvitationLookup> {
  return get<InvitationLookup>(`/connect/team/invitations/${encodeURIComponent(token)}`)
}

/** Invitee side: joins the team (the signed-in email must match the invitation). */
export async function acceptInvitation(token: string): Promise<TeamMember> {
  return post<TeamMember>('/connect/team/invitations/accept', { token })
}

/**
 * Why `actor` can't give `target` the `role`, or null when the change looks allowed (mirrors
 * the API so the UI can disable choices; the API has the final say).
 */
export function roleChangeProblem(
  actor: TeamMember,
  target: TeamMember,
  role: TeamRoleKey,
  ownerCount = 2,
): string | null {
  if (target.id === actor.id) return 'You can’t change your own role. Ask another admin or owner.'
  if (target.role === role) return null
  if ((role === 'owner' || target.role === 'owner') && actor.role !== 'owner') {
    return 'Only an owner can give or take away the Owner role.'
  }
  if (target.role === 'owner' && target.status === 'active' && ownerCount <= 1) {
    return 'A team needs at least one owner. Make someone else an owner first.'
  }
  if (role === 'owner' && target.status !== 'active')
    return 'Only active members can become owners.'
  return null
}

export async function updateMemberRole(id: string, role: TeamRoleKey): Promise<TeamMember> {
  return patch<TeamMember>(`/connect/team/members/${encodeURIComponent(id)}`, { role })
}

export interface BulkRoleResult {
  updated: TeamMember[]
  skipped: { id: string; fullName: string; reason: string }[]
}

/** Changes the role of several members; ones that break a rule are skipped with the reason. */
export async function bulkUpdateRoles(ids: string[], role: TeamRoleKey): Promise<BulkRoleResult> {
  return post<BulkRoleResult>('/connect/team/members/bulk-role', { ids, role })
}

/** Suspend (keeps data, blocks access) or reactivate a member. */
export async function setMemberStatus(
  id: string,
  status: 'active' | 'suspended',
): Promise<TeamMember> {
  return patch<TeamMember>(`/connect/team/members/${encodeURIComponent(id)}`, { status })
}

/**
 * Removes a member (or cancels an invitation). Their cards are unassigned and their team
 * contacts move to the person removing them, so nothing the team collected is lost.
 */
export async function removeMember(id: string): Promise<void> {
  await del(`/connect/team/members/${encodeURIComponent(id)}`)
}

// --- Roles -------------------------------------------------------------------------------

export interface RoleEdit {
  key: TeamRoleKey
  description: string
  permissions: TeamPermission[]
}

/** Saves role descriptions and permissions. The Owner role is locked and never changes. */
export async function saveRoles(edits: RoleEdit[]): Promise<TeamRole[]> {
  const result = await put<{ data: TeamRole[] }>('/connect/team/roles', { roles: edits })
  return result.data
}

export async function resetRoles(): Promise<TeamRole[]> {
  const result = await post<{ data: TeamRole[] }>('/connect/team/roles/reset')
  return result.data
}

// --- Team contacts -----------------------------------------------------------------------

export interface TeamContactFilters {
  q?: string
  ownerId?: string | null
  source?: ContactSource | null
  page?: number
  pageSize?: number
}

export interface TeamContactPage {
  data: TeamContact[]
  total: number
  page: number
  pageSize: number
}

const PAGE_SIZES = [10, 20, 50]

function contactParams(filters: TeamContactFilters) {
  return clean({ q: filters.q?.trim(), ownerId: filters.ownerId, source: filters.source })
}

/** Contacts I may see: all of them with contacts.view-all, otherwise mine plus shared ones. */
export async function listTeamContacts(filters: TeamContactFilters = {}): Promise<TeamContactPage> {
  const pageSize = PAGE_SIZES.includes(filters.pageSize ?? 10) ? (filters.pageSize ?? 10) : 10
  return get<TeamContactPage>('/connect/team/contacts', {
    ...contactParams(filters),
    page: Math.max(filters.page ?? 1, 1),
    pageSize,
  })
}

export async function reassignTeamContact(id: string, ownerId: string): Promise<TeamContact> {
  return patch<TeamContact>(`/connect/team/contacts/${encodeURIComponent(id)}`, { ownerId })
}

/** Shares a contact with the whole team, or makes it private to its owner. */
export async function setTeamContactShared(id: string, shared: boolean): Promise<TeamContact> {
  return patch<TeamContact>(`/connect/team/contacts/${encodeURIComponent(id)}`, { shared })
}

/** CSV of every contact matching the filters (not just one page). */
export async function exportTeamContactsCsv(filters: TeamContactFilters = {}): Promise<string> {
  const blob = await download('/connect/team/contacts/export.csv', contactParams(filters))
  return blob.text()
}

// --- Analytics ---------------------------------------------------------------------------

export interface MemberMetrics {
  views: number
  exchanges: number
  leads: number
}

export interface MemberAnalytics extends MemberMetrics {
  memberId: string
  fullName: string
  jobTitle: string
  photoUrl: string | null
  role: TeamRoleKey
  status: MemberStatus
  previous: MemberMetrics
}

export interface TeamAnalytics {
  range: AnalyticsRange
  totals: MemberMetrics & { activeMembers: number }
  previous: MemberMetrics & { activeMembers: number }
  members: MemberAnalytics[]
}

export async function getTeamAnalytics(range: AnalyticsRange): Promise<TeamAnalytics> {
  return get<TeamAnalytics>('/connect/team/analytics', { range })
}

// --- Team cards --------------------------------------------------------------------------

/** Every smart card of the team. */
export async function listTeamCards(): Promise<NfcCard[]> {
  const result = await get<{ data: NfcCard[] }>('/connect/team/cards')
  return result.data
}

/** Assigns a card to an active member, or unassigns it (null). */
export async function assignTeamCard(cardId: string, memberId: string | null): Promise<NfcCard> {
  return patch<NfcCard>(`/connect/team/cards/${encodeURIComponent(cardId)}`, { memberId })
}

/**
 * Marks a card lost or deactivated, or turns it back on (`active`/`unassigned` both mean "on":
 * the API sets `active` when the card has a member or profile, else `unassigned`).
 */
export async function setTeamCardStatus(cardId: string, status: CardStatus): Promise<NfcCard> {
  const next = status === 'unassigned' ? 'active' : status
  return patch<NfcCard>(`/connect/team/cards/${encodeURIComponent(cardId)}`, { status: next })
}
