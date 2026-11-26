import { beforeEach, describe, expect, it, vi } from 'vitest'
import { del, get, post, put } from '../../../services/http'
import { ServiceError } from '../../../services/errors'
import {
  compPlan,
  deleteAccount,
  endComp,
  getAccount,
  getAccountAudit,
  getAccountStats,
  listAccounts,
  moderateProfile,
  reactivateAccount,
  removeFeatureOverride,
  sendPasswordReset,
  setFeatureOverride,
  suspendAccount,
} from './accounts'

vi.mock('../../../services/http', () => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
}))

const mockedGet = vi.mocked(get)
const mockedPost = vi.mocked(post)
const mockedPut = vi.mocked(put)
const mockedDel = vi.mocked(del)

const ID = 'usr_0123456789abcdef0123456789abcdef'
const RECORD = { id: ID, status: 'active' }

beforeEach(() => {
  vi.resetAllMocks()
  mockedGet.mockResolvedValue(RECORD)
  mockedPost.mockResolvedValue(RECORD)
  mockedPut.mockResolvedValue(RECORD)
  mockedDel.mockResolvedValue(RECORD)
})

describe('accounts reads', () => {
  it('lists with the query as params', async () => {
    mockedGet.mockResolvedValueOnce({ data: [], nextCursor: null, total: 0 })
    const page = await listAccounts({ q: 'amara', plan: 'pro', hasCards: true, limit: 20 })
    expect(page.total).toBe(0)
    expect(mockedGet).toHaveBeenCalledWith('/connect/ops/accounts', {
      q: 'amara',
      plan: 'pro',
      hasCards: true,
      limit: 20,
    })
  })

  it('reads the summary, one account and its history', async () => {
    await getAccountStats()
    expect(mockedGet).toHaveBeenLastCalledWith('/connect/ops/accounts/summary')
    await expect(getAccount(ID)).resolves.toEqual(RECORD)
    expect(mockedGet).toHaveBeenLastCalledWith(`/connect/ops/accounts/${ID}`)
    await getAccountAudit(ID)
    expect(mockedGet).toHaveBeenLastCalledWith(`/connect/ops/accounts/${ID}/audit`, { limit: 8 })
  })

  it('passes API errors through', async () => {
    mockedGet.mockRejectedValueOnce(new ServiceError('No.', 'permission_denied'))
    await expect(getAccount(ID)).rejects.toMatchObject({ code: 'permission_denied' })
  })
})

describe('accounts writes', () => {
  it('suspends and reactivates with a reason', async () => {
    await suspendAccount(ID, 'Spam')
    expect(mockedPost).toHaveBeenLastCalledWith(`/connect/ops/accounts/${ID}/suspend`, {
      reason: 'Spam',
    })
    await reactivateAccount(ID, 'Appeal')
    expect(mockedPost).toHaveBeenLastCalledWith(`/connect/ops/accounts/${ID}/reactivate`, {
      reason: 'Appeal',
    })
  })

  it('sends a password reset and surfaces the throttle', async () => {
    mockedPost.mockResolvedValueOnce({ sentTo: 'a@b.c', sentAt: 'x', availableAt: 'y' })
    await expect(sendPasswordReset(ID)).resolves.toMatchObject({ sentTo: 'a@b.c' })
    expect(mockedPost).toHaveBeenLastCalledWith(`/connect/ops/accounts/${ID}/password-reset`)
    mockedPost.mockRejectedValueOnce(new ServiceError('Wait 9 min.', 'throttled'))
    await expect(sendPasswordReset(ID)).rejects.toMatchObject({ code: 'throttled' })
  })

  it('deletes Connect data', async () => {
    await expect(deleteAccount(ID)).resolves.toBeUndefined()
    expect(mockedDel).toHaveBeenCalledWith(`/connect/ops/accounts/${ID}`)
  })

  it('moderates a profile', async () => {
    await moderateProfile(ID, 'prf_1', 'unpublish', 'Impersonation')
    expect(mockedPost).toHaveBeenLastCalledWith(
      `/connect/ops/accounts/${ID}/profiles/prf_1/moderation`,
      { action: 'unpublish', reason: 'Impersonation' },
    )
  })

  it('comps and ends a plan', async () => {
    const input = { plan: 'pro' as const, endsAt: null, reason: 'Partner' }
    await compPlan(ID, input)
    expect(mockedPut).toHaveBeenLastCalledWith(`/connect/ops/accounts/${ID}/comp`, input)
    await endComp(ID)
    expect(mockedPost).toHaveBeenLastCalledWith(`/connect/ops/accounts/${ID}/comp/end`, {
      reason: '',
    })
  })

  it('sets and removes a feature override (feature in the path)', async () => {
    await setFeatureOverride(ID, {
      feature: 'connections.import-export',
      mode: 'grant',
      note: 'Ticket 1',
      expiresAt: null,
    })
    expect(mockedPut).toHaveBeenLastCalledWith(
      `/connect/ops/accounts/${ID}/entitlements/connections.import-export`,
      { mode: 'grant', note: 'Ticket 1', expiresAt: null },
    )
    await removeFeatureOverride(ID, 'connections.import-export')
    expect(mockedDel).toHaveBeenLastCalledWith(
      `/connect/ops/accounts/${ID}/entitlements/connections.import-export`,
    )
  })
})
