import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bucketOf, dateKey, getNetworkingAnalytics } from './analytics'
import { get } from './http'

vi.mock('./http', () => ({ get: vi.fn() }))

const mockedGet = vi.mocked(get)

beforeEach(() => mockedGet.mockReset())

describe('analytics', () => {
  it('maps ranges to bucket sizes', () => {
    expect(bucketOf('7d')).toBe('day')
    expect(bucketOf('30d')).toBe('day')
    expect(bucketOf('90d')).toBe('week')
    expect(bucketOf('12m')).toBe('month')
    expect(dateKey(new Date(2026, 0, 5))).toBe('2026-01-05')
  })

  it('asks for a range, optionally for one profile', async () => {
    mockedGet.mockResolvedValue({ range: '30d' })
    await getNetworkingAnalytics({ range: '30d' })
    expect(mockedGet).toHaveBeenLastCalledWith('/connect/analytics', { range: '30d' })
    await getNetworkingAnalytics({ range: '7d', profileId: 'prf_1' })
    expect(mockedGet).toHaveBeenLastCalledWith('/connect/analytics', {
      range: '7d',
      profileId: 'prf_1',
    })
    await getNetworkingAnalytics({ range: '7d', profileId: null })
    expect(mockedGet).toHaveBeenLastCalledWith('/connect/analytics', { range: '7d' })
  })
})
