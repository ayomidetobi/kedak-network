import type { CardSize } from './design'
import { cropMarks, EXPORT_DPI, pageSizeMm } from './geometry'

/**
 * Print files from rendered sides (see render.ts): a two-page PDF (front, back) at trim + 3 mm
 * bleed with crop marks, or two 600 dpi PNGs with bleed. jsPDF is loaded only here, when someone
 * downloads.
 */

/** Two-page PDF: each page is trim + bleed, the side image fills it, crop marks on top. */
export async function buildPdf(
  size: CardSize,
  sides: { front: HTMLCanvasElement; back: HTMLCanvasElement },
  title: string,
): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const page = pageSizeMm(size)
  const format: [number, number] = [page.width, page.height]
  const pdf = new jsPDF({ unit: 'mm', format, orientation: 'landscape', compress: true })
  pdf.setProperties({ title, creator: 'Kedak Connect', subject: 'Business card, 3 mm bleed' })
  const marks = cropMarks(size)
  ;(['front', 'back'] as const).forEach((key, index) => {
    if (index > 0) pdf.addPage(format, 'landscape')
    pdf.addImage(
      sides[key].toDataURL('image/png'),
      'PNG',
      0,
      0,
      page.width,
      page.height,
      key,
      'FAST',
    )
    pdf.setDrawColor(0, 0, 0)
    pdf.setLineWidth(0.1)
    for (const mark of marks) pdf.line(mark.x1, mark.y1, mark.x2, mark.y2)
  })
  return pdf.output('blob')
}

// --- PNG with a 600 dpi pHYs chunk ------------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

/**
 * Adds a pHYs chunk (pixels per metre) right after IHDR so print shops and image apps read the
 * file as `dpi` (a canvas PNG says nothing and is usually read as 72 dpi).
 */
export function withPngDpi(png: Uint8Array, dpi = EXPORT_DPI): Uint8Array {
  const perMetre = Math.round(dpi / 0.0254)
  const chunk = new Uint8Array(21)
  const view = new DataView(chunk.buffer)
  view.setUint32(0, 9)
  chunk.set([0x70, 0x48, 0x59, 0x73], 4) // "pHYs"
  view.setUint32(8, perMetre)
  view.setUint32(12, perMetre)
  chunk[16] = 1 // unit: metre
  view.setUint32(17, crc32(chunk.subarray(4, 17)))
  const ihdrEnd = 8 + 8 + 13 + 4 // signature + IHDR length/type + data + CRC
  const out = new Uint8Array(png.length + chunk.length)
  out.set(png.subarray(0, ihdrEnd), 0)
  out.set(chunk, ihdrEnd)
  out.set(png.subarray(ihdrEnd), ihdrEnd + chunk.length)
  return out
}

export function canvasToPng(canvas: HTMLCanvasElement, dpi = EXPORT_DPI): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        reject(new Error('Your browser couldn’t create the image.'))
        return
      }
      const bytes = new Uint8Array(await blob.arrayBuffer())
      resolve(new Blob([withPngDpi(bytes, dpi) as BlobPart], { type: 'image/png' }))
    }, 'image/png')
  })
}

/** kedak-card-ayo-front-85x55mm.png */
export function printFileName(slug: string, size: CardSize, suffix: string, extension: string) {
  const safe = slug.replace(/[^a-z0-9-]+/gi, '-').toLowerCase() || 'profile'
  const dims = size === 'eu' ? '85x55mm' : '3.5x2in'
  return `kedak-card-${safe}${suffix ? `-${suffix}` : ''}-${dims}.${extension}`
}
