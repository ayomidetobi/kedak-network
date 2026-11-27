import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../services/http', () => ({
  get: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
  download: vi.fn(),
}))

import { del, download, get, post } from '../../../services/http'
import { ServiceError } from '../../../services/errors'
import type { OpsCardDetail } from '../types'
import {
  cardPermissions,
  changeCardStatus,
  deleteCard,
  exportCardsCsv,
  findCards,
  generateCards,
  getCardSummary,
  getOpsCard,
  reassignCard,
  regenerateCardSecrets,
  releaseCard,
  searchCardAccounts,
} from './cards'

const mockedGet = vi.mocked(get)
const mockedPost = vi.mocked(post)
const mockedDel = vi.mocked(del)
const mockedDownload = vi.mocked(download)

const detail = { id: 'card_1', serial: 'KD-4F2A-9C7X' } as OpsCardDetail

beforeEach(() => {
  vi.resetAllMocks()
})

describe('pure helpers', () => {
  it('mirrors the API permission rules', () => {
    const stock = {
      status: 'unclaimed',
      owner: null,
      claimedAt: null,
      releasedAt: null,
      taps: 0,
    } as const
    expect(cardPermissions(stock, 'admin').delete).toBe(true)
    expect(cardPermissions(stock, 'ops').delete).toBe(false)
    expect(cardPermissions(stock, 'production')).toMatchObject({
      markLost: true,
      reassign: false,
      regenerateSecrets: true,
    })
    expect(cardPermissions({ ...stock, status: 'lost' }, 'ops').regenerateSecrets).toBe(false)
    const owned = {
      ...stock,
      status: 'active',
      owner: { id: 'usr_1', name: 'A', email: 'a@x' },
    } as const
    expect(cardPermissions(owned, 'production')).toMatchObject({
      markLost: false,
      release: false,
      regenerateSecrets: false,
    })
    expect(cardPermissions(owned, 'ops')).toMatchObject({ release: true, viewOwner: true })
  })
})

describe('reads', () => {
  it('lists cards with only the filters that are set', async () => {
    mockedGet.mockResolvedValue({ data: [], nextCursor: null, total: 0 })
    await findCards({ limit: 20, cursor: null, q: '  amara ', status: 'unclaimed', batch: '' })
    expect(mockedGet).toHaveBeenCalledWith('/connect/ops/cards', {
      limit: 20,
      q: 'amara',
      status: 'unclaimed',
    })
  })

  it('reads the summary and one card', async () => {
    mockedGet.mockResolvedValueOnce({ counts: {} }).mockResolvedValueOnce(detail)
    await getCardSummary()
    expect(mockedGet).toHaveBeenLastCalledWith('/connect/ops/cards/summary')
    expect(await getOpsCard('card_1')).toBe(detail)
    expect(mockedGet).toHaveBeenLastCalledWith('/connect/ops/cards/card_1')
  })

  it('exports the CSV with a BOM and a dated filename', async () => {
    mockedDownload.mockResolvedValue(new Blob(['serial,status\r\nKD-4F2A-9C7X,unclaimed\r\n']))
    const result = await exportCardsCsv({ status: 'unclaimed', sort: 'serial' })
    expect(mockedDownload).toHaveBeenCalledWith('/connect/ops/cards/export.csv', {
      status: 'unclaimed',
      sort: 'serial',
    })
    expect(result.filename).toMatch(/^kedak-cards-\d{4}-\d{2}-\d{2}\.csv$/)
    expect(result.csv.charCodeAt(0)).toBe(0xfeff)
    expect(result.csv).toContain('KD-4F2A-9C7X,unclaimed')
  })
})

describe('generate cards', () => {
  it('posts the count and batch details only', async () => {
    mockedPost.mockResolvedValue({})
    await generateCards({ count: 50, batch: ' Nov ', finish: 'Gold', notes: ' Press ' })
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/ops/cards/batches', {
      count: 50,
      batch: 'Nov',
      finish: 'Gold',
      notes: 'Press',
    })
  })

  it('regenerates secrets for one card', async () => {
    mockedPost.mockResolvedValue({})
    await regenerateCardSecrets('card_1', ' Lost file ')
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/ops/cards/card_1/secrets', {
      reason: 'Lost file',
    })
  })

  it('passes API errors through', async () => {
    mockedPost.mockRejectedValue(new ServiceError('Check the batch details.', 'invalid', {}))
    await expect(generateCards({ count: 0, batch: 'B' })).rejects.toMatchObject({
      code: 'invalid',
    })
  })
})

describe('writes', () => {
  it('changes status, releases, reassigns and deletes', async () => {
    mockedPost.mockResolvedValue(detail)
    await changeCardStatus('card_1', 'lose', ' Customer called ')
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/ops/cards/card_1/status', {
      action: 'lose',
      reason: 'Customer called',
    })
    await changeCardStatus('card_1', 'reactivate')
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/ops/cards/card_1/status', {
      action: 'reactivate',
      reason: undefined,
    })
    await releaseCard('card_1', ' Returned ')
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/ops/cards/card_1/release', {
      reason: 'Returned',
    })
    await reassignCard('card_1', 'usr_2', 'Ticket 12')
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/ops/cards/card_1/reassign', {
      accountId: 'usr_2',
      reason: 'Ticket 12',
    })
    mockedDel.mockResolvedValue(undefined)
    await deleteCard('card_1')
    expect(mockedDel).toHaveBeenCalledWith('/connect/ops/cards/card_1')
  })

  it('searches accounts for the reassign picker', async () => {
    expect(await searchCardAccounts('  ')).toEqual([])
    expect(mockedGet).not.toHaveBeenCalled()
    mockedGet.mockResolvedValue({
      data: [
        {
          id: 'usr_1',
          name: 'Amara',
          email: 'amara@example.com',
          status: 'active',
          plan: 'pro',
          teamId: null,
          createdAt: '2026-01-01T00:00:00Z',
          lastActiveAt: null,
          profileCount: 1,
          cardCount: 0,
        },
      ],
      nextCursor: null,
    })
    expect(await searchCardAccounts('amara')).toEqual([
      {
        id: 'usr_1',
        name: 'Amara',
        email: 'amara@example.com',
        status: 'active',
        plan: 'pro',
        teamId: null,
      },
    ])
    expect(mockedGet).toHaveBeenCalledWith('/connect/ops/accounts', { q: 'amara', limit: 8 })
  })
})
