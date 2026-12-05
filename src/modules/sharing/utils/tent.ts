import { luminance } from '../../profiles/utils'
import { KEDAK_COPPER, isLight, mix, readableOn, rgba, shade, tint } from './brand'
import { drawMark, drawQr, type QrRenderStyle } from './qr'

/**
 * Print-ready table tent / counter card: 1200×1700 px (A6 portrait at ~290 dpi), a header in
 * deep shades of the brand colour, the QR code on white, name and profile URL. Colours don't
 * depend on light or dark mode, so it prints the same. `accent` is the brand colour (Kedak
 * copper on Free, which gives the original ink-and-copper card).
 */
export const TENT_WIDTH = 1200
export const TENT_HEIGHT = 1700

export interface TentData {
  fullName: string
  role: string
  displayUrl: string
  qrValue: string
  qrStyle: QrRenderStyle
  /** Brand colour (#rrggbb); Kedak copper when not given. */
  accent?: string
}

/** Header, glow, mark, URL and bar colours from the brand colour. */
export function tentPalette(accent: string = KEDAK_COPPER) {
  const copper = accent.toLowerCase() === KEDAK_COPPER
  const top = copper ? '#1d1d20' : shade(accent, 0.72)
  const bottom = copper ? '#0d0d0f' : shade(accent, 0.86)
  // A light brand colour can't carry the URL on white; use a darker version of it there.
  // A near-black brand (e.g. ink) would vanish on the dark header: lift the mark and glow.
  const lifted = luminance(accent) < 0.03 ? tint(accent, 0.7) : accent
  const link = isLight(accent)
    ? shade(accent, 0.55)
    : copper
      ? '#b4532a'
      : mix(accent, '#000000', 0.1)
  return {
    top,
    bottom,
    glow: lifted,
    mark: lifted,
    onHeader: readableOn(top) === '#ffffff' ? '#f2f2f5' : '#171719',
    link,
    bar: accent,
  }
}

function fit(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: number,
  size: number,
  max: number,
) {
  let current = size
  ctx.font = `${weight} ${current}px Inter, Arial, sans-serif`
  while (current > 20 && ctx.measureText(text).width > max) {
    current -= 2
    ctx.font = `${weight} ${current}px Inter, Arial, sans-serif`
  }
}

export function drawTent(ctx: CanvasRenderingContext2D, data: TentData): void {
  const W = TENT_WIDTH
  const H = TENT_HEIGHT
  const colours = tentPalette(data.accent)
  ctx.save()
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, H)

  // Header band
  const header = 360
  const gradient = ctx.createLinearGradient(0, 0, W, header)
  gradient.addColorStop(0, colours.top)
  gradient.addColorStop(1, colours.bottom)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, W, header)
  const glow = ctx.createRadialGradient(W * 0.9, 0, 0, W * 0.9, 0, 520)
  glow.addColorStop(0, rgba(colours.glow, 0.55))
  glow.addColorStop(1, rgba(colours.glow, 0))
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, header)

  drawMark(ctx, 120, 110, 64, colours.mark)
  ctx.fillStyle = colours.onHeader
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.font = '600 46px Inter, Arial, sans-serif'
  ctx.fillText('kedak', 162, 112)

  ctx.font = '650 92px Inter, Arial, sans-serif'
  ctx.fillText('Scan to connect', 96, 250)

  // QR code
  const qrSize = 760
  const qrX = (W - qrSize) / 2
  const qrY = header + 90
  ctx.strokeStyle = '#e2e2e5'
  ctx.lineWidth = 4
  ctx.strokeRect(qrX - 2, qrY - 2, qrSize + 4, qrSize + 4)
  drawQr(ctx, data.qrValue, { ...data.qrStyle, background: '#ffffff' }, qrX, qrY, qrSize)

  // Name, role, URL
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#171719'
  fit(ctx, data.fullName || 'Your name', 650, 72, W - 160)
  ctx.fillText(data.fullName || 'Your name', W / 2, qrY + qrSize + 140)
  if (data.role) {
    ctx.fillStyle = '#67676e'
    fit(ctx, data.role, 450, 40, W - 160)
    ctx.fillText(data.role, W / 2, qrY + qrSize + 205)
  }
  ctx.fillStyle = colours.link
  fit(ctx, data.displayUrl, 600, 40, W - 160)
  ctx.fillText(data.displayUrl, W / 2, H - 110)

  ctx.fillStyle = colours.bar
  ctx.fillRect(0, H - 28, W, 28)
  ctx.restore()
}
