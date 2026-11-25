import QRCode from 'qrcode'
import type { QrErrorCorrection } from '../../../services/sharing'

/**
 * QR rendering for the sharing module. One matrix, two outputs: an SVG string (preview and SVG
 * download) and canvas drawing (PNG download, table tent, virtual backgrounds), so every place
 * shows exactly the same code.
 */
export interface QrRenderStyle {
  foreground: string
  /** null = transparent. */
  background: string | null
  errorCorrection: QrErrorCorrection
  /** Kedak mark in the centre. Use with error correction H. */
  mark: boolean
}

/** Quiet zone around the code, in modules (the spec asks for 4). */
export const QR_MARGIN = 4

/** Kedak mark paths (same as BrandMark.vue), viewBox 297 225 425 569. */
const MARK_PATHS = [
  'M297 225H722V291L680 334V267H396L570 449L541 479Z',
  'M297 794H722V727L680 686V752H396L680 456V563L657 540L628 570L722 667V351Z',
]
const MARK_BOX = { x: 297, y: 225, width: 425, height: 569 }

interface Matrix {
  size: number
  dark(row: number, col: number): boolean
}

function matrix(value: string, errorCorrection: QrErrorCorrection, mark: boolean): Matrix {
  const code = QRCode.create(value, { errorCorrectionLevel: errorCorrection })
  const size = code.modules.size
  const hole = mark ? markHole(size) : null
  return {
    size,
    dark(row, col) {
      if (hole && row >= hole.start && row < hole.end && col >= hole.start && col < hole.end) {
        return false
      }
      return Boolean(code.modules.get(row, col))
    },
  }
}

/** Centre square cleared for the mark: ~22% of the width, same parity so it stays centred. */
function markHole(size: number) {
  let span = Math.round(size * 0.22)
  if (span % 2 !== size % 2) span += 1
  const start = (size - span) / 2
  return { start, end: start + span, span }
}

function markColour(foreground: string): string {
  return foreground.toLowerCase() === '#171719' ? '#c4622d' : foreground
}

/** SVG markup for the QR code, `size` px square (modules merged into one path per row run). */
export function qrSvg(value: string, style: QrRenderStyle, size = 512): string {
  const grid = matrix(value, style.errorCorrection, style.mark)
  const total = grid.size + QR_MARGIN * 2
  let path = ''
  for (let row = 0; row < grid.size; row += 1) {
    let col = 0
    while (col < grid.size) {
      if (!grid.dark(row, col)) {
        col += 1
        continue
      }
      const start = col
      while (col < grid.size && grid.dark(row, col)) col += 1
      path += `M${start + QR_MARGIN} ${row + QR_MARGIN}h${col - start}v1h-${col - start}z`
    }
  }
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" shape-rendering="crispEdges">`,
  ]
  if (style.background)
    parts.push(`<rect width="${total}" height="${total}" fill="${style.background}"/>`)
  parts.push(`<path d="${path}" fill="${style.foreground}"/>`)
  if (style.mark) {
    const hole = markHole(grid.size)
    const inner = hole.span * 0.72
    const scale = inner / MARK_BOX.height
    const width = MARK_BOX.width * scale
    const x = QR_MARGIN + hole.start + (hole.span - width) / 2
    const y = QR_MARGIN + hole.start + (hole.span - inner) / 2
    parts.push(
      `<g transform="translate(${x.toFixed(3)} ${y.toFixed(3)}) scale(${scale.toFixed(5)}) translate(-${MARK_BOX.x} -${MARK_BOX.y})" fill="${markColour(style.foreground)}">`,
      ...MARK_PATHS.map((d) => `<path d="${d}"/>`),
      '</g>',
    )
  }
  parts.push('</svg>')
  return parts.join('')
}

export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** Draws the QR code into a canvas at (x, y), `size` px square including the quiet zone. */
export function drawQr(
  ctx: CanvasRenderingContext2D,
  value: string,
  style: QrRenderStyle,
  x: number,
  y: number,
  size: number,
): void {
  const grid = matrix(value, style.errorCorrection, style.mark)
  const total = grid.size + QR_MARGIN * 2
  const cell = size / total
  ctx.save()
  if (style.background) {
    ctx.fillStyle = style.background
    ctx.fillRect(x, y, size, size)
  }
  ctx.fillStyle = style.foreground
  for (let row = 0; row < grid.size; row += 1) {
    for (let col = 0; col < grid.size; col += 1) {
      if (!grid.dark(row, col)) continue
      // Slight overlap avoids hairline gaps between modules when scaled.
      ctx.fillRect(
        x + (col + QR_MARGIN) * cell,
        y + (row + QR_MARGIN) * cell,
        cell + 0.5,
        cell + 0.5,
      )
    }
  }
  if (style.mark) {
    const hole = markHole(grid.size)
    const inner = hole.span * cell * 0.72
    drawMark(
      ctx,
      x + (QR_MARGIN + hole.start + hole.span / 2) * cell,
      y + (QR_MARGIN + hole.start + hole.span / 2) * cell,
      inner,
      markColour(style.foreground),
    )
  }
  ctx.restore()
}

/** Draws the Kedak mark centred on (cx, cy), `height` px tall. */
export function drawMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  height: number,
  colour: string,
): void {
  const scale = height / MARK_BOX.height
  ctx.save()
  ctx.translate(cx - (MARK_BOX.width * scale) / 2, cy - height / 2)
  ctx.scale(scale, scale)
  ctx.translate(-MARK_BOX.x, -MARK_BOX.y)
  ctx.fillStyle = colour
  for (const d of MARK_PATHS) ctx.fill(new Path2D(d))
  ctx.restore()
}

/** PNG data URL of the QR code. */
export function qrPng(value: string, style: QrRenderStyle, size: number): string {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Your browser can’t draw images here.')
  drawQr(ctx, value, style, 0, 0, size)
  return canvas.toDataURL('image/png')
}
