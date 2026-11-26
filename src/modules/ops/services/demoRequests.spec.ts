import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../services/http', () => ({
  get: vi.fn(),
  post: vi.fn(),
}))

import { get, post } from '../../../services/http'
import type { OpsDemoRequest } from '../types'
import {
  approveDemoRequest,
  declineDemoRequest,
  findDemoRequests,
  getDemoRequest,
  resendDemoLink,
  revokeDemoRequest,
} from './demoRequests'

const mockedGet = vi.mocked(get)
const mockedPost = vi.mocked(post)
const row = { id: 'dmr_1', email: 'ada@analytical.io' } as OpsDemoRequest

beforeEach(() => {
  vi.resetAllMocks()
})

describe('demo requests service', () => {
  it('lists with only the filters that are set', async () => {
    mockedGet.mockResolvedValue({ data: [], nextCursor: null, total: 0 })
    await findDemoRequests({ limit: 20, cursor: null, q: ' ada ', status: 'pending' })
    expect(mockedGet).toHaveBeenCalledWith('/connect/ops/demo-requests', {
      limit: 20,
      q: 'ada',
      status: 'pending',
    })
  })

  it('reads one request', async () => {
    mockedGet.mockResolvedValue(row)
    expect(await getDemoRequest('dmr_1')).toBe(row)
    expect(mockedGet).toHaveBeenCalledWith('/connect/ops/demo-requests/dmr_1')
  })

  it('approves, resends and revokes', async () => {
    mockedPost.mockResolvedValue(row)
    await approveDemoRequest('dmr_1')
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/ops/demo-requests/dmr_1/approve', {})
    await resendDemoLink('dmr_1')
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/ops/demo-requests/dmr_1/resend', {})
    await revokeDemoRequest('dmr_1', '  ')
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/ops/demo-requests/dmr_1/revoke', {
      reason: undefined,
    })
  })

  it('declines quietly unless asked to send the note', async () => {
    mockedPost.mockResolvedValue(row)
    await declineDemoRequest('dmr_1', { note: ' Not now ' })
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/ops/demo-requests/dmr_1/decline', {
      note: 'Not now',
      sendNote: false,
    })
    await declineDemoRequest('dmr_1', { note: 'Not now', sendNote: true })
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/ops/demo-requests/dmr_1/decline', {
      note: 'Not now',
      sendNote: true,
    })
  })
})
