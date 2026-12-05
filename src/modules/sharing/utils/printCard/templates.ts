import { isLight, mix, readableOn, shade, tint } from '../brand'
import {
  cloneDesign,
  type CardAlign,
  type CardColors,
  type CardFont,
  type CardPattern,
  type CardScale,
  type CardSide,
  type CardVAlign,
  type PrintCardDesign,
  type QrPosition,
  type TemplateKey,
} from './design'

/**
 * Built-in business card templates. A template is a style: colours, pattern, fonts, alignment
 * and QR placement for each side. Applying one keeps the user's content (details on each side,
 * text overrides, background images, QR on/off, card size).
 */
interface SideStyle {
  align: CardAlign
  valign: CardVAlign
  scale: CardScale
  font: CardFont
  qrPosition: QrPosition
  qrSize: CardScale
}

export interface CardTemplate {
  key: TemplateKey
  label: string
  description: string
  tone: 'dark' | 'light'
  pattern: CardPattern
  colors: CardColors
  qr: { dark: string; light: string }
  front: SideStyle
  back: SideStyle
}

const INK = '#171719'
const COPPER = '#c4622d'
const WHITE = '#ffffff'

export const CARD_TEMPLATES: CardTemplate[] = [
  {
    key: 'ink',
    label: 'Ink',
    description: 'Deep black with a copper glow',
    tone: 'dark',
    pattern: 'glow',
    colors: {
      background: '#1b1b1e',
      background2: '#0b0b0c',
      gradient: true,
      text: '#fafafa',
      accent: '#e08a5a',
    },
    qr: { dark: INK, light: WHITE },
    front: {
      align: 'left',
      valign: 'bottom',
      scale: 'm',
      font: 'sans',
      qrPosition: 'right',
      qrSize: 'm',
    },
    back: {
      align: 'left',
      valign: 'middle',
      scale: 'm',
      font: 'sans',
      qrPosition: 'right',
      qrSize: 'm',
    },
  },
  {
    key: 'paper',
    label: 'Paper',
    description: 'Warm white with a copper rule',
    tone: 'light',
    pattern: 'rule',
    colors: {
      background: '#fbfaf8',
      background2: '#efece8',
      gradient: false,
      text: INK,
      accent: COPPER,
    },
    qr: { dark: INK, light: WHITE },
    front: {
      align: 'left',
      valign: 'middle',
      scale: 'm',
      font: 'sans',
      qrPosition: 'right',
      qrSize: 'm',
    },
    back: {
      align: 'left',
      valign: 'middle',
      scale: 'm',
      font: 'sans',
      qrPosition: 'right',
      qrSize: 'm',
    },
  },
  {
    key: 'copper',
    label: 'Copper',
    description: 'Bold copper gradient',
    tone: 'dark',
    pattern: 'none',
    colors: {
      background: '#7a3518',
      background2: '#b85a2b',
      gradient: true,
      text: WHITE,
      accent: '#ffe3cf',
    },
    qr: { dark: '#4a1f0b', light: WHITE },
    front: {
      align: 'center',
      valign: 'middle',
      scale: 'l',
      font: 'sans',
      qrPosition: 'right',
      qrSize: 'm',
    },
    back: {
      align: 'left',
      valign: 'middle',
      scale: 'm',
      font: 'sans',
      qrPosition: 'right',
      qrSize: 'm',
    },
  },
  {
    key: 'minimal',
    label: 'Minimal',
    description: 'Clean white, classic serif',
    tone: 'light',
    pattern: 'none',
    colors: {
      background: WHITE,
      background2: '#f4f4f5',
      gradient: false,
      text: '#232327',
      accent: '#67676e',
    },
    qr: { dark: '#232327', light: WHITE },
    front: {
      align: 'center',
      valign: 'middle',
      scale: 's',
      font: 'serif',
      qrPosition: 'center',
      qrSize: 's',
    },
    back: {
      align: 'center',
      valign: 'middle',
      scale: 's',
      font: 'serif',
      qrPosition: 'right',
      qrSize: 's',
    },
  },
  {
    key: 'bold',
    label: 'Bold',
    description: 'Black with a copper band',
    tone: 'dark',
    pattern: 'band',
    colors: {
      background: '#0b0b0c',
      background2: '#1d1e22',
      gradient: false,
      text: WHITE,
      accent: COPPER,
    },
    qr: { dark: INK, light: WHITE },
    front: {
      align: 'left',
      valign: 'bottom',
      scale: 'l',
      font: 'sans',
      qrPosition: 'right',
      qrSize: 'm',
    },
    back: {
      align: 'left',
      valign: 'bottom',
      scale: 'm',
      font: 'sans',
      qrPosition: 'right',
      qrSize: 'l',
    },
  },
  {
    key: 'waves',
    label: 'Kedak waves',
    description: 'Graphite with the Kedak card waves',
    tone: 'dark',
    pattern: 'waves',
    colors: {
      background: '#232327',
      background2: '#111113',
      gradient: true,
      text: '#f4f4f6',
      accent: COPPER,
    },
    qr: { dark: INK, light: WHITE },
    front: {
      align: 'left',
      valign: 'top',
      scale: 'm',
      font: 'sans',
      qrPosition: 'right',
      qrSize: 'm',
    },
    back: {
      align: 'left',
      valign: 'middle',
      scale: 'm',
      font: 'sans',
      qrPosition: 'right',
      qrSize: 'm',
    },
  },
]

export function templateByKey(key: TemplateKey): CardTemplate {
  return CARD_TEMPLATES.find((template) => template.key === key) ?? CARD_TEMPLATES[0]!
}

function styledSide(side: CardSide, style: SideStyle, qr: CardTemplate['qr']): CardSide {
  return {
    ...side,
    align: style.align,
    valign: style.valign,
    scale: style.scale,
    font: style.font,
    qr: {
      ...side.qr,
      position: style.qrPosition,
      size: style.qrSize,
      dark: qr.dark,
      light: qr.light,
    },
  }
}

/** The design with `key`'s style; content (fields, overrides, images, QR on/off, size) kept. */
export function applyTemplate(design: PrintCardDesign, key: TemplateKey): PrintCardDesign {
  const template = templateByKey(key)
  const next = cloneDesign(design)
  next.template = template.key
  next.pattern = template.pattern
  next.colors = { ...template.colors }
  next.front = styledSide(next.front, template.front, template.qr)
  next.back = styledSide(next.back, template.back, template.qr)
  return next
}

/** A new design: the Ink template, name/title/company/logo on the front, contacts + QR on the back. */
export function defaultDesign(): PrintCardDesign {
  const blankSide = (fields: CardSide['fields'], qr: boolean): CardSide => ({
    fields,
    align: 'left',
    valign: 'middle',
    scale: 'm',
    font: 'sans',
    qr: { show: qr, position: 'right', size: 'm', dark: INK, light: WHITE },
    image: null,
  })
  return applyTemplate(
    {
      version: 1,
      size: 'eu',
      showGuides: true,
      template: 'ink',
      pattern: 'glow',
      colors: { ...CARD_TEMPLATES[0]!.colors },
      overrides: {},
      front: blankSide(['fullName', 'jobTitle', 'company', 'logo'], false),
      back: blankSide(['phone', 'email', 'website', 'location'], true),
    },
    'ink',
  )
}

/**
 * "Brand colour" preset (Pro and Team): the brand colour deepening to a shade, readable text,
 * and a highlight that stands out on it.
 */
export function brandCardColors(brand: string): CardColors {
  const background2 = shade(brand, isLight(brand) ? 0.18 : 0.45)
  const text = readableOn(mix(brand, background2, 0.5))
  return {
    background: brand,
    background2,
    gradient: true,
    text,
    accent: text === '#ffffff' ? tint(brand, 0.7) : shade(brand, 0.6),
  }
}

/** Colour presets for the Colors panel: [background, background2, text, accent]. */
export const COLOR_PRESETS: { label: string; colors: CardColors }[] = [
  ...CARD_TEMPLATES.map((template) => ({ label: template.label, colors: { ...template.colors } })),
  {
    label: 'Navy',
    colors: {
      background: '#13213b',
      background2: '#0a1222',
      gradient: true,
      text: '#f3f5fa',
      accent: '#e08a5a',
    },
  },
  {
    label: 'Forest',
    colors: {
      background: '#163b2f',
      background2: '#0d241c',
      gradient: true,
      text: '#f2f7f4',
      accent: '#d9b77a',
    },
  },
  {
    label: 'Sand',
    colors: {
      background: '#efe6d8',
      background2: '#e2d4bd',
      gradient: false,
      text: '#2b2520',
      accent: '#9a4a20',
    },
  },
]
