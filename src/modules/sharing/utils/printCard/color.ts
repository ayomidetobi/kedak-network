import type { CardQr } from './design'

/** WCAG relative luminance of a #rrggbb colour. */
export function luminance(hex: string): number {
  const channel = (start: number) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

/** WCAG contrast ratio between two #rrggbb colours (1 to 21). */
export function contrastRatio(first: string, second: string): number {
  const a = luminance(first)
  const b = luminance(second)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

/** Below this the API refuses QR colours (the code may not scan). */
export const QR_MIN_CONTRAST = 3
/** Below this the designer warns (readable text and reliable scanning). */
export const RECOMMENDED_CONTRAST = 4.5

export type ContrastLevel = 'ok' | 'warn' | 'refuse'

/**
 * QR colours: 'refuse' when the code is lighter than its background (many scanners fail on
 * inverted codes) or the contrast is under 3:1; 'warn' under 4.5:1.
 */
export function qrContrast(qr: Pick<CardQr, 'dark' | 'light'>): {
  level: ContrastLevel
  ratio: number
  message: string
} {
  const ratio = contrastRatio(qr.dark, qr.light)
  if (luminance(qr.dark) > luminance(qr.light)) {
    return {
      level: 'refuse',
      ratio,
      message: 'Use a darker colour for the code than for its background.',
    }
  }
  if (ratio < QR_MIN_CONTRAST) {
    return {
      level: 'refuse',
      ratio,
      message: 'These colours are too close for phones to scan. Pick more contrast.',
    }
  }
  if (ratio < RECOMMENDED_CONTRAST) {
    return {
      level: 'warn',
      ratio,
      message: `Contrast ${ratio.toFixed(1)}:1. Some phones may struggle; 4.5:1 or more is safer.`,
    }
  }
  return { level: 'ok', ratio, message: '' }
}

/** Text on the background: a warning under 4.5:1 (checked against both gradient colours). */
export function textContrastWarning(text: string, backgrounds: string[]): string {
  const worst = Math.min(...backgrounds.map((background) => contrastRatio(text, background)))
  return worst < RECOMMENDED_CONTRAST
    ? `Text contrast is ${worst.toFixed(1)}:1. Aim for 4.5:1 or more so it reads well in print.`
    : ''
}

/** "#c4622d" + alpha 0.3 -> "rgba(196,98,45,0.3)" */
export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`
}

/** Mix two #rrggbb colours: `amount` of `a` (0..1) into `b`. */
export function mix(a: string, b: string, amount: number): string {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const channel = (shift: number) =>
    Math.round(((pa >> shift) & 255) * amount + ((pb >> shift) & 255) * (1 - amount))
  return `#${[16, 8, 0].map((shift) => channel(shift).toString(16).padStart(2, '0')).join('')}`
}
