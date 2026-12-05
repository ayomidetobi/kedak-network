/**
 * Sharing settings over the Kedak Connect API: QR code style, email signature and virtual
 * background per profile (one document, `GET/PATCH /connect/profiles/{id}/share-settings`),
 * plus wallet passes (`POST /connect/profiles/{id}/wallet/apple` returns a .pkpass,
 * `POST /connect/profiles/{id}/wallet/google` returns `{ saveUrl }`; both answer 503
 * `integration_not_configured` until the wallet credentials exist, shown as "pending").
 * Hosted signature images use `POST /connect/uploads` with purpose `signature` (profiles.ts).
 * Server rendering (`GET /connect/profiles/{id}/qr`, `POST .../backgrounds/render`) is for
 * print and bulk export; the browser renders its own previews.
 */
import type { Id, SocialPlatform } from '../types/network'
import { ServiceError } from './errors'
import { get, patch, post } from './http'

// --- Share sources -----------------------------------------------------------------------

/** Where a visit came from; appended as ?src= so analytics can tell channels apart. */
export type ShareSource = 'link' | 'qr' | 'nfc' | 'wallet' | 'email-signature'

// --- QR code style -----------------------------------------------------------------------

export const QR_INK = '#171719'
export const QR_COPPER = '#c4622d'
export const QR_SIZES = [512, 1024, 2048] as const

export type QrErrorCorrection = 'L' | 'M' | 'Q' | 'H'

export interface QrStyle {
  /** 'brand': the profile's brand colour (Pro and Team; ink otherwise or when too light). */
  foreground: 'brand' | 'ink' | 'copper' | 'custom'
  /** Used when foreground is 'custom' (#rrggbb). */
  customColour: string
  background: 'white' | 'transparent'
  errorCorrection: QrErrorCorrection
  /** Kedak mark in the centre (forces error correction H). */
  showMark: boolean
  /** PNG download size in pixels. */
  size: (typeof QR_SIZES)[number]
}

export const DEFAULT_QR_STYLE: QrStyle = {
  foreground: 'ink',
  customColour: '#1f3a5f',
  background: 'white',
  errorCorrection: 'M',
  showMark: false,
  size: 1024,
}

const HEX_RULE = /^#[0-9a-f]{6}$/i

export function isHexColour(value: string): boolean {
  return HEX_RULE.test(value)
}

/**
 * The colour the QR modules are drawn in. `brand` is the resolved brand colour when it may be
 * used (branded and dark enough to scan), else null, and 'brand' falls back to ink.
 */
export function qrForeground(style: QrStyle, brand: string | null = null): string {
  if (style.foreground === 'brand') return brand ?? QR_INK
  if (style.foreground === 'copper') return QR_COPPER
  if (style.foreground === 'custom' && isHexColour(style.customColour)) return style.customColour
  return QR_INK
}

/** Applies the style rules (mark → H, valid size) so stored styles are always consistent. */
export function normaliseQrStyle(style: Partial<QrStyle>): QrStyle {
  const next = { ...DEFAULT_QR_STYLE, ...style }
  if (!QR_SIZES.includes(next.size)) next.size = DEFAULT_QR_STYLE.size
  if (next.showMark) next.errorCorrection = 'H'
  return next
}

// --- Email signature ---------------------------------------------------------------------

export type SignatureTemplate = 'classic' | 'compact' | 'centered' | 'banner'
export type SignatureFont = 'arial' | 'helvetica' | 'georgia'

export interface SignatureSocial {
  id: Id
  platform: SocialPlatform
  /** Handle or URL as on the profile. */
  value: string
  enabled: boolean
}

export interface SignatureFields {
  fullName: string
  jobTitle: string
  company: string
  photoUrl: string | null
  logoUrl: string | null
  phone: string
  email: string
  website: string
  socials: SignatureSocial[]
  showProfileLink: boolean
  buttonText: string
}

export interface SignatureSettings {
  template: SignatureTemplate
  accent: string
  font: SignatureFont
  fields: SignatureFields
  updatedAt: string
}

// --- Virtual backgrounds -----------------------------------------------------------------

export type BackgroundTemplate = 'brand' | 'ink' | 'copper' | 'light' | 'metal' | 'office' | 'night'

export interface BackgroundSettings {
  template: BackgroundTemplate
  showQr: boolean
  position: 'left' | 'right'
  showPhoto: boolean
  showLogo: boolean
}

export const DEFAULT_BACKGROUND: BackgroundSettings = {
  template: 'ink',
  showQr: true,
  position: 'left',
  showPhoto: true,
  showLogo: true,
}

// --- Share settings document -------------------------------------------------------------

interface ShareSettings {
  qr: QrStyle
  signature: SignatureSettings | null
  background: BackgroundSettings
}

function settingsUrl(profileId: Id) {
  return `/connect/profiles/${encodeURIComponent(profileId)}/share-settings`
}

/**
 * The forms key field errors by name (`customColour`, `fullName`, `accent`); the API sends
 * pointers like `/qr/customColour` or `/signature/fields/fullName`, which `http.ts` maps to
 * their last segment, so errors arrive keyed the way the forms expect.
 */
function saveSettings(profileId: Id, body: Partial<ShareSettings>): Promise<ShareSettings> {
  return patch<ShareSettings>(settingsUrl(profileId), body)
}

function loadSettings(profileId: Id): Promise<ShareSettings> {
  return get<ShareSettings>(settingsUrl(profileId))
}

export async function getQrStyle(profileId: Id): Promise<QrStyle> {
  return normaliseQrStyle((await loadSettings(profileId)).qr)
}

export async function saveQrStyle(profileId: Id, style: QrStyle): Promise<QrStyle> {
  if (style.foreground === 'custom' && !isHexColour(style.customColour)) {
    throw new ServiceError('Enter a colour like #1F3A5F.', 'invalid', {
      customColour: 'Use a hex colour like #1F3A5F.',
    })
  }
  const saved = await saveSettings(profileId, { qr: normaliseQrStyle(style) })
  return normaliseQrStyle(saved.qr)
}

/** Saved settings for the profile, or null when the user hasn't saved any yet. */
export async function getSignatureSettings(profileId: Id): Promise<SignatureSettings | null> {
  return (await loadSettings(profileId)).signature
}

export async function saveSignatureSettings(
  profileId: Id,
  settings: Omit<SignatureSettings, 'updatedAt'>,
): Promise<SignatureSettings> {
  const body = {
    template: settings.template,
    accent: settings.accent,
    font: settings.font,
    fields: settings.fields,
  }
  const saved = await saveSettings(profileId, { signature: body as SignatureSettings })
  if (!saved.signature) throw new ServiceError('The signature wasn’t saved. Please try again.')
  return saved.signature
}

export async function getBackgroundSettings(profileId: Id): Promise<BackgroundSettings> {
  return { ...DEFAULT_BACKGROUND, ...(await loadSettings(profileId)).background }
}

export async function saveBackgroundSettings(
  profileId: Id,
  settings: BackgroundSettings,
): Promise<BackgroundSettings> {
  const saved = await saveSettings(profileId, {
    background: { ...DEFAULT_BACKGROUND, ...settings },
  })
  return { ...DEFAULT_BACKGROUND, ...saved.background }
}

// --- Wallet passes (server only) ---------------------------------------------------------

export type WalletKind = 'apple' | 'google'

export const WALLET_FEATURES: Record<WalletKind, string> = {
  apple: 'Apple Wallet pass',
  google: 'Google Wallet pass',
}

function saveBlob(blob: Blob, filename: string) {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') return
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Apple: the API signs a .pkpass, which is downloaded (Safari offers to add it to Wallet).
 * Google: the API returns a signed "Save to Google Wallet" link, opened in a new tab.
 * Without wallet credentials the API answers 503, which surfaces as PendingIntegrationError.
 */
export async function addToWallet(kind: WalletKind, profileId: Id): Promise<void> {
  const base = `/connect/profiles/${encodeURIComponent(profileId)}/wallet/${kind}`
  if (kind === 'apple') {
    const blob = await post<Blob>(base, undefined, { responseType: 'blob' })
    saveBlob(blob, 'kedak-profile.pkpass')
    return
  }
  const { saveUrl } = await post<{ saveUrl: string }>(base)
  if (typeof window !== 'undefined') window.open(saveUrl, '_blank', 'noopener')
}
