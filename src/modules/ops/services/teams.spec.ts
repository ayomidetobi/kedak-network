import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../services/http', () => ({
  get: vi.fn(),
  post: vi.fn(),
}))

import { get, post } from '../../../services/http'
import { ServiceError } from '../../../services/errors'
import type { OpsTeam } from '../types'
import {
  changeTeamSeats,
  findTeams,
  getOpsTeam,
  reactivateTeam,
  suspendTeam,
  transferTeamOwner,
} from './teams'

const mockedGet = vi.mocked(get)
const mockedPost = vi.mocked(post)
const team = { id: 'team_1', name: 'Northwind' } as OpsTeam

beforeEach(() => {
  vi.resetAllMocks()
})

describe('teams service', () => {
  it('lists teams with only the filters that are set', async () => {
    mockedGet.mockResolvedValue({ data: [], nextCursor: null, total: 0 })
    await findTeams({ limit: 20, cursor: null, q: ' north ', billing: 'none', seats: undefined })
    expect(mockedGet).toHaveBeenCalledWith('/connect/ops/teams', {
      limit: 20,
      q: 'north',
      billing: 'none',
    })
  })

  it('reads one team', async () => {
    mockedGet.mockResolvedValue(team)
    expect(await getOpsTeam('team_1')).toBe(team)
    expect(mockedGet).toHaveBeenCalledWith('/connect/ops/teams/team_1')
  })

  it('changes seats and transfers ownership', async () => {
    mockedPost.mockResolvedValue(team)
    await changeTeamSeats('team_1', 12, ' Asked by email ')
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/ops/teams/team_1/seats', {
      seats: 12,
      reason: 'Asked by email',
    })
    await transferTeamOwner('team_1', 'usr_2')
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/ops/teams/team_1/transfer-owner', {
      accountId: 'usr_2',
      reason: undefined,
    })
  })

  it('suspends and reactivates', async () => {
    mockedPost.mockResolvedValue(team)
    await suspendTeam('team_1', 'Chargeback')
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/ops/teams/team_1/suspend', {
      reason: 'Chargeback',
    })
    await reactivateTeam('team_1', '  ')
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/ops/teams/team_1/reactivate', {
      reason: undefined,
    })
  })

  it('passes API errors through', async () => {
    mockedPost.mockRejectedValue(
      new ServiceError('The team uses 3 seats: seats can’t go below 3.', 'invalid', {
        seats: 'below',
      }),
    )
    await expect(changeTeamSeats('team_1', 2, 'x')).rejects.toMatchObject({ code: 'invalid' })
  })
})
