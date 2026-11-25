import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NotFoundError, ServiceError } from './errors'
import * as http from './http'
import {
  bulkUpdateRoles,
  changePlan,
  exportTeamContactsCsv,
  findTeamMembers,
  getPublicTeam,
  getTeam,
  getTeamContext,
  inviteMember,
  listRoles,
  listTeamActivity,
  listTeamContacts,
  listTeamMembers,
  removeMember,
  resendInvite,
  roleChangeProblem,
  saveRoles,
  setMemberStatus,
  setTeamCardStatus,
  updateMemberRole,
} from './team'
import type { TeamMember } from '../types/network'

vi.mock('./http', () => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
  download: vi.fn(),
}))

const get = vi.mocked(http.get)
const post = vi.mocked(http.post)
const patch = vi.mocked(http.patch)
const put = vi.mocked(http.put)
const del = vi.mocked(http.del)
const download = vi.mocked(http.download)

function member(overrides: Partial<TeamMember> = {}): TeamMember {
  return {
    id: 'mem_1',
    fullName: 'Ada Admin',
    email: 'ada@example.com',
    jobTitle: '',
    photoUrl: null,
    role: 'admin',
    status: 'active',
    profileId: null,
    joinedAt: null,
    invitedAt: '2026-01-01T00:00:00Z',
    stats: { views: 0, exchanges: 0, leads: 0 },
    lastActiveAt: null,
    ...overrides,
  }
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('team service (HTTP mapping)', () => {
  it('getTeam returns null without a team', async () => {
    get.mockRejectedValueOnce(new NotFoundError())
    await expect(getTeam()).resolves.toBeNull()
    expect(get).toHaveBeenCalledWith('/connect/team')
  })

  it('getTeamContext returns an empty context without a team', async () => {
    get.mockRejectedValueOnce(new NotFoundError())
    await expect(getTeamContext()).resolves.toEqual({
      team: null,
      me: null,
      role: null,
      permissions: [],
    })
  })

  it('getTeamContext rethrows other errors (suspended members)', async () => {
    get.mockRejectedValueOnce(new ServiceError('Suspended', 'member_suspended'))
    await expect(getTeamContext()).rejects.toMatchObject({ code: 'member_suspended' })
  })

  it('findTeamMembers follows cursors and sends filters', async () => {
    get
      .mockResolvedValueOnce({ data: [member()], nextCursor: 'abc' })
      .mockResolvedValueOnce({ data: [member({ id: 'mem_2' })], nextCursor: null })
    const rows = await findTeamMembers({ q: ' ada ', role: 'admin', status: null, sort: 'name' })
    expect(rows.map((row) => row.id)).toEqual(['mem_1', 'mem_2'])
    expect(get).toHaveBeenNthCalledWith(1, '/connect/team/members', {
      q: 'ada',
      role: 'admin',
      sort: 'name',
      limit: 100,
    })
    expect(get).toHaveBeenNthCalledWith(2, '/connect/team/members', {
      q: 'ada',
      role: 'admin',
      sort: 'name',
      limit: 100,
      cursor: 'abc',
    })
  })

  it('listTeamMembers is empty outside a team or plan', async () => {
    get.mockRejectedValueOnce(new ServiceError('Upgrade', 'feature_not_in_plan'))
    await expect(listTeamMembers()).resolves.toEqual([])
    get.mockRejectedValueOnce(new NotFoundError())
    await expect(listTeamMembers()).resolves.toEqual([])
  })

  it('listTeamActivity narrows to a member', async () => {
    get.mockResolvedValueOnce({ data: [], nextCursor: null })
    await listTeamActivity('mem_9')
    expect(get).toHaveBeenCalledWith('/connect/team/activity', { memberId: 'mem_9', limit: 100 })
  })

  it('listRoles and saveRoles unwrap data', async () => {
    get.mockResolvedValueOnce({ data: [{ key: 'owner' }] })
    await expect(listRoles()).resolves.toEqual([{ key: 'owner' }])
    put.mockResolvedValueOnce({ data: [] })
    const edits = [{ key: 'member' as const, description: 'Plain', permissions: [] }]
    await saveRoles(edits)
    expect(put).toHaveBeenCalledWith('/connect/team/roles', { roles: edits })
  })

  it('getPublicTeam uses the profile slug and maps 404 to null', async () => {
    get.mockRejectedValueOnce(new NotFoundError())
    await expect(getPublicTeam('ana')).resolves.toBeNull()
    expect(get).toHaveBeenCalledWith('/connect/public/profiles/ana/team')
  })

  it('member writes hit the member endpoints', async () => {
    patch.mockResolvedValue(member())
    await updateMemberRole('mem_2', 'manager')
    expect(patch).toHaveBeenCalledWith('/connect/team/members/mem_2', { role: 'manager' })
    await setMemberStatus('mem_2', 'suspended')
    expect(patch).toHaveBeenCalledWith('/connect/team/members/mem_2', { status: 'suspended' })
    post.mockResolvedValueOnce({ updated: [], skipped: [] })
    await bulkUpdateRoles(['mem_2'], 'member')
    expect(post).toHaveBeenCalledWith('/connect/team/members/bulk-role', {
      ids: ['mem_2'],
      role: 'member',
    })
    await removeMember('mem_2')
    expect(del).toHaveBeenCalledWith('/connect/team/members/mem_2')
  })

  it('invites and resends through the API (it sends the emails)', async () => {
    post.mockResolvedValueOnce(member({ status: 'invited' }))
    await inviteMember({ fullName: ' New Person ', email: ' new@example.com ', role: 'member' })
    expect(post).toHaveBeenCalledWith('/connect/team/invitations', {
      fullName: 'New Person',
      email: 'new@example.com',
      role: 'member',
    })
    post.mockResolvedValueOnce(undefined)
    await resendInvite('mem_5')
    expect(post).toHaveBeenLastCalledWith('/connect/team/invitations/mem_5/resend')
  })

  it('passes API errors through (e.g. 409 seats_full)', async () => {
    post.mockRejectedValueOnce(new ServiceError('All seats are taken.', 'seats_full'))
    await expect(
      inviteMember({ fullName: 'A B', email: 'a@b.co', role: 'member' }),
    ).rejects.toMatchObject({ code: 'seats_full' })
  })

  it('changePlan keeps the current seats', async () => {
    get.mockResolvedValueOnce({ id: 'team_1', name: 'K', logoUrl: null, plan: 'starter', seats: 8 })
    post.mockResolvedValueOnce({})
    await changePlan('business')
    expect(post).toHaveBeenCalledWith('/connect/team/plan', { plan: 'business', seats: 8 })
  })

  it('team contacts: page params, filters and CSV export', async () => {
    get.mockResolvedValueOnce({ data: [], total: 0, page: 1, pageSize: 20 })
    await listTeamContacts({ q: '', ownerId: 'mem_1', source: null, page: 2, pageSize: 20 })
    expect(get).toHaveBeenCalledWith('/connect/team/contacts', {
      ownerId: 'mem_1',
      page: 2,
      pageSize: 20,
    })
    // jsdom's Blob has no text(); browsers do.
    download.mockResolvedValueOnce({ text: () => Promise.resolve('Name\r\n') } as unknown as Blob)
    await expect(exportTeamContactsCsv({ source: 'scan' })).resolves.toBe('Name\r\n')
    expect(download).toHaveBeenCalledWith('/connect/team/contacts/export.csv', { source: 'scan' })
  })

  it('card status "unassigned" means turning the card back on', async () => {
    patch.mockResolvedValueOnce({})
    await setTeamCardStatus('card_1', 'unassigned')
    expect(patch).toHaveBeenCalledWith('/connect/team/cards/card_1', { status: 'active' })
  })
})

describe('roleChangeProblem (UI mirror of the API rules)', () => {
  const owner = member({ id: 'mem_o', role: 'owner' })
  const admin = member({ id: 'mem_a', role: 'admin' })

  it('blocks own role changes and owner changes by non-owners', () => {
    expect(roleChangeProblem(admin, admin, 'member')).toMatch(/own role/)
    expect(roleChangeProblem(admin, owner, 'admin')).toMatch(/Only an owner/)
    expect(roleChangeProblem(owner, admin, 'owner')).toBeNull()
  })

  it('protects the last owner', () => {
    const other = member({ id: 'mem_x', role: 'owner' })
    expect(roleChangeProblem(owner, other, 'admin', 1)).toMatch(/at least one owner/)
    expect(roleChangeProblem(owner, other, 'admin', 2)).toBeNull()
  })
})
