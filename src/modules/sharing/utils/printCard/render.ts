import { drawQr } from '../qr'
import { mix, withAlpha } from './color'
import {
  fieldText,
  type CardField,
  type CardFont,
  type CardImage,
  type CardProfileData,
  type CardScale,
  type CardSide,
  type PrintCardDesign,
  type SideKey,
} from './design'
import { BLEED_MM, trimSize } from './geometry'

/**
 * Draws one side of a business card. The same function paints the on-screen preview (no bleed,
 * canvas sized to the element × devicePixelRatio) and the print export (3 mm bleed, 600 dpi):
 * every coordinate is in millimetres and multiplied by `pxPerMm` at draw time, so text and the QR
 * code are rasterised at the target resolution, never scaled up from a screenshot.
 */
export interface CardAssets {
  logo: HTMLImageElement | null
  front: HTMLImageElement | null
  back: HTMLImageElement | null
}

export interface DrawCardOptions {
  design: PrintCardDesign
  data: CardProfileData
  side: SideKey
  assets: CardAssets
  /** Device pixels per millimetre. */
  pxPerMm: number
  /** Bleed around the trim in mm (0 for the preview). */
  bleed?: number
}

export const FONT_STACKS: Record<CardFont, string> = {
  sans: '"Helvetica Neue", Helvetica, Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", Times, serif',
  mono: 'ui-monospace, Menlo, Consolas, "Courier New", monospace',
}

export const FONT_LABELS: Record<CardFont, string> = {
  sans: 'Sans (Helvetica)',
  serif: 'Serif (Georgia)',
  mono: 'Mono',
}

const SCALE_FACTOR: Record<CardScale, number> = { s: 0.86, m: 1, l: 1.16 }
/** QR side including its quiet zone, in mm. */
export const QR_SIZE_MM: Record<CardScale, number> = { s: 14, m: 17, l: 20 }
const LOGO_HEIGHT_MM: Record<CardScale, number> = { s: 6, m: 8, l: 10 }
const LOGO_MAX_WIDTH_MM = 30
const PADDING_MM = 5
const QR_GAP_MM = 4
const PT = 0.3528 // mm per point

interface TextItem {
  kind: 'text'
  text: string
  size: number
  weight: number
  colour: string
  gapAfter: number
}
interface LogoItem {
  kind: 'logo'
  image: HTMLImageElement
  height: number
  gapAfter: number
}
interface RuleItem {
  kind: 'rule'
  width: number
  height: number
  gapAfter: number
}
type Item = TextItem | LogoItem | RuleItem

function textStyle(field: Exclude<CardField, 'logo'>): {
  size: number
  weight: number
  muted: boolean
} {
  if (field === 'fullName') return { size: 11 * PT, weight: 700, muted: false }
  if (field === 'jobTitle') return { size: 7.6 * PT, weight: 500, muted: false }
  if (field === 'company') return { size: 7.6 * PT, weight: 400, muted: true }
  return { size: 7 * PT, weight: 400, muted: false }
}

function buildItems(
  design: PrintCardDesign,
  data: CardProfileData,
  side: CardSide,
  logo: HTMLImageElement | null,
): Item[] {
  const scale = SCALE_FACTOR[side.scale]
  const text = design.colors.text
  const items: Item[] = []
  for (const field of side.fields) {
    if (field === 'logo') {
      if (logo && logo.naturalWidth > 0) {
        items.push({ kind: 'logo', image: logo, height: LOGO_HEIGHT_MM[side.scale], gapAfter: 3 })
      }
      continue
    }
    const value = fieldText(design, data, field)
    if (!value) continue
    const style = textStyle(field)
    const size = style.size * scale
    items.push({
      kind: 'text',
      text: value,
      size,
      weight: style.weight,
      colour: style.muted ? withAlpha(text, 0.74) : text,
      gapAfter: size * 0.42,
    })
    if (field === 'fullName') {
      const item = items[items.length - 1] as TextItem
      item.gapAfter = 1.4 * scale
      items.push({ kind: 'rule', width: 8 * scale, height: 0.55, gapAfter: 2 * scale })
    }
  }
  // A rule is only a separator: drop it when it ends the block.
  while (items.length && items[items.length - 1]!.kind === 'rule') items.pop()
  return items
}

function fontString(weight: number, sizePx: number, font: CardFont): string {
  return `${weight} ${sizePx.toFixed(2)}px ${FONT_STACKS[font]}`
}

interface Laid {
  item: Item
  /** Final text size in mm (after fitting). */
  size: number
  width: number
  height: number
}

/** Measures every item at `factor`, shrinking long lines to `maxWidth` (never below 60%). */
function layoutItems(
  ctx: CanvasRenderingContext2D,
  items: Item[],
  font: CardFont,
  maxWidth: number,
  factor: number,
  k: number,
): { laid: Laid[]; height: number } {
  const laid: Laid[] = []
  let height = 0
  items.forEach((item, index) => {
    const last = index === items.length - 1
    if (item.kind === 'text') {
      let size = item.size * factor
      const min = size * 0.6
      ctx.font = fontString(item.weight, size * k, font)
      let width = ctx.measureText(item.text).width / k
      while (width > maxWidth && size > min) {
        size *= 0.95
        ctx.font = fontString(item.weight, size * k, font)
        width = ctx.measureText(item.text).width / k
      }
      const lineHeight = size * 1.18
      laid.push({ item, size, width: Math.min(width, maxWidth), height: lineHeight })
      height += lineHeight + (last ? 0 : item.gapAfter * factor)
    } else if (item.kind === 'logo') {
      let h = item.height * factor
      let w = (item.image.naturalWidth / item.image.naturalHeight) * h
      const limit = Math.min(LOGO_MAX_WIDTH_MM, maxWidth)
      if (w > limit) {
        h *= limit / w
        w = limit
      }
      laid.push({ item, size: 0, width: w, height: h })
      height += h + (last ? 0 : item.gapAfter * factor)
    } else {
      laid.push({ item, size: 0, width: item.width, height: item.height })
      height += item.height + (last ? 0 : item.gapAfter * factor)
    }
  })
  return { laid, height }
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  design: PrintCardDesign,
  image: HTMLImageElement | null,
  sideImage: CardImage | null,
  page: { w: number; h: number },
  trim: { x: number; y: number; w: number; h: number },
  k: number,
) {
  const { colors } = design
  const W = page.w * k
  const H = page.h * k
  if (colors.gradient) {
    const gradient = ctx.createLinearGradient(0, 0, W, H)
    gradient.addColorStop(0, colors.background)
    gradient.addColorStop(1, colors.background2)
    ctx.fillStyle = gradient
  } else {
    ctx.fillStyle = colors.background
  }
  ctx.fillRect(0, 0, W, H)

  const radial = (x: number, y: number, r: number, hex: string, alpha: number) => {
    const gradient = ctx.createRadialGradient(x * k, y * k, 0, x * k, y * k, r * k)
    gradient.addColorStop(0, withAlpha(hex, alpha))
    gradient.addColorStop(1, withAlpha(hex, 0))
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, W, H)
  }

  switch (design.pattern) {
    case 'glow':
      radial(trim.x + trim.w * 0.95, trim.y + trim.h * 0.02, trim.w * 0.8, colors.accent, 0.4)
      radial(trim.x + trim.w * 0.02, trim.y + trim.h * 1.05, trim.w * 0.55, colors.accent, 0.13)
      break
    case 'rule':
      ctx.fillStyle = colors.accent
      ctx.fillRect(0, (trim.y + trim.h - 1.6) * k, W, H - (trim.y + trim.h - 1.6) * k)
      break
    case 'band':
      ctx.fillStyle = colors.accent
      ctx.fillRect(0, 0, W, (trim.y + 3.2) * k)
      break
    case 'waves': {
      // The profile card's waves (CardDecor.vue), viewBox 0 0 100 100 stretched over the page.
      ctx.save()
      ctx.scale(W / 100, H / 100)
      ctx.fillStyle = mix(colors.accent, colors.background, 0.19)
      ctx.fill(new Path2D('M40 100 C 60 94, 80 74, 100 44 L 100 100 Z'))
      ctx.fillStyle = mix(colors.accent, colors.background, 0.32)
      ctx.fill(new Path2D('M60 100 C 76 95, 90 82, 100 64 L 100 100 Z'))
      ctx.restore()
      break
    }
    case 'none':
      break
  }

  if (image && sideImage && image.naturalWidth > 0) {
    const iw = image.naturalWidth
    const ih = image.naturalHeight
    const ratio = sideImage.fit === 'cover' ? Math.max(W / iw, H / ih) : Math.min(W / iw, H / ih)
    const w = iw * ratio
    const h = ih * ratio
    let x = (W - w) / 2
    let y = (H - h) / 2
    if (sideImage.position === 'left') x = 0
    if (sideImage.position === 'right') x = W - w
    if (sideImage.position === 'top') y = 0
    if (sideImage.position === 'bottom') y = H - h
    ctx.drawImage(image, x, y, w, h)
    if (sideImage.overlay !== 'none') {
      ctx.fillStyle = sideImage.overlay === 'darken' ? 'rgba(0,0,0,0.45)' : 'rgba(255,255,255,0.6)'
      ctx.fillRect(0, 0, W, H)
    }
  }
}

/** Paints one side into `ctx` (the canvas must be (trim + 2 × bleed) × pxPerMm). */
export function drawCardSide(ctx: CanvasRenderingContext2D, options: DrawCardOptions): void {
  const { design, data, side: sideKey, assets, pxPerMm: k } = options
  const bleed = options.bleed ?? 0
  const side = design[sideKey]
  const trimMm = trimSize(design.size)
  const page = { w: trimMm.width + bleed * 2, h: trimMm.height + bleed * 2 }
  const trim = { x: bleed, y: bleed, w: trimMm.width, h: trimMm.height }

  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, page.w * k, page.h * k)
  drawBackground(ctx, design, assets[sideKey], side.image, page, trim, k)

  // Content box: inside the safe area, with room for the top band.
  const topExtra = design.pattern === 'band' ? 3.2 : 0
  const box = {
    x: trim.x + PADDING_MM,
    y: trim.y + PADDING_MM + topExtra,
    w: trim.w - PADDING_MM * 2,
    h: trim.h - PADDING_MM * 2 - topExtra - (design.pattern === 'rule' ? 1.6 : 0),
  }

  const qr = side.qr
  const qrSize = qr.show && data.qrValue ? Math.min(QR_SIZE_MM[qr.size], box.h) : 0
  const sideBySide = qrSize > 0 && qr.position !== 'center'
  const textBox = {
    x: sideBySide && qr.position === 'left' ? box.x + qrSize + QR_GAP_MM : box.x,
    w: sideBySide ? box.w - qrSize - QR_GAP_MM : box.w,
  }
  const stackedQr = qrSize > 0 && qr.position === 'center' ? qrSize + 3 : 0

  const items = buildItems(design, data, side, assets.logo)
  let factor = 1
  let layout = layoutItems(ctx, items, side.font, textBox.w, factor, k)
  while (layout.height + stackedQr > box.h && factor > 0.6) {
    factor *= 0.92
    layout = layoutItems(ctx, items, side.font, textBox.w, factor, k)
  }

  const groupHeight = layout.height + stackedQr
  const top = (height: number) =>
    side.valign === 'top'
      ? box.y
      : side.valign === 'bottom'
        ? box.y + box.h - height
        : box.y + (box.h - height) / 2

  // QR code
  if (qrSize > 0) {
    const x =
      qr.position === 'left'
        ? box.x
        : qr.position === 'right'
          ? box.x + box.w - qrSize
          : box.x + (box.w - qrSize) / 2
    const y = qr.position === 'center' ? top(groupHeight) : top(qrSize)
    drawQr(
      ctx,
      data.qrValue,
      { foreground: qr.dark, background: qr.light, errorCorrection: 'M', mark: false },
      x * k,
      y * k,
      qrSize * k,
    )
  }

  // Text block
  let y = top(groupHeight) + stackedQr
  const anchor = (width: number) =>
    side.align === 'left'
      ? textBox.x
      : side.align === 'right'
        ? textBox.x + textBox.w - width
        : textBox.x + (textBox.w - width) / 2
  layout.laid.forEach((entry, index) => {
    const last = index === layout.laid.length - 1
    const { item } = entry
    if (item.kind === 'text') {
      ctx.font = fontString(item.weight, entry.size * k, side.font)
      ctx.fillStyle = item.colour
      ctx.textBaseline = 'alphabetic'
      ctx.textAlign = 'left'
      const baseline = y + entry.size * 0.92
      ctx.fillText(item.text, anchor(entry.width) * k, baseline * k, textBox.w * k)
      y += entry.height + (last ? 0 : item.gapAfter * factor)
    } else if (item.kind === 'logo') {
      ctx.drawImage(item.image, anchor(entry.width) * k, y * k, entry.width * k, entry.height * k)
      y += entry.height + (last ? 0 : item.gapAfter * factor)
    } else {
      ctx.fillStyle = design.colors.accent
      ctx.fillRect(anchor(entry.width) * k, y * k, entry.width * k, entry.height * k)
      y += entry.height + (last ? 0 : item.gapAfter * factor)
    }
  })
  ctx.restore()
}

/** A side rendered for print: (trim + 3 mm bleed) at `dpi`. */
export function renderSideCanvas(
  options: Omit<DrawCardOptions, 'pxPerMm' | 'bleed'>,
  dpi: number,
  bleed = BLEED_MM,
): HTMLCanvasElement {
  const trim = trimSize(options.design.size)
  const pxPerMm = dpi / 25.4
  const canvas = document.createElement('canvas')
  canvas.width = Math.round((trim.width + bleed * 2) * pxPerMm)
  canvas.height = Math.round((trim.height + bleed * 2) * pxPerMm)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Your browser can’t draw images here.')
  drawCardSide(ctx, { ...options, pxPerMm, bleed })
  return canvas
}
