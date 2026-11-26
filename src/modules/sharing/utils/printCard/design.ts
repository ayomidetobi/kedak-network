/**
 * Business card design document (version 1). Stored by the API per profile
 * (`PUT /connect/profiles/{id}/print-card`), validated there with the same rules
 * (apps/connect_sharing/print_card_services.py): whitelisted keys, enums, #rrggbb colours,
 * text overrides up to 120 characters, background images that are the owner's uploads.
 *
 * Content (which details, text overrides, images, QR on/off) belongs to the user; style
 * (colours, pattern, alignment, fonts, QR placement) comes from a template and can be tuned.
 */

export const CARD_FIELDS = [
  'fullName',
  'jobTitle',
  'company',
  'phone',
  'email',
  'website',
  'location',
  'logo',
] as const
export type CardField = (typeof CARD_FIELDS)[number]
export const TEXT_FIELDS = CARD_FIELDS.filter((field) => field !== 'logo') as Exclude<
  CardField,
  'logo'
>[]
export type TextField = (typeof TEXT_FIELDS)[number]

export const FIELD_LABELS: Record<CardField, string> = {
  fullName: 'Full name',
  jobTitle: 'Job title',
  company: 'Company',
  phone: 'Phone',
  email: 'Email',
  website: 'Website',
  location: 'Location',
  logo: 'Logo',
}

export const TEMPLATE_KEYS = ['ink', 'paper', 'copper', 'minimal', 'bold', 'waves'] as const
export type TemplateKey = (typeof TEMPLATE_KEYS)[number]
export const PATTERNS = ['none', 'glow', 'rule', 'band', 'waves'] as const
export type CardPattern = (typeof PATTERNS)[number]
export const SIZES = ['eu', 'us'] as const
export type CardSize = (typeof SIZES)[number]
export const ALIGNS = ['left', 'center', 'right'] as const
export type CardAlign = (typeof ALIGNS)[number]
export const VALIGNS = ['top', 'middle', 'bottom'] as const
export type CardVAlign = (typeof VALIGNS)[number]
export const SCALES = ['s', 'm', 'l'] as const
export type CardScale = (typeof SCALES)[number]
export const FONTS = ['sans', 'serif', 'mono'] as const
export type CardFont = (typeof FONTS)[number]
export const QR_POSITIONS = ['left', 'center', 'right'] as const
export type QrPosition = (typeof QR_POSITIONS)[number]
export const IMAGE_FITS = ['cover', 'contain'] as const
export const IMAGE_POSITIONS = ['center', 'top', 'bottom', 'left', 'right'] as const
export const OVERLAYS = ['none', 'darken', 'lighten'] as const

export const MAX_OVERRIDE_LENGTH = 120

export interface CardQr {
  show: boolean
  position: QrPosition
  size: CardScale
  /** Code colour (#rrggbb). Must be darker than `light` with enough contrast to scan. */
  dark: string
  /** Quiet-zone/background colour (#rrggbb). */
  light: string
}

export interface CardImage {
  uploadId: string
  /** Set by the API from uploadId. */
  url?: string
  fit: (typeof IMAGE_FITS)[number]
  position: (typeof IMAGE_POSITIONS)[number]
  overlay: (typeof OVERLAYS)[number]
}

export interface CardSide {
  /** Details shown on this side, in display order. */
  fields: CardField[]
  align: CardAlign
  valign: CardVAlign
  scale: CardScale
  font: CardFont
  qr: CardQr
  image: CardImage | null
}

export interface CardColors {
  background: string
  /** Second gradient colour (used when `gradient`). */
  background2: string
  gradient: boolean
  text: string
  accent: string
}

export type SideKey = 'front' | 'back'

/** The designer's tool panels (speed dial on phones, side panel on desktop). */
export type FabAction = 'upload' | 'templates' | 'colors' | 'edit'

export interface PrintCardDesign {
  version: 1
  size: CardSize
  showGuides: boolean
  template: TemplateKey
  pattern: CardPattern
  colors: CardColors
  /** Text that replaces the profile's value on the card only ('' or missing = profile value). */
  overrides: Partial<Record<TextField, string>>
  front: CardSide
  back: CardSide
}

const HEX = /^#[0-9a-f]{6}$/i

export function isHex(value: unknown): value is string {
  return typeof value === 'string' && HEX.test(value)
}

export function cloneDesign(design: PrintCardDesign): PrintCardDesign {
  return JSON.parse(JSON.stringify(design)) as PrintCardDesign
}

/** Control characters (new lines, tabs) become spaces: card lines are single-line text. */
export function singleLine(text: string): string {
  return Array.from(text, (char) => {
    const code = char.charCodeAt(0)
    return code < 32 || code === 127 ? ' ' : char
  }).join('')
}

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback
}

function colour(value: unknown, fallback: string): string {
  return isHex(value) ? value.toLowerCase() : fallback
}

function normaliseSide(raw: unknown, fallback: CardSide): CardSide {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Partial<CardSide>
  const fields = Array.isArray(value.fields)
    ? value.fields.filter(
        (item, index, list): item is CardField =>
          (CARD_FIELDS as readonly string[]).includes(item) && list.indexOf(item) === index,
      )
    : fallback.fields
  const qr = (value.qr && typeof value.qr === 'object' ? value.qr : {}) as Partial<CardQr>
  const image = value.image as Partial<CardImage> | null | undefined
  return {
    fields,
    align: pick(value.align, ALIGNS, fallback.align),
    valign: pick(value.valign, VALIGNS, fallback.valign),
    scale: pick(value.scale, SCALES, fallback.scale),
    font: pick(value.font, FONTS, fallback.font),
    qr: {
      show: typeof qr.show === 'boolean' ? qr.show : fallback.qr.show,
      position: pick(qr.position, QR_POSITIONS, fallback.qr.position),
      size: pick(qr.size, SCALES, fallback.qr.size),
      dark: colour(qr.dark, fallback.qr.dark),
      light: colour(qr.light, fallback.qr.light),
    },
    image:
      image && typeof image === 'object' && typeof image.uploadId === 'string'
        ? {
            uploadId: image.uploadId,
            ...(typeof image.url === 'string' ? { url: image.url } : {}),
            fit: pick(image.fit, IMAGE_FITS, 'cover'),
            position: pick(image.position, IMAGE_POSITIONS, 'center'),
            overlay: pick(image.overlay, OVERLAYS, 'none'),
          }
        : null,
  }
}

/**
 * Any stored or partial value -> a complete, valid design. Unknown keys are dropped and invalid
 * values fall back to `fallback` (the defaults), so an older or damaged design still opens.
 */
export function normaliseDesign(raw: unknown, fallback: PrintCardDesign): PrintCardDesign {
  const value = (raw && typeof raw === 'object' ? raw : {}) as Partial<PrintCardDesign>
  const colors = (
    value.colors && typeof value.colors === 'object' ? value.colors : {}
  ) as Partial<CardColors>
  const overrides: Partial<Record<TextField, string>> = {}
  const rawOverrides = value.overrides && typeof value.overrides === 'object' ? value.overrides : {}
  for (const key of TEXT_FIELDS) {
    const text = (rawOverrides as Record<string, unknown>)[key]
    if (typeof text === 'string' && text) {
      overrides[key] = singleLine(text).slice(0, MAX_OVERRIDE_LENGTH)
    }
  }
  return {
    version: 1,
    size: pick(value.size, SIZES, fallback.size),
    showGuides: typeof value.showGuides === 'boolean' ? value.showGuides : fallback.showGuides,
    template: pick(value.template, TEMPLATE_KEYS, fallback.template),
    pattern: pick(value.pattern, PATTERNS, fallback.pattern),
    colors: {
      background: colour(colors.background, fallback.colors.background),
      background2: colour(colors.background2, fallback.colors.background2),
      gradient: typeof colors.gradient === 'boolean' ? colors.gradient : fallback.colors.gradient,
      text: colour(colors.text, fallback.colors.text),
      accent: colour(colors.accent, fallback.colors.accent),
    },
    overrides,
    front: normaliseSide(value.front, fallback.front),
    back: normaliseSide(value.back, fallback.back),
  }
}

/** The design as the API expects it (empty overrides dropped, image URLs left to the server). */
export function toApiDesign(design: PrintCardDesign): PrintCardDesign {
  const copy = cloneDesign(design)
  for (const key of Object.keys(copy.overrides) as TextField[]) {
    if (!copy.overrides[key]) delete copy.overrides[key]
  }
  return copy
}

// --- Card content from a profile --------------------------------------------------------------

export interface CardProfileData {
  fullName: string
  jobTitle: string
  company: string
  phone: string
  email: string
  website: string
  location: string
  logoUrl: string | null
  /** Encoded in the QR code: https://<site>/@slug?src=qr */
  qrValue: string
}

/** "https://www.kedak.site/" -> "www.kedak.site" (cards show the short form). */
export function displayWebsite(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '')
}

/** The text shown for a field: the override if set, else the profile's value. */
export function fieldText(design: PrintCardDesign, data: CardProfileData, field: TextField) {
  const override = design.overrides[field]?.trim()
  if (override) return override
  const value = data[field].trim()
  return field === 'website' ? displayWebsite(value) : value
}
