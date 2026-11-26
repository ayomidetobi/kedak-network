import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../services/http', () => ({ get: vi.fn(), download: vi.fn() }))

import { download, get } from '../../../services/http'
import {
  browserLabel,
  campaignLabel,
  countryLabel,
  deviceLabel,
  exportAudienceCsv,
  getAudience,
  osLabel,
} from './audience'

const mockedGet = vi.mocked(get)
const mockedDownload = vi.mocked(download)

describe('ops audience service', () => {
  beforeEach(() => {
    mockedGet.mockReset()
    mockedDownload.mockReset()
  })

  it('reads the audience for a range', async () => {
    mockedGet.mockResolvedValue({ range: '90d' })
    await expect(getAudience('90d')).resolves.toEqual({ range: '90d' })
    expect(mockedGet).toHaveBeenCalledWith('/connect/ops/audience', { range: '90d' })
  })

  it('downloads the CSV with a dated filename', async () => {
    const blob = new Blob(['section'])
    mockedDownload.mockResolvedValue(blob)
    const result = await exportAudienceCsv('7d')
    expect(mockedDownload).toHaveBeenCalledWith('/connect/ops/audience/export.csv', { range: '7d' })
    expect(result.blob).toBe(blob)
    expect(result.filename).toMatch(/^kedak-audience-7d-\d{4}-\d{2}-\d{2}\.csv$/)
  })

  it('labels breakdown values', () => {
    expect(countryLabel('PT')).toBe('Portugal')
    expect(countryLabel(null)).toBe('Unknown')
    expect(deviceLabel('mobile')).toBe('Mobile')
    expect(osLabel('ios')).toBe('iOS')
    expect(browserLabel('instagram')).toBe('Instagram (in-app)')
    expect(browserLabel(null)).toBe('Unknown')
    expect(campaignLabel({ source: null, medium: null, campaign: null })).toEqual({
      label: 'Direct or untagged',
    })
    expect(campaignLabel({ source: 'linkedin', medium: 'social', campaign: 'launch' })).toEqual({
      label: 'linkedin / social',
      meta: 'launch',
    })
    expect(campaignLabel({ source: null, medium: 'email', campaign: null })).toEqual({
      label: '(no source) / email',
    })
  })
})
