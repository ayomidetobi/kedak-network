/**
 * Pure helpers for the profiles module (no data access): social link URLs and icons, colour
 * contrast, list reordering and which editor tab owns a field.
 */
import type { SocialPlatform } from '../../types/network'

export interface PlatformMeta {
  value: SocialPlatform
  label: string
  icon: string
  placeholder: string
}

export const SOCIAL_PLATFORMS: PlatformMeta[] = [
  {
    value: 'linkedin',
    label: 'LinkedIn',
    icon: 'pi pi-linkedin',
    placeholder: 'linkedin.com/in/name or name',
  },
  { value: 'instagram', label: 'Instagram', icon: 'pi pi-instagram', placeholder: '@username' },
  { value: 'x', label: 'X (Twitter)', icon: 'pi pi-twitter', placeholder: '@username' },
  {
    value: 'facebook',
    label: 'Facebook',
    icon: 'pi pi-facebook',
    placeholder: 'username or page link',
  },
  { value: 'tiktok', label: 'TikTok', icon: 'pi pi-tiktok', placeholder: '@username' },
  { value: 'youtube', label: 'YouTube', icon: 'pi pi-youtube', placeholder: '@channel' },
  { value: 'whatsapp', label: 'WhatsApp', icon: 'pi pi-whatsapp', placeholder: '+351 912 345 678' },
  { value: 'github', label: 'GitHub', icon: 'pi pi-github', placeholder: 'username' },
  { value: 'telegram', label: 'Telegram', icon: 'pi pi-telegram', placeholder: '@username' },
  { value: 'snapchat', label: 'Snapchat', icon: 'pi pi-link', placeholder: 'username' },
]

export function platformMeta(platform: SocialPlatform): PlatformMeta {
  return (
    SOCIAL_PLATFORMS.find((item) => item.value === platform) ?? {
      value: platform,
      label: platform,
      icon: 'pi pi-link',
      placeholder: '',
    }
  )
}

const PROFILE_BASE: Record<SocialPlatform, string> = {
  linkedin: 'https://www.linkedin.com/in/',
  instagram: 'https://www.instagram.com/',
  x: 'https://x.com/',
  facebook: 'https://www.facebook.com/',
  tiktok: 'https://www.tiktok.com/@',
  youtube: 'https://www.youtube.com/@',
  whatsapp: 'https://wa.me/',
  github: 'https://github.com/',
  telegram: 'https://t.me/',
  snapchat: 'https://www.snapchat.com/add/',
}

/** The full URL for a social link the owner typed as a handle, a phone (WhatsApp) or a URL. */
export function socialUrl(platform: SocialPlatform, value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (/^[\w-]+(\.[\w-]+)+\//.test(trimmed)) return `https://${trimmed}`
  if (platform === 'whatsapp') return `${PROFILE_BASE.whatsapp}${trimmed.replace(/\D/g, '')}`
  return `${PROFILE_BASE[platform]}${encodeURIComponent(trimmed.replace(/^@/, ''))}`
}

/** Short label for a social link: "@kedak.card", "+351 912…" or the URL's path. */
export function socialHandle(platform: SocialPlatform, value: string): string {
  const trimmed = value.trim()
  if (!/^https?:\/\//i.test(trimmed) && !/^[\w-]+(\.[\w-]+)+\//.test(trimmed)) {
    if (platform === 'whatsapp') return trimmed
    return trimmed.startsWith('@') ? trimmed : `@${trimmed}`
  }
  try {
    const url = new URL(/^https?:/i.test(trimmed) ? trimmed : `https://${trimmed}`)
    const path = url.pathname.replace(/\/+$/, '').split('/').filter(Boolean).at(-1)
    return path ? (path.startsWith('@') ? path : `@${path}`) : url.hostname.replace(/^www\./, '')
  } catch {
    return trimmed
  }
}

/** WhatsApp link for a phone number (digits only). */
export function whatsappUrl(phone: string): string {
  return `https://wa.me/${phone.replace(/\D/g, '')}`
}

/** tel: link with spaces and brackets removed. */
export function telUrl(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`
}

/** Host name of a URL for display ("kedak.site"). */
export function displayHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** Returns a copy with the item at `index` moved by `delta` (−1 up, +1 down); same list if it can't move. */
export function moveItem<T>(list: readonly T[], index: number, delta: number): T[] {
  const target = index + delta
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return [...list]
  const next = [...list]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item as T)
  return next
}

/** #rgb → #rrggbb, lower case. Returns '' for anything that isn't a hex colour. */
export function expandHex(value: string): string {
  const trimmed = value.trim().toLowerCase()
  if (/^#[0-9a-f]{6}$/.test(trimmed)) return trimmed
  if (/^#[0-9a-f]{3}$/.test(trimmed)) return `#${[...trimmed.slice(1)].map((c) => c + c).join('')}`
  return ''
}

/** Relative luminance (WCAG) of a hex colour. */
export function luminance(hex: string): number {
  const full = expandHex(hex) || '#c4622d'
  const channels = [1, 3, 5].map((start) => parseInt(full.slice(start, start + 2), 16) / 255)
  const [r, g, b] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Text colour (ink or white) with the better contrast on a hex background. */
export function readableTextOn(hex: string): '#ffffff' | '#171719' {
  const l = luminance(hex)
  const onWhite = 1.05 / (l + 0.05)
  const onInk = (l + 0.05) / (luminance('#171719') + 0.05)
  return onWhite >= onInk ? '#ffffff' : '#171719'
}

export const ACCENT_PRESETS: { value: string; label: string }[] = [
  { value: '#c4622d', label: 'Kedak copper' },
  { value: '#171719', label: 'Ink' },
  { value: '#1f5fbf', label: 'Ocean blue' },
  { value: '#1d7a5a', label: 'Forest green' },
  { value: '#6d3fc0', label: 'Violet' },
  { value: '#b8325a', label: 'Raspberry' },
  { value: '#b08a2e', label: 'Gold' },
]

export const LINK_ICONS: { value: string; label: string }[] = [
  { value: 'pi pi-globe', label: 'Website' },
  { value: 'pi pi-link', label: 'Link' },
  { value: 'pi pi-calendar', label: 'Calendar' },
  { value: 'pi pi-credit-card', label: 'Card' },
  { value: 'pi pi-shopping-bag', label: 'Shop' },
  { value: 'pi pi-file', label: 'Document' },
  { value: 'pi pi-video', label: 'Video' },
  { value: 'pi pi-briefcase', label: 'Work' },
  { value: 'pi pi-star', label: 'Star' },
  { value: 'pi pi-heart', label: 'Heart' },
  { value: 'pi pi-map-marker', label: 'Location' },
  { value: 'pi pi-envelope', label: 'Email' },
]

export const EDITOR_TABS = [
  { value: 'details', label: 'Details', icon: 'pi pi-user' },
  { value: 'branding', label: 'Branding', icon: 'pi pi-palette' },
  { value: 'links', label: 'Links', icon: 'pi pi-link' },
  { value: 'media', label: 'Media', icon: 'pi pi-images' },
  { value: 'lead-capture', label: 'Lead capture', icon: 'pi pi-inbox' },
  { value: 'company', label: 'Company', icon: 'pi pi-building' },
  { value: 'team', label: 'Team', icon: 'pi pi-users' },
] as const

export type EditorTab = (typeof EDITOR_TABS)[number]['value']

export function isEditorTab(value: unknown): value is EditorTab {
  return EDITOR_TABS.some((tab) => tab.value === value)
}

/** The editor tab that shows a field error key from the service (e.g. `customLinks.lnk_1`). */
export function fieldTab(key: string): EditorTab {
  const root = key.split('.')[0]!
  if (root === 'branding') return 'branding'
  if (root === 'socialLinks' || root === 'customLinks' || root === 'links') return 'links'
  if (root === 'gallery' || root === 'videos' || root === 'files') return 'media'
  if (root === 'leadCapture') return 'lead-capture'
  if (root === 'companyProfile') return 'company'
  if (root === 'showTeam') return 'team'
  return 'details'
}

/** Short file type for display: "PDF", "DOCX", "PNG". */
export function fileKind(name: string, type: string): string {
  const extension = name.includes('.') ? name.split('.').pop()!.toUpperCase() : ''
  if (extension && extension.length <= 5) return extension
  return type.split('/').pop()?.toUpperCase() ?? 'FILE'
}

export function fileIcon(type: string): string {
  if (type.startsWith('image/')) return 'pi pi-image'
  if (type === 'application/pdf') return 'pi pi-file-pdf'
  if (type.includes('sheet') || type.includes('excel') || type.includes('csv'))
    return 'pi pi-file-excel'
  if (type.includes('word') || type.includes('document')) return 'pi pi-file-word'
  return 'pi pi-file'
}

/** Client-side id for new list items (links, media); the API assigns its own on save. */
export function newId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14)
  return `${prefix}_${random}`
}

/** Industry choices (people search filters use the same list). */
export const INDUSTRIES = [
  'Technology',
  'Finance',
  'Marketing & advertising',
  'Consulting',
  'Sales',
  'Real estate',
  'Healthcare',
  'Education',
  'Legal',
  'Hospitality & events',
  'Retail & e-commerce',
  'Manufacturing',
  'Media & entertainment',
  'Non-profit',
  'Government',
  'Other',
]

export const COMPANY_SIZES = [
  'Just me',
  '2–10 people',
  '11–50 people',
  '51–200 people',
  '201–1,000 people',
  '1,000+ people',
]

/** Lower-cases and strips characters a username can't contain, as the owner types. */
export function cleanSlugInput(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 40)
}
