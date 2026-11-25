import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PendingIntegrationError, ServiceError } from './errors'
import * as http from './http'
import {
  DEFAULT_BACKGROUND,
  DEFAULT_QR_STYLE,
  addToWallet,
  getBackgroundSettings,
  getQrStyle,
  getSignatureSettings,
  normaliseQrStyle,
  qrForeground,
  saveBackgroundSettings,
  saveQrStyle,
  saveSignatureSettings,
  type SignatureSettings,
} from './sharing'

vi.mock('./http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./http')>()
  return { ...actual, get: vi.fn(), post: vi.fn(), patch: vi.fn() }
})

const mocked = vi.mocked(http)
const URL_A = '/connect/profiles/prf_a/share-settings'

const signature: Omit<SignatureSettings, 'updatedAt'> = {
  template: 'banner',
  accent: '#1f3a5f',
  font: 'georgia',
  fields: {
    fullName: 'Test User',
    jobTitle: '',
    company: '',
    photoUrl: null,
    logoUrl: null,
    phone: '',
    email: 'test@example.com',
    website: '',
    socials: [],
    showProfileLink: true,
    buttonText: 'View my Kedak card',
  },
}

function settings(overrides: Record<string, unknown> = {}) {
  return { qr: DEFAULT_QR_STYLE, signature: null, background: DEFAULT_BACKGROUND, ...overrides }
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('QR style', () => {
  it('reads and saves through share settings', async () => {
    mocked.get.mockResolvedValue(settings())
    expect(await getQrStyle('prf_a')).toEqual(DEFAULT_QR_STYLE)
    expect(mocked.get).toHaveBeenCalledWith(URL_A)
    mocked.patch.mockResolvedValue(settings({ qr: { ...DEFAULT_QR_STYLE, foreground: 'copper' } }))
    const saved = await saveQrStyle('prf_a', { ...DEFAULT_QR_STYLE, foreground: 'copper' })
    expect(saved.foreground).toBe('copper')
    expect(mocked.patch).toHaveBeenCalledWith(URL_A, {
      qr: { ...DEFAULT_QR_STYLE, foreground: 'copper' },
    })
  })

  it('forces high error correction with the Kedak mark', () => {
    expect(normaliseQrStyle({ showMark: true, errorCorrection: 'L' }).errorCorrection).toBe('H')
  })

  it('validates custom colours before calling the API', async () => {
    await expect(
      saveQrStyle('prf_a', { ...DEFAULT_QR_STYLE, foreground: 'custom', customColour: 'blue' }),
    ).rejects.toThrow(ServiceError)
    expect(mocked.patch).not.toHaveBeenCalled()
    expect(
      qrForeground({ ...DEFAULT_QR_STYLE, foreground: 'custom', customColour: '#112233' }),
    ).toBe('#112233')
  })
})

describe('signature settings', () => {
  it('is null until saved', async () => {
    mocked.get.mockResolvedValue(settings())
    expect(await getSignatureSettings('prf_a')).toBeNull()
    mocked.patch.mockResolvedValue(
      settings({ signature: { ...signature, updatedAt: '2026-11-25T09:00:00Z' } }),
    )
    const saved = await saveSignatureSettings('prf_a', signature)
    expect(saved.template).toBe('banner')
    expect(mocked.patch).toHaveBeenCalledWith(URL_A, { signature })
  })

  it('passes field errors through', async () => {
    mocked.patch.mockRejectedValue(
      new ServiceError('Check the highlighted fields.', 'invalid', { accent: 'x', fullName: 'y' }),
    )
    const error = await saveSignatureSettings('prf_a', signature).catch((e) => e)
    expect(Object.keys((error as ServiceError).fields).sort()).toEqual(['accent', 'fullName'])
  })
})

describe('background settings', () => {
  it('fills defaults and saves', async () => {
    mocked.get.mockResolvedValue(settings({ background: { template: 'metal' } }))
    expect(await getBackgroundSettings('prf_a')).toEqual({
      ...DEFAULT_BACKGROUND,
      template: 'metal',
    })
    mocked.patch.mockResolvedValue(
      settings({ background: { ...DEFAULT_BACKGROUND, template: 'night' } }),
    )
    const saved = await saveBackgroundSettings('prf_a', {
      ...DEFAULT_BACKGROUND,
      template: 'night',
    })
    expect(saved.template).toBe('night')
  })
})

describe('wallet passes', () => {
  it('surfaces the pending state from the API (never fakes success)', async () => {
    mocked.post.mockRejectedValue(new PendingIntegrationError('Apple Wallet pass'))
    await expect(addToWallet('apple', 'prf_a')).rejects.toBeInstanceOf(PendingIntegrationError)
    expect(mocked.post).toHaveBeenCalledWith('/connect/profiles/prf_a/wallet/apple', undefined, {
      responseType: 'blob',
    })
  })

  it('opens the Google save link', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    mocked.post.mockResolvedValue({ saveUrl: 'https://pay.google.com/gp/v/save/jwt' })
    await addToWallet('google', 'prf_a')
    expect(open).toHaveBeenCalledWith('https://pay.google.com/gp/v/save/jwt', '_blank', 'noopener')
  })
})
