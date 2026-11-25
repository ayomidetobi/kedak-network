import { drawMark, drawQr, type QrRenderStyle } from './qr'

/**
 * Print-ready table tent / counter card: 1200×1700 px (A6 portrait at ~290 dpi), ink header,
 * the QR code on white, name and profile URL. Fixed brand colours so it prints the same in
 * light and dark mode.
 */
export const TENT_WIDTH = 1200
export const TENT_HEIGHT = 1700

export interface TentData {
  fullName: string
  role: string
  displayUrl: string
  qrValue: string
  qrStyle: QrRenderStyle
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
  ctx.save()
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, W, H)

  // Header band
  const header = 360
  const gradient = ctx.createLinearGradient(0, 0, W, header)
  gradient.addColorStop(0, '#1d1d20')
  gradient.addColorStop(1, '#0d0d0f')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, W, header)
  const glow = ctx.createRadialGradient(W * 0.9, 0, 0, W * 0.9, 0, 520)
  glow.addColorStop(0, 'rgba(196,98,45,0.55)')
  glow.addColorStop(1, 'rgba(196,98,45,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, header)

  drawMark(ctx, 120, 110, 64, '#c4622d')
  ctx.fillStyle = '#f2f2f5'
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
  ctx.fillStyle = '#b4532a'
  fit(ctx, data.displayUrl, 600, 40, W - 160)
  ctx.fillText(data.displayUrl, W / 2, H - 110)

  ctx.fillStyle = '#c4622d'
  ctx.fillRect(0, H - 28, W, 28)
  ctx.restore()
}
