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
  checkCardActivation,
  formatActivationCode,
  isTapToken,
  listCards,
  registerCard,
  removeCard,
  resolveCard,
  setCardStatus,
  statusAfter,
  updateCard,
  validateActivationCode,
} from './cards'
import { ServiceError } from './errors'

const mockedGet = vi.mocked(get)
const mockedPost = vi.mocked(post)
const mockedPatch = vi.mocked(patch)
const mockedDel = vi.mocked(del)

function card(overrides: Partial<NfcCard> = {}): NfcCard {
  return {
    id: 'card_1',
    serial: 'KD-4F2A-9C7X',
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

describe('activation code', () => {
  it('accepts 12 characters in any case, with dashes or spaces', () => {
    expect(validateActivationCode('ABCD-EFGH-JKMN')).toBe('')
    expect(validateActivationCode(' abcd efgh jkmn ')).toBe('')
    expect(formatActivationCode('abcdefghjkmn')).toBe('ABCD-EFGH-JKMN')
  })
  it('rejects empty, short and look-alike characters', () => {
    expect(validateActivationCode('')).not.toBe('')
    expect(validateActivationCode('ABCD-EFGH')).not.toBe('')
    expect(validateActivationCode('ABCD-EFGH-JKM0')).not.toBe('') // 0 is not in the alphabet
    expect(validateActivationCode('KD-NFC-048213')).not.toBe('')
  })
  it('recognises tap tokens only', () => {
    expect(isTapToken('aB3dE5gH7jK9mN2pQ4sT6v')).toBe(true)
    expect(isTapToken('KD-4F2A-9C7X')).toBe(false)
    expect(isTapToken('KD-NFC-000001')).toBe(false)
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
  it('sends the activation code and omits empty optional fields', async () => {
    mockedPost.mockResolvedValue(card())
    await registerCard({ activationCode: ' abcd efgh jkmn ', label: '  ', profileId: null })
    expect(mockedPost).toHaveBeenCalledWith('/connect/cards', { activationCode: 'abcd efgh jkmn' })
  })

  it('claims a tapped card with its token, label and profile', async () => {
    mockedPost.mockResolvedValue(card())
    await registerCard({ tapToken: 'aB3dE5gH7jK9mN2pQ4sT6v', label: ' Desk ', profileId: 'prf_1' })
    expect(mockedPost).toHaveBeenCalledWith('/connect/cards', {
      tapToken: 'aB3dE5gH7jK9mN2pQ4sT6v',
      label: 'Desk',
      profileId: 'prf_1',
    })
  })

  it('rejects a malformed code (or a serial) before calling the API', async () => {
    for (const activationCode of ['nope', 'KD-4F2A-9C7X']) {
      await expect(
        registerCard({ activationCode, label: '', profileId: null }),
      ).rejects.toMatchObject({ code: 'invalid', fields: { activationCode: expect.any(String) } })
    }
    expect(mockedPost).not.toHaveBeenCalled()
  })

  it('checks whether a tapped card can be added', async () => {
    mockedPost.mockResolvedValue({ state: 'ready', serial: 'KD-4F2A-9C7X', finish: 'Gold' })
    expect((await checkCardActivation('aB3dE5gH7jK9mN2pQ4sT6v')).state).toBe('ready')
    expect(mockedPost).toHaveBeenCalledWith('/connect/cards/activation', {
      tapToken: 'aB3dE5gH7jK9mN2pQ4sT6v',
    })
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
  it('asks the public endpoint with the token as is', async () => {
    mockedGet.mockResolvedValue({ kind: 'profile', slug: 'ana' })
    expect(await resolveCard('aB3dE5gH7jK9mN2pQ4sT6v')).toEqual({ kind: 'profile', slug: 'ana' })
    expect(mockedGet).toHaveBeenCalledWith('/connect/public/cards/aB3dE5gH7jK9mN2pQ4sT6v')
  })
})
