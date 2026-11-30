/**
 * "Connect with me" tiles on the public profile: which contact methods and social links become
 * tiles, in which order, and each tile's brand colours. Brand colours are data (each network's
 * own colour), so they live here rather than as design tokens. `accent` means the profile's
 * accent colour (a tint of it for the tile, the colour itself for the icon).
 */
import type { Profile, SocialPlatform } from '../../../../types/network'
import { platformMeta, socialUrl, telUrl, whatsappUrl } from '../../utils'

export type TileKind = 'phone' | 'email' | 'website' | SocialPlatform

export interface TileStyle {
  label: string
  icon: string
  /** Pastel tile background in light mode, or 'accent' for an accent tint. */
  background: string
  /** Icon colour in light mode, or 'accent'. */
  colour: string
  /** Icon colour in dark mode when the light one is too dark to read. */
  darkColour?: string
}

export const TILE_STYLES: Record<TileKind, TileStyle> = {
  phone: { label: 'Phone', icon: 'pi pi-phone', background: '#eaf7e6', colour: '#2f9e44' },
  email: { label: 'Email', icon: 'pi pi-envelope', background: 'accent', colour: 'accent' },
  website: { label: 'Website', icon: 'pi pi-globe', background: 'accent', colour: 'accent' },
  whatsapp: { label: 'WhatsApp', icon: 'pi pi-whatsapp', background: '#e9f8ee', colour: '#25d366' },
  linkedin: { label: 'LinkedIn', icon: 'pi pi-linkedin', background: '#e8f1fb', colour: '#0a66c2' },
  instagram: {
    label: 'Instagram',
    icon: 'pi pi-instagram',
    background: '#fdecf3',
    colour: '#e1306c',
  },
  x: {
    label: 'X',
    icon: 'pi pi-twitter',
    background: '#e8f5f1',
    colour: '#0f1419',
    darkColour: '#e7e9ea',
  },
  tiktok: {
    label: 'TikTok',
    icon: 'pi pi-tiktok',
    background: '#e3f7f4',
    colour: '#111111',
    darkColour: '#f1f1f1',
  },
  facebook: { label: 'Facebook', icon: 'pi pi-facebook', background: '#e9effc', colour: '#1877f2' },
  youtube: { label: 'YouTube', icon: 'pi pi-youtube', background: '#fdecec', colour: '#ff0000' },
  github: {
    label: 'GitHub',
    icon: 'pi pi-github',
    background: '#eef0f2',
    colour: '#24292f',
    darkColour: '#e6edf3',
  },
  telegram: { label: 'Telegram', icon: 'pi pi-telegram', background: '#e6f4fb', colour: '#229ed9' },
  snapchat: {
    label: 'Snapchat',
    icon: 'pi pi-comment',
    background: '#fffbe0',
    colour: '#b59f00',
    darkColour: '#f5dc2e',
  },
}

const ACCENT_TINT = 'color-mix(in srgb, var(--profile-accent) 12%, #ffffff)'
const ACCENT_ICON = 'var(--profile-accent)'

/** CSS custom properties for one tile (read by `.pp-tile-icon`). */
export function tileStyle(kind: TileKind): Record<string, string> {
  const style = TILE_STYLES[kind] ?? {
    label: kind,
    icon: 'pi pi-link',
    background: 'accent',
    colour: 'accent',
  }
  const colour = style.colour === 'accent' ? ACCENT_ICON : style.colour
  return {
    '--tile-bg': style.background === 'accent' ? ACCENT_TINT : style.background,
    '--tile-fg': colour,
    '--tile-fg-dark':
      style.colour === 'accent' ? 'var(--profile-accent-bright)' : (style.darkColour ?? colour),
  }
}

export interface ConnectTile {
  /** Event id recorded on click: 'phone' | 'email' | 'website' or the social link's id. */
  id: string
  kind: TileKind
  label: string
  icon: string
  href: string
  external: boolean
  /** Accessible name: "Call +351…", "LinkedIn: @name". */
  title: string
}

/** Contact methods first (phone, email, website, WhatsApp), then social links in profile order. */
export function connectTiles(profile: Profile | null): ConnectTile[] {
  if (!profile) return []
  const tiles: ConnectTile[] = []
  const add = (tile: Omit<ConnectTile, 'label' | 'icon'>) => {
    const style = TILE_STYLES[tile.kind]
    tiles.push({
      ...tile,
      label: style?.label ?? platformMeta(tile.kind as SocialPlatform).label,
      icon: style?.icon ?? 'pi pi-link',
    })
  }
  if (profile.phone)
    add({
      id: 'phone',
      kind: 'phone',
      href: telUrl(profile.phone),
      external: false,
      title: `Call ${profile.phone}`,
    })
  if (profile.email)
    add({
      id: 'email',
      kind: 'email',
      href: `mailto:${profile.email}`,
      external: false,
      title: `Email ${profile.email}`,
    })
  if (profile.website)
    add({
      id: 'website',
      kind: 'website',
      href: profile.website,
      external: true,
      title: 'Open website',
    })
  const whatsapp = profile.socialLinks.find((link) => link.platform === 'whatsapp')
  if (whatsapp?.value.trim()) {
    const value = whatsapp.value.trim()
    add({
      id: whatsapp.id,
      kind: 'whatsapp',
      href: /^https?:/i.test(value) ? value : whatsappUrl(value),
      external: true,
      title: 'Message on WhatsApp',
    })
  }
  for (const link of profile.socialLinks) {
    if (link.platform === 'whatsapp') continue
    const href = socialUrl(link.platform, link.value)
    if (!href) continue
    add({
      id: link.id,
      kind: link.platform,
      href,
      external: true,
      title: `${platformMeta(link.platform).label} profile`,
    })
  }
  return tiles
}

/** The Kedak shop on this site ("Get Card" and the footer badge). */
export const SHOP_ROUTE = { name: 'shop' } as const
