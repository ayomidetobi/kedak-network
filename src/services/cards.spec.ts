import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NfcCard } from '../types/network'

vi.mock('./http', () => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
}))

import { del, get, patch, post } from './http'
import {
  cardActions,
  listCards,
  normaliseSerial,
  registerCard,
  removeCard,
  resolveCard,
  setCardStatus,
  statusAfter,
  updateCard,
  validateSerial,
} from './cards'
import { ServiceError } from './errors'

const mockedGet = vi.mocked(get)
const mockedPost = vi.mocked(post)
const mockedPatch = vi.mocked(patch)
const mockedDel = vi.mocked(del)

function card(overrides: Partial<NfcCard> = {}): NfcCard {
  return {
    id: 'card_1',
    serial: 'KD-NFC-048213',
    label: 'Card',
    finish: 'Black',
    status: 'active',
    profileId: 'prf_1',
    memberId: null,
    taps: 0,
    lastTapAt: null,
    registeredAt: '2026-11-01T00:00:00Z',
    ...overrides,
  }
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('serial validation', () => {
  it('accepts KD-NFC-000000 and tidies variants', () => {
    expect(validateSerial('KD-NFC-048213')).toBe('')
    expect(normaliseSerial(' kd nfc 048213 ')).toBe('KD-NFC-048213')
    expect(validateSerial('kdnfc048213')).toBe('')
  })
  it('rejects empty and malformed serials', () => {
    expect(validateSerial('')).not.toBe('')
    expect(validateSerial('KD-NFC-12')).toBe('Use the format KD-NFC-000000.')
    expect(validateSerial('AB-NFC-048213')).not.toBe('')
  })
})

describe('listCards', () => {
  it('follows the cursor until the last page', async () => {
    mockedGet
      .mockResolvedValueOnce({ data: [card()], nextCursor: 'c2' })
      .mockResolvedValueOnce({ data: [card({ id: 'card_2' })], nextCursor: null })
    const cards = await listCards()
    expect(cards.map((item) => item.id)).toEqual(['card_1', 'card_2'])
    expect(mockedGet).toHaveBeenLastCalledWith('/connect/cards', { limit: 100, cursor: 'c2' })
  })
})

describe('registerCard', () => {
  it('normalises the serial and omits empty optional fields', async () => {
    mockedPost.mockResolvedValue(card())
    await registerCard({ serial: 'kd nfc 048213', label: '  ', profileId: null })
    expect(mockedPost).toHaveBeenCalledWith('/connect/cards', { serial: 'KD-NFC-048213' })
  })

  it('sends label and profile', async () => {
    mockedPost.mockResolvedValue(card())
    await registerCard({ serial: 'KD-NFC-048213', label: ' Desk ', profileId: 'prf_1' })
    expect(mockedPost).toHaveBeenCalledWith('/connect/cards', {
      serial: 'KD-NFC-048213',
      label: 'Desk',
      profileId: 'prf_1',
    })
  })

  it('rejects a malformed serial before calling the API', async () => {
    await expect(
      registerCard({ serial: 'nope', label: '', profileId: null }),
    ).rejects.toMatchObject({ code: 'invalid', fields: { serial: expect.any(String) } })
    expect(mockedPost).not.toHaveBeenCalled()
  })
})

describe('updateCard', () => {
  it('patches label, profile and member', async () => {
    mockedPatch.mockResolvedValue(card({ label: 'Desk' }))
    const result = await updateCard('card_1', { label: 'Desk', profileId: null })
    expect(mockedPatch).toHaveBeenCalledWith('/connect/cards/card_1', {
      label: 'Desk',
      profileId: null,
    })
    expect(result.label).toBe('Desk')
  })

  it('sends a status as the matching action', async () => {
    mockedGet.mockResolvedValue(card({ status: 'active' }))
    mockedPost.mockResolvedValue(card({ status: 'lost' }))
    const result = await updateCard('card_1', { status: 'lost' })
    expect(mockedPost).toHaveBeenCalledWith('/connect/cards/card_1/status', { action: 'lose' })
    expect(result.status).toBe('lost')
  })

  it('validates the label length', async () => {
    await expect(updateCard('card_1', { label: 'x'.repeat(41) })).rejects.toBeInstanceOf(
      ServiceError,
    )
  })
})

describe('status rules', () => {
  it('mirrors the API transitions', () => {
    expect(cardActions({ status: 'active' })).toEqual(['lose', 'deactivate'])
    expect(cardActions({ status: 'lost' })).toEqual(['reactivate'])
    expect(statusAfter({ status: 'lost', profileId: null, memberId: null }, 'reactivate')).toBe(
      'unassigned',
    )
    expect(() => statusAfter(card({ status: 'lost' }), 'lose')).toThrow(ServiceError)
  })

  it('posts status actions and deletes cards', async () => {
    mockedPost.mockResolvedValue(card({ status: 'deactivated' }))
    await setCardStatus('card_1', 'deactivate')
    expect(mockedPost).toHaveBeenCalledWith('/connect/cards/card_1/status', {
      action: 'deactivate',
    })
    mockedDel.mockResolvedValue(undefined)
    await removeCard('card_1')
    expect(mockedDel).toHaveBeenCalledWith('/connect/cards/card_1')
  })
})

describe('resolveCard', () => {
  it('asks the public endpoint with the normalised serial', async () => {
    mockedGet.mockResolvedValue({ kind: 'profile', slug: 'ana' })
    expect(await resolveCard('kd-nfc-048213')).toEqual({ kind: 'profile', slug: 'ana' })
    expect(mockedGet).toHaveBeenCalledWith('/connect/public/cards/KD-NFC-048213')
  })
})
