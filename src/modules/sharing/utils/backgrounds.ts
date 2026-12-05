import type { BackgroundSettings, BackgroundTemplate } from '../../../services/sharing'
import { luminance } from '../../profiles/utils'
import { KEDAK_COPPER, isLight, mix, readableOn, rgba, shade, tint } from './brand'
import { drawMark, drawQr } from './qr'

/**
 * Virtual backgrounds drawn on a 1920×1080 canvas. Details sit in the outer third (left or
 * right) so the person in the middle never covers them. Video apps mirror only your own
 * preview, so the text reads correctly for everyone else.
 *
 * `data.accent` is the brand colour (Pro and Team). It drives the "Brand" template and replaces
 * the copper glows, rules and highlights in the others. Without it (or with copper) every
 * template looks exactly as before.
 */
export const BACKGROUND_WIDTH = 1920
export const BACKGROUND_HEIGHT = 1080

export interface BackgroundData {
  fullName: string
  jobTitle: string
  company: string
  /** Shown under the QR code: kedak.site/@ayo */
  displayUrl: string
  /** Encoded in the QR code (?src=link). */
  qrValue: string
  photo: HTMLImageElement | null
  logo: HTMLImageElement | null
  /** Brand colour (#rrggbb); Kedak copper when not given. */
  accent?: string
}

interface Palette {
  text: string
  muted: string
  accent: string
  /** Panel behind the QR code. */
  qrPanel: string
  qrInk: string
}

export const BACKGROUND_TEMPLATES: {
  key: BackgroundTemplate
  label: string
  description: string
}[] = [
  { key: 'brand', label: 'Brand', description: 'Your brand colour, deepening to a shade' },
  { key: 'ink', label: 'Ink', description: 'Deep black with an accent glow' },
  { key: 'copper', label: 'Copper', description: 'Warm copper gradient' },
  { key: 'light', label: 'Light minimal', description: 'Soft paper white, accent rule' },
  { key: 'metal', label: 'Metal card', description: 'Brushed graphite with a Kedak card' },
  { key: 'office', label: 'Office', description: 'Soft, blurred studio tones' },
  { key: 'night', label: 'Night', description: 'Midnight blue with accent light' },
]

const PALETTES: Record<Exclude<BackgroundTemplate, 'brand'>, Palette> = {
  ink: {
    text: '#fafafa',
    muted: '#b3b3bb',
    accent: '#e08a5a',
    qrPanel: '#ffffff',
    qrInk: '#171719',
  },
  copper: {
    text: '#ffffff',
    muted: '#fde3d2',
    accent: '#ffffff',
    qrPanel: '#ffffff',
    qrInk: '#5a2a12',
  },
  light: {
    text: '#171719',
    muted: '#67676e',
    accent: '#c4622d',
    qrPanel: '#ffffff',
    qrInk: '#171719',
  },
  metal: {
    text: '#f4f4f6',
    muted: '#c2c2c9',
    accent: '#e9a37a',
    qrPanel: '#ffffff',
    qrInk: '#171719',
  },
  office: {
    text: '#1f1c1a',
    muted: '#5f5752',
    accent: '#b4532a',
    qrPanel: '#ffffff',
    qrInk: '#1f1c1a',
  },
  night: {
    text: '#f3f5fa',
    muted: '#aab4c8',
    accent: '#e08a5a',
    qrPanel: '#ffffff',
    qrInk: '#101a2e',
  },
}

/** The brand template's gradient ends: light brands stay light, others deepen. */
function brandStops(accent: string): [string, string] {
  return [accent, shade(accent, isLight(accent) ? 0.2 : 0.55)]
}

/** A brand colour that stands out on a dark backdrop (near-black brands are lifted). */
function onDark(accent: string): string {
  return luminance(accent) < 0.08 ? tint(accent, 0.55) : accent
}

/** The palette for a template in the brand colour. */
export function paletteFor(template: BackgroundTemplate, accent: string = KEDAK_COPPER): Palette {
  if (template === 'brand') {
    const [top, bottom] = brandStops(accent)
    const text = readableOn(mix(top, bottom, 0.5))
    return {
      text,
      muted: mix(text, top, 0.25),
      accent: text,
      qrPanel: '#ffffff',
      qrInk: isLight(accent) ? '#171719' : shade(accent, 0.6),
    }
  }
  const base = PALETTES[template]
  if (accent.toLowerCase() === KEDAK_COPPER || template === 'copper') return base
  const dark = template === 'ink' || template === 'metal' || template === 'night'
  return {
    ...base,
    accent: dark ? tint(onDark(accent), 0.25) : isLight(accent) ? shade(accent, 0.45) : accent,
  }
}

function paintBackdrop(
  ctx: CanvasRenderingContext2D,
  template: BackgroundTemplate,
  accent: string = KEDAK_COPPER,
) {
  // Copper glows and rules become the brand colour (identical for copper).
  const glow = (alpha: number) => rgba(onDark(accent), alpha)
  const W = BACKGROUND_WIDTH
  const H = BACKGROUND_HEIGHT
  const radial = (x: number, y: number, r: number, colour: string) => {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r)
    gradient.addColorStop(0, colour)
    gradient.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, W, H)
  }
  const linear = (stops: [number, string][], x1 = 0, y1 = 0, x2 = W, y2 = H) => {
    const gradient = ctx.createLinearGradient(x1, y1, x2, y2)
    for (const [offset, colour] of stops) gradient.addColorStop(offset, colour)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, W, H)
  }

  switch (template) {
    case 'brand': {
      const [top, bottom] = brandStops(accent)
      linear([
        [0, top],
        [1, bottom],
      ])
      radial(W * 0.85, H * 0.1, 820, rgba(tint(accent, 0.35), 0.28))
      radial(W * 0.1, H * 1.05, 640, 'rgba(0,0,0,0.18)')
      break
    }
    case 'ink':
      linear([
        [0, '#18181b'],
        [1, '#0b0b0c'],
      ])
      radial(W * 0.88, H * 0.05, 760, glow(0.42))
      radial(W * 0.1, H * 1.05, 620, glow(0.14))
      break
    case 'copper':
      linear([
        [0, '#7a3518'],
        [0.55, '#c4622d'],
        [1, '#e3976a'],
      ])
      radial(W * 0.5, H * 0.5, 900, 'rgba(255,236,220,0.16)')
      break
    case 'light':
      linear([
        [0, '#fbfaf8'],
        [1, '#efece8'],
      ])
      radial(W * 0.95, H * 0.0, 700, rgba(accent, 0.1))
      ctx.fillStyle = accent
      ctx.fillRect(0, H - 14, W, 14)
      break
    case 'metal': {
      linear(
        [
          [0, '#3a3b40'],
          [0.5, '#1d1e22'],
          [1, '#2c2d32'],
        ],
        0,
        0,
        W,
        0,
      )
      // Brushed streaks
      ctx.globalAlpha = 0.05
      for (let y = 0; y < H; y += 3) {
        ctx.fillStyle = (y * 7919) % 5 < 2 ? '#ffffff' : '#000000'
        ctx.fillRect(0, y, W, 1)
      }
      ctx.globalAlpha = 1
      radial(W * 0.5, -200, 900, 'rgba(255,255,255,0.10)')
      break
    }
    case 'office':
      linear([
        [0, '#e9e1d8'],
        [1, '#d7cdc2'],
      ])
      radial(W * 0.2, H * 0.25, 520, 'rgba(255,248,238,0.85)')
      radial(W * 0.82, H * 0.2, 460, 'rgba(196,140,98,0.35)')
      radial(W * 0.55, H * 0.95, 640, 'rgba(120,104,92,0.30)')
      radial(W * 0.95, H * 0.85, 420, 'rgba(255,255,255,0.55)')
      // Soft "window" verticals
      ctx.globalAlpha = 0.08
      ctx.fillStyle = '#ffffff'
      for (let x = 1240; x < W; x += 170) ctx.fillRect(x, 0, 90, H)
      ctx.globalAlpha = 1
      break
    case 'night':
      linear([
        [0, '#0f1a30'],
        [1, '#070b16'],
      ])
      radial(W * 0.1, H * 0.0, 700, glow(0.3))
      radial(W * 0.9, H * 1.0, 820, 'rgba(56,92,160,0.30)')
      break
  }
}

/** A tilted Kedak card in the far corner (metal template). */
function paintCard(ctx: CanvasRenderingContext2D, side: 'left' | 'right', accent: string) {
  const width = 420
  const height = width / 1.586
  const cx = side === 'left' ? BACKGROUND_WIDTH - 300 : 300
  const cy = BACKGROUND_HEIGHT - 230
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(side === 'left' ? -0.16 : 0.16)
  ctx.shadowColor = 'rgba(0,0,0,0.45)'
  ctx.shadowBlur = 50
  ctx.shadowOffsetY = 24
  const gradient = ctx.createLinearGradient(-width / 2, -height / 2, width / 2, height / 2)
  gradient.addColorStop(0, '#2a2a2e')
  gradient.addColorStop(0.6, '#111113')
  gradient.addColorStop(1, '#232327')
  ctx.fillStyle = gradient
  roundRect(ctx, -width / 2, -height / 2, width, height, 22)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = 'rgba(153,153,166,0.45)'
  ctx.lineWidth = 2
  ctx.stroke()
  drawMark(ctx, -width / 2 + 44, -height / 2 + 52, 46, onDark(accent))
  ctx.fillStyle = '#f2f2f5'
  ctx.font = '600 30px Inter, Arial, sans-serif'
  ctx.textBaseline = 'middle'
  ctx.fillText('kedak', -width / 2 + 78, -height / 2 + 52)
  ctx.restore()
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Shrinks the font until the text fits `maxWidth`. */
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: number,
  size: number,
  maxWidth: number,
): number {
  let current = size
  ctx.font = `${weight} ${current}px Inter, Arial, sans-serif`
  while (current > 18 && ctx.measureText(text).width > maxWidth) {
    current -= 2
    ctx.font = `${weight} ${current}px Inter, Arial, sans-serif`
  }
  return current
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  size: number,
) {
  const ratio = Math.max(size / image.naturalWidth, size / image.naturalHeight)
  const w = image.naturalWidth * ratio
  const h = image.naturalHeight * ratio
  ctx.save()
  ctx.beginPath()
  ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2)
  ctx.clip()
  ctx.drawImage(image, x + (size - w) / 2, y + (size - h) / 2, w, h)
  ctx.restore()
}

/** Paints the whole background into `ctx` (already scaled to 1920×1080 logical units). */
export function drawBackground(
  ctx: CanvasRenderingContext2D,
  settings: BackgroundSettings,
  data: BackgroundData,
): void {
  const accent = data.accent ?? KEDAK_COPPER
  const palette = paletteFor(settings.template, accent)
  const W = BACKGROUND_WIDTH
  const H = BACKGROUND_HEIGHT
  const left = settings.position === 'left'
  const columnWidth = 520
  const x = left ? 120 : W - 120 - columnWidth
  const align: CanvasTextAlign = left ? 'left' : 'right'
  const anchorX = left ? x : x + columnWidth

  ctx.save()
  ctx.clearRect(0, 0, W, H)
  paintBackdrop(ctx, settings.template, accent)
  if (settings.template === 'metal') paintCard(ctx, settings.position, accent)

  // Brand (top of the details column)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.font = '600 34px Inter, Arial, sans-serif'
  const brandWidth = 40 + 14 + ctx.measureText('kedak').width
  const brandX = left ? x : x + columnWidth - brandWidth
  const markColour =
    settings.template === 'copper' || settings.template === 'brand'
      ? palette.text
      : settings.template === 'light' || settings.template === 'office'
        ? accent
        : onDark(accent)
  drawMark(ctx, brandX + 15, 120, 44, markColour)
  ctx.fillStyle = palette.text
  ctx.fillText('kedak', brandX + 44, 121)

  // Company logo opposite the brand at the top corner
  if (settings.showLogo && data.logo) {
    const maxW = 220
    const maxH = 80
    const ratio = Math.min(maxW / data.logo.naturalWidth, maxH / data.logo.naturalHeight)
    const w = data.logo.naturalWidth * ratio
    const h = data.logo.naturalHeight * ratio
    const logoX = left ? W - 120 - w : 120
    ctx.drawImage(data.logo, logoX, 120 - h / 2, w, h)
  }

  // Details block, vertically from ~y=330
  let y = 330
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  if (settings.showPhoto && data.photo) {
    const size = 132
    drawImageCover(ctx, data.photo, left ? x : x + columnWidth - size, y - 40, size)
    ctx.strokeStyle = palette.accent
    ctx.lineWidth = 4
    ctx.beginPath()
    const cx = left ? x + size / 2 : x + columnWidth - size / 2
    ctx.arc(cx, y - 40 + size / 2, size / 2 + 4, 0, Math.PI * 2)
    ctx.stroke()
    y += size + 30
  }

  const name = data.fullName.trim() || 'Your name'
  const nameSize = fitText(ctx, name, 650, 76, columnWidth)
  ctx.fillStyle = palette.text
  ctx.fillText(name, anchorX, y + nameSize * 0.8)
  y += nameSize * 0.8 + 18

  ctx.fillStyle = palette.accent
  ctx.fillRect(left ? x : x + columnWidth - 72, y, 72, 5)
  y += 50

  const role = data.jobTitle.trim()
  if (role) {
    const size = fitText(ctx, role, 500, 40, columnWidth)
    ctx.fillStyle = palette.text
    ctx.fillText(role, anchorX, y)
    y += size + 14
  }
  const company = data.company.trim()
  if (company) {
    fitText(ctx, company, 400, 36, columnWidth)
    ctx.fillStyle = palette.muted
    ctx.fillText(company, anchorX, y)
  }

  // QR code at the bottom of the column
  if (settings.showQr && data.qrValue) {
    const panel = 236
    const panelX = left ? x : x + columnWidth - panel
    const panelY = H - 120 - panel - 46
    ctx.fillStyle = palette.qrPanel
    roundRect(ctx, panelX, panelY, panel, panel, 22)
    ctx.fill()
    drawQr(
      ctx,
      data.qrValue,
      { foreground: palette.qrInk, background: null, errorCorrection: 'M', mark: false },
      panelX + 10,
      panelY + 10,
      panel - 20,
    )
    ctx.textAlign = align
    ctx.fillStyle = palette.text
    ctx.font = '600 24px Inter, Arial, sans-serif'
    ctx.fillText('Scan to connect', anchorX, panelY + panel + 38)
    ctx.fillStyle = palette.muted
    fitText(ctx, data.displayUrl, 400, 22, columnWidth)
    ctx.fillText(data.displayUrl, anchorX, panelY + panel + 70)
  } else if (data.displayUrl) {
    ctx.fillStyle = palette.muted
    fitText(ctx, data.displayUrl, 500, 26, columnWidth)
    ctx.fillText(data.displayUrl, anchorX, H - 140)
  }

  ctx.restore()
}

/** Loads an image for canvas drawing (null when missing or broken). */
export function loadImage(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null)
  return new Promise((resolve) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = url
  })
}
