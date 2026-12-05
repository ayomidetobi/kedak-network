/**
 * Card scanner fallback, used only when the AI reader can't help (allowance used up, reader
 * unavailable, offline). Everything here loads on demand, one library at a time, from our own
 * origin (vite.config.ts serves the files under import.meta.env.VITE_SCAN_BASE):
 * - `readCode`: zxing-wasm (about 1 MB). Only called when the browser has no BarcodeDetector.
 * - `readText`: tesseract.js with English data (about 6 MB the first time, then cached).
 */

const scanUrl = (path: string) =>
  new URL(`${import.meta.env.VITE_SCAN_BASE}${path}`, window.location.origin).href

/** The text of the first QR code (or other 2D code) in the image, or null. */
export async function readCode(canvas: HTMLCanvasElement): Promise<string | null> {
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return null
  const { prepareZXingModule, readBarcodes } = await import('zxing-wasm/reader')
  prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) =>
        path.endsWith('.wasm') ? scanUrl('zxing_reader.wasm') : prefix + path,
    },
  })
  const results = await readBarcodes(context.getImageData(0, 0, canvas.width, canvas.height), {
    formats: ['QRCode', 'MicroQRCode', 'DataMatrix', 'Aztec', 'PDF417'],
    tryHarder: true,
    maxNumberOfSymbols: 1,
  })
  return results.find((result) => result.isValid && result.text)?.text ?? null
}

/** Printed text in the image, line by line. `onProgress` gets 0–1 and a short status. */
export async function readText(
  canvas: HTMLCanvasElement,
  onProgress: (progress: number, status: string) => void = () => {},
): Promise<string> {
  const { createWorker, OEM } = await import('tesseract.js')
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    workerPath: scanUrl('tesseract/worker.min.js'),
    corePath: scanUrl('tesseract/core'),
    langPath: scanUrl('tesseract/lang'),
    logger: (message: { status: string; progress: number }) =>
      onProgress(message.progress, message.status),
  })
  try {
    const { data } = await worker.recognize(canvas)
    return data.text
  } finally {
    await worker.terminate()
  }
}
