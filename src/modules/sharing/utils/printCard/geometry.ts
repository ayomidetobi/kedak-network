import type { CardSize } from './design'

/**
 * Print geometry. Everything is in millimetres until the last step.
 *
 * - Trim: EU 85 × 55 mm, US 3.5 × 2 in (88.9 × 50.8 mm).
 * - Bleed: 3 mm on every edge (artwork runs to the page edge; the printer cuts at the trim).
 * - Safe area: 3 mm inside the trim (keep text and the QR code inside it).
 * - PDF page = trim + bleed on each side, so EU is 91 × 61 mm = 257.95 × 172.91 pt.
 */
export const BLEED_MM = 3
export const SAFE_MM = 3
export const MM_PER_INCH = 25.4
export const PT_PER_MM = 72 / MM_PER_INCH
export const EXPORT_DPI = 600
/** CSS pixels per millimetre at 100% zoom (96 px per inch). */
export const CSS_PX_PER_MM = 96 / MM_PER_INCH

export const CARD_SIZES: Record<CardSize, { width: number; height: number; label: string }> = {
  eu: { width: 85, height: 55, label: 'EU · 85 × 55 mm' },
  us: { width: 88.9, height: 50.8, label: 'US · 3.5 × 2 in' },
}

export function trimSize(size: CardSize): { width: number; height: number } {
  const { width, height } = CARD_SIZES[size]
  return { width, height }
}

/** Page (trim + bleed on every edge) in millimetres. */
export function pageSizeMm(size: CardSize, bleed = BLEED_MM): { width: number; height: number } {
  const trim = trimSize(size)
  return { width: trim.width + bleed * 2, height: trim.height + bleed * 2 }
}

export function pageSizePt(size: CardSize, bleed = BLEED_MM): { width: number; height: number } {
  const page = pageSizeMm(size, bleed)
  return { width: page.width * PT_PER_MM, height: page.height * PT_PER_MM }
}

/** Raster size at `dpi` (rounded to whole pixels). EU + bleed at 600 dpi: 2150 × 1441. */
export function pixelSize(
  size: CardSize,
  dpi = EXPORT_DPI,
  bleed = BLEED_MM,
): { width: number; height: number; pxPerMm: number } {
  const page = pageSizeMm(size, bleed)
  const pxPerMm = dpi / MM_PER_INCH
  return {
    width: Math.round(page.width * pxPerMm),
    height: Math.round(page.height * pxPerMm),
    pxPerMm,
  }
}

export interface Segment {
  x1: number
  y1: number
  x2: number
  y2: number
}

/**
 * Crop marks for a page of trim + `bleed`: two short lines at each corner on the extension of the
 * trim lines, inside the bleed margin and stopping `gap` mm before the trim corner, so they are
 * cut away with the bleed and never touch the card itself. In millimetres from the page's
 * top-left corner.
 */
export function cropMarks(size: CardSize, bleed = BLEED_MM, gap = 1): Segment[] {
  const trim = trimSize(size)
  const left = bleed
  const top = bleed
  const right = bleed + trim.width
  const bottom = bleed + trim.height
  const pageW = trim.width + bleed * 2
  const pageH = trim.height + bleed * 2
  const reach = bleed - gap
  return [
    // top-left
    { x1: 0, y1: top, x2: reach, y2: top },
    { x1: left, y1: 0, x2: left, y2: reach },
    // top-right
    { x1: pageW - reach, y1: top, x2: pageW, y2: top },
    { x1: right, y1: 0, x2: right, y2: reach },
    // bottom-left
    { x1: 0, y1: bottom, x2: reach, y2: bottom },
    { x1: left, y1: pageH - reach, x2: left, y2: pageH },
    // bottom-right
    { x1: pageW - reach, y1: bottom, x2: pageW, y2: bottom },
    { x1: right, y1: pageH - reach, x2: right, y2: pageH },
  ]
}
