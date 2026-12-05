/**
 * Card scanner: photo preparation (no libraries). Decodes the photo upright, scales it to at most
 * `MAX_SIDE` px and gives a canvas (for the QR and on-device readers) and a JPEG (for the AI
 * reader). A phone photo of 3–5 MB becomes a JPEG of a few hundred KB.
 */

const MAX_SIDE = 1600

export async function prepareImage(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('This browser can’t read images.')
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas
}

export function toJpeg(canvas: HTMLCanvasElement, quality = 0.85): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('This browser can’t read images.'))),
      'image/jpeg',
      quality,
    )
  })
}
