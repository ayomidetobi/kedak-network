import { expandHex, luminance, readableTextOn } from '../../profiles/utils'

/**
 * Colour maths for the brand colour in share outputs (canvas, SVG, inline styles), where the
 * CSS `color-mix` of the profile card isn't available. Mirrors apps/connect_sharing/branding.py.
 */
export const KEDAK_COPPER = '#c4622d'
export const KEDAK_INK = '#171719'
/** Above this a colour is too light to scan as dark QR modules on white. */
export const LIGHT_LUMINANCE = 0.5

function rgb(hex: string): [number, number, number] {
  const full = expandHex(hex) || KEDAK_COPPER
  return [1, 3, 5].map((start) => parseInt(full.slice(start, start + 2), 16)) as [
    number,
    number,
    number,
  ]
}

/** `hex` moved `amount` (0..1) towards `other`. */
export function mix(hex: string, other: string, amount: number): string {
  const a = rgb(hex)
  const b = rgb(other)
  return `#${a
    .map((value, index) =>
      Math.round(value + ((b[index] as number) - value) * amount)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

export const shade = (hex: string, amount: number) => mix(hex, '#000000', amount)
export const tint = (hex: string, amount: number) => mix(hex, '#ffffff', amount)

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = rgb(hex)
  return `rgba(${r},${g},${b},${alpha})`
}

export const isLight = (hex: string) => luminance(hex) > LIGHT_LUMINANCE

/** White or ink, whichever reads on `hex`. */
export const readableOn = (hex: string) => readableTextOn(hex)

/** Brand colour for the plan: the accent when branding is allowed, else Kedak copper. */
export function brandColourFor(accent: string | null | undefined, branded: boolean): string {
  return (branded && expandHex(accent ?? '')) || KEDAK_COPPER
}
