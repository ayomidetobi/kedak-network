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
  addCardBatch,
  cardPermissions,
  changeCardStatus,
  deleteCard,
  exportCardsCsv,
  findCards,
  formatSerial,
  getCardSummary,
  getOpsCard,
  parseSerialList,
  previewCardBatch,
  rangeSerials,
  reassignCard,
  releaseCard,
  searchCardAccounts,
} from './cards'

const mockedGet = vi.mocked(get)
const mockedPost = vi.mocked(post)
const mockedDel = vi.mocked(del)
const mockedDownload = vi.mocked(download)

const detail = { id: 'card_1', serial: 'KD-NFC-000001' } as OpsCardDetail

beforeEach(() => {
  vi.resetAllMocks()
})

describe('pure helpers', () => {
  it('formats serials and ranges', () => {
    expect(formatSerial(4812)).toBe('KD-NFC-004812')
    expect(rangeSerials(9, 3)).toEqual(['KD-NFC-000009', 'KD-NFC-000010', 'KD-NFC-000011'])
  })

  it('parses pasted lists and CSVs', () => {
    const text = '﻿serial\r\nkdnfc004812,Black\n\n"KD-NFC-004813"\nBAD'
    expect(parseSerialList(text)).toEqual([
      { line: 2, value: 'KD-NFC-004812' },
      { line: 4, value: 'KD-NFC-004813' },
      { line: 5, value: 'BAD' },
    ])
  })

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
    expect(cardPermissions(stock, 'production')).toMatchObject({ markLost: true, reassign: false })
    const owned = {
      ...stock,
      status: 'active',
      owner: { id: 'usr_1', name: 'A', email: 'a@x' },
    } as const
    expect(cardPermissions(owned, 'production')).toMatchObject({ markLost: false, release: false })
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
    mockedDownload.mockResolvedValue(new Blob(['serial,status\r\nKD-NFC-000001,unclaimed\r\n']))
    const result = await exportCardsCsv({ status: 'unclaimed', sort: 'serial' })
    expect(mockedDownload).toHaveBeenCalledWith('/connect/ops/cards/export.csv', {
      status: 'unclaimed',
      sort: 'serial',
    })
    expect(result.filename).toMatch(/^kedak-cards-\d{4}-\d{2}-\d{2}\.csv$/)
    expect(result.csv.charCodeAt(0)).toBe(0xfeff)
    expect(result.csv).toContain('KD-NFC-000001,unclaimed')
  })
})

describe('batches', () => {
  it('previews with dryRun and adds a range', async () => {
    mockedPost.mockResolvedValue({})
    await previewCardBatch({ mode: 'list', serials: ['kdnfc000001'], batch: ' Nov ' })
    expect(mockedPost).toHaveBeenLastCalledWith(
      '/connect/ops/cards/batches',
      { mode: 'list', serials: ['kdnfc000001'], batch: 'Nov' },
      { params: { dryRun: true } },
    )
    await addCardBatch({
      mode: 'range',
      start: 4980,
      count: 50,
      batch: 'Nov',
      finish: 'Gold',
      notes: ' Press ',
      skipDuplicates: true,
    })
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/ops/cards/batches', {
      mode: 'range',
      start: 4980,
      count: 50,
      batch: 'Nov',
      finish: 'Gold',
      notes: 'Press',
      skipDuplicates: true,
    })
  })

  it('passes API errors through', async () => {
    mockedPost.mockRejectedValue(
      new ServiceError('2 serials are already in the inventory', 'duplicate_serials', {
        serials: 'KD-NFC-000001',
      }),
    )
    await expect(
      addCardBatch({ mode: 'range', start: 1, count: 2, batch: 'B' }),
    ).rejects.toMatchObject({
      code: 'duplicate_serials',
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
