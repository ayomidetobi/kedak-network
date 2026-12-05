/**
 * Card scanner: the browser's own QR reader (BarcodeDetector: Chrome on Android, Safari 17+ on
 * some devices). Free and instant, nothing to download. Never imports zxing; when the browser has
 * no detector this returns `unsupported` and the fallback (scanFallback.ts) decides what to load.
 */

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<{ rawValue: string }[]>
}
type BarcodeDetectorClass = {
  new (options: { formats: string[] }): BarcodeDetectorLike
  getSupportedFormats(): Promise<string[]>
}

export type NativeCode = { supported: false } | { supported: true; text: string | null }

export async function readNativeCode(canvas: HTMLCanvasElement): Promise<NativeCode> {
  const Native = (window as unknown as { BarcodeDetector?: BarcodeDetectorClass }).BarcodeDetector
  if (!Native) return { supported: false }
  try {
    const available = await Native.getSupportedFormats()
    if (!available.includes('qr_code')) return { supported: false }
    const formats = ['qr_code', 'data_matrix', 'aztec', 'pdf417'].filter((format) =>
      available.includes(format),
    )
    const [first] = await new Native({ formats }).detect(canvas)
    return { supported: true, text: first?.rawValue || null }
  } catch {
    return { supported: false }
  }
}
