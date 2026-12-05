import { describe, expect, it } from 'vitest'
import { qrForeground, DEFAULT_QR_STYLE } from '../../../services/sharing'
import { paletteFor } from './backgrounds'
import { brandColourFor, isLight, KEDAK_COPPER, mix, readableOn, rgba, shade, tint } from './brand'
import { brandCardColors } from './printCard/templates'
import { tentPalette } from './tent'

const BLUE = '#1f5fbf'
const LEMON = '#f5e663'

describe('brand colour maths', () => {
  it('mixes towards black and white', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080')
    expect(shade(BLUE, 0)).toBe(BLUE)
    expect(shade(BLUE, 1)).toBe('#000000')
    expect(tint(BLUE, 1)).toBe('#ffffff')
    expect(rgba('#c4622d', 0.5)).toBe('rgba(196,98,45,0.5)')
  })

  it('uses the accent only when branding is allowed', () => {
    expect(brandColourFor('#1F5FBF', true)).toBe(BLUE)
    expect(brandColourFor(BLUE, false)).toBe(KEDAK_COPPER)
    expect(brandColourFor('nope', true)).toBe(KEDAK_COPPER)
    expect(brandColourFor(null, true)).toBe(KEDAK_COPPER)
  })

  it('knows light colours and readable text', () => {
    expect(isLight(LEMON)).toBe(true)
    expect(isLight(BLUE)).toBe(false)
    expect(readableOn(BLUE)).toBe('#ffffff')
    expect(readableOn(LEMON)).toBe('#171719')
  })
})

describe('share outputs in the brand colour', () => {
  it('draws "brand" QR codes in the brand colour, else ink', () => {
    const style = { ...DEFAULT_QR_STYLE, foreground: 'brand' as const }
    expect(qrForeground(style, BLUE)).toBe(BLUE)
    expect(qrForeground(style, null)).toBe('#171719')
  })

  it('keeps the original table card for copper and brands it otherwise', () => {
    expect(tentPalette().top).toBe('#1d1d20')
    expect(tentPalette().link).toBe('#b4532a')
    const blue = tentPalette(BLUE)
    expect(blue.bar).toBe(BLUE)
    expect(blue.top).toBe(shade(BLUE, 0.72))
    expect(tentPalette(LEMON).link).toBe(shade(LEMON, 0.55))
    expect(tentPalette('#171719').mark).not.toBe('#171719')
  })

  it('builds the Brand background and leaves copper templates alone', () => {
    const brand = paletteFor('brand', BLUE)
    expect(brand.text).toBe('#ffffff')
    expect(paletteFor('brand', LEMON).text).toBe('#171719')
    expect(paletteFor('ink')).toEqual(paletteFor('ink', KEDAK_COPPER))
    expect(paletteFor('light', BLUE).accent).toBe(BLUE)
    expect(paletteFor('copper', BLUE)).toEqual(paletteFor('copper'))
  })

  it('makes a readable Brand colour card preset', () => {
    const colors = brandCardColors(BLUE)
    expect(colors.background).toBe(BLUE)
    expect(colors.text).toBe('#ffffff')
    expect(brandCardColors(LEMON).text).toBe('#171719')
  })
})
