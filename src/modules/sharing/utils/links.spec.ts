import { describe, expect, it } from 'vitest'
import { buildProfileUrl, downloadName, linkVariants, withSource } from './links'

const base = 'https://connect.kedak.site/@ayo'

describe('withSource', () => {
  it('adds the src parameter for QR scans', () => {
    expect(withSource(base, 'qr')).toBe('https://connect.kedak.site/@ayo?src=qr')
  })
  it('replaces an existing src and keeps other parameters', () => {
    expect(withSource(`${base}?src=link&ref=x`, 'nfc')).toBe(
      'https://connect.kedak.site/@ayo?ref=x&src=nfc',
    )
  })
  it('removes src for the plain link', () => {
    expect(withSource(`${base}?src=qr`, null)).toBe(base)
  })
})

describe('buildProfileUrl', () => {
  it('joins origin and username', () => {
    expect(buildProfileUrl('https://connect.kedak.site/', 'ayo')).toBe(base)
  })
})

describe('linkVariants', () => {
  it('gives plain, NFC and email-signature links', () => {
    expect(linkVariants(base).map((variant) => variant.url)).toEqual([
      base,
      `${base}?src=nfc`,
      `${base}?src=email-signature`,
    ])
  })
})

describe('downloadName', () => {
  it('uses the username in file names', () => {
    expect(downloadName('kedak-qr', 'ayo-kedak', 'png')).toBe('kedak-qr-ayo-kedak.png')
    expect(downloadName('kedak-qr', '../x', 'svg')).toBe('kedak-qr-x.svg')
  })
})
