import { beforeEach, describe, expect, it, vi } from 'vitest'
import { download, get } from '../../../services/http'
import { ServiceError } from '../../../services/errors'
import { exportAuditCsv, findAuditEntries, getAuditActors } from './audit'
import { getOverview, getRecentActivity } from './overview'

vi.mock('../../../services/http', () => ({ get: vi.fn(), download: vi.fn() }))

const mockedGet = vi.mocked(get)
const mockedDownload = vi.mocked(download)

beforeEach(() => {
  vi.resetAllMocks()
  mockedGet.mockResolvedValue({ data: [], nextCursor: null, total: 0 })
})

describe('audit log', () => {
  it('sends the filters as query params', async () => {
    await findAuditEntries({ limit: 20, action: 'account.*', target: 'usr_1', from: '2026-11-01' })
    expect(mockedGet).toHaveBeenCalledWith('/connect/ops/audit', {
      limit: 20,
      action: 'account.*',
      target: 'usr_1',
      from: '2026-11-01',
    })
  })

  it('reads the actors', async () => {
    mockedGet.mockResolvedValueOnce([{ id: 'system', name: 'Kedak', email: '', role: 'system' }])
    await expect(getAuditActors()).resolves.toHaveLength(1)
    expect(mockedGet).toHaveBeenCalledWith('/connect/ops/audit/actors')
  })

  it('exports the CSV as text with a dated file name', async () => {
    mockedDownload.mockResolvedValueOnce({ text: async () => 'id,at\r\n' } as unknown as Blob)
    const file = await exportAuditCsv({ actor: 'system' })
    expect(mockedDownload).toHaveBeenCalledWith('/connect/ops/audit/export.csv', {
      actor: 'system',
    })
    expect(file.content).toBe('id,at\r\n')
    expect(file.filename).toMatch(/^kedak-connect-audit-\d{4}-\d{2}-\d{2}\.csv$/)
  })

  it('passes export_too_large through', async () => {
    mockedDownload.mockRejectedValueOnce(new ServiceError('Narrow it.', 'export_too_large'))
    await expect(exportAuditCsv()).rejects.toMatchObject({ code: 'export_too_large' })
  })
})

describe('overview', () => {
  it('reads the overview and the recent activity', async () => {
    await getOverview()
    expect(mockedGet).toHaveBeenLastCalledWith('/connect/ops/overview')
    await getRecentActivity()
    expect(mockedGet).toHaveBeenLastCalledWith('/connect/ops/audit', { limit: 8 })
  })
})
