import type { ShareSource } from '../../../services/sharing'

/**
 * Adds (or replaces) the `src` parameter that tells analytics which channel a visit came from.
 * `null` returns the plain URL without any `src`.
 */
export function withSource(url: string, source: ShareSource | null): string {
  const parsed = new URL(url)
  parsed.searchParams.delete('src')
  if (source) parsed.searchParams.set('src', source)
  return parsed.toString()
}

/** The profile URL on a given origin: https://connect.kedak.site/@ayo */
export function buildProfileUrl(origin: string, slug: string): string {
  return `${origin.replace(/\/+$/, '')}/@${slug}`
}

export interface LinkVariant {
  key: 'link' | 'nfc' | 'email-signature'
  label: string
  description: string
  icon: string
  url: string
}

/** Link variants shown on the Share page (plain link, NFC, email signature). */
export function linkVariants(profileUrl: string): LinkVariant[] {
  return [
    {
      key: 'link',
      label: 'Profile link',
      description: 'For bios, messages and anywhere you paste a link.',
      icon: 'pi pi-link',
      url: withSource(profileUrl, null),
    },
    {
      key: 'nfc',
      label: 'NFC tag or sticker',
      description: 'Write this to third-party NFC tags so taps count as NFC.',
      icon: 'pi pi-wifi',
      url: withSource(profileUrl, 'nfc'),
    },
    {
      key: 'email-signature',
      label: 'Email signature',
      description: 'Visits from your signature are counted separately.',
      icon: 'pi pi-envelope',
      url: withSource(profileUrl, 'email-signature'),
    },
  ]
}

/** File-name-safe username for downloads (kedak-qr-ayo-kedak.png). */
export function downloadName(prefix: string, slug: string, extension: string): string {
  const safe = slug.replace(/[^a-z0-9-]/gi, '').toLowerCase() || 'profile'
  return `${prefix}-${safe}.${extension}`
}
