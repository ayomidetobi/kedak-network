import type { SignatureFields, SignatureFont, SignatureTemplate } from '../../../services/sharing'
import type { Profile, SocialPlatform } from '../../../types/network'

/**
 * Email signature generator (pure). Produces email-safe HTML: nested tables, inline styles
 * only, no classes, no scripts, absolute https links, width-limited images with alt text and
 * social links as text (no icon fonts). Every user value is escaped.
 */

export interface SignatureDesign {
  template: SignatureTemplate
  accent: string
  font: SignatureFont
}

export interface SignatureInput extends SignatureFields {
  /** Profile URL with ?src=email-signature. */
  profileLink: string
}

export const SIGNATURE_TEMPLATES: { key: SignatureTemplate; label: string; description: string }[] =
  [
    { key: 'classic', label: 'Classic', description: 'Photo on the left, details beside it' },
    { key: 'compact', label: 'Compact', description: 'One column, no photo' },
    { key: 'centered', label: 'Centered', description: 'Everything centred under the photo' },
    { key: 'banner', label: 'Banner', description: 'Accent bar with logo and details' },
  ]

export const SIGNATURE_FONTS: { key: SignatureFont; label: string; stack: string }[] = [
  { key: 'arial', label: 'Arial', stack: 'Arial, Helvetica, sans-serif' },
  { key: 'helvetica', label: 'Helvetica', stack: 'Helvetica, Arial, sans-serif' },
  { key: 'georgia', label: 'Georgia', stack: "Georgia, 'Times New Roman', serif" },
]

const DEFAULT_ACCENT = '#c4622d'
const TEXT = '#171719'
const MUTED = '#67676e'

export const SOCIAL_LABELS: Record<SocialPlatform, string> = {
  linkedin: 'LinkedIn',
  instagram: 'Instagram',
  x: 'X',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  whatsapp: 'WhatsApp',
  github: 'GitHub',
  telegram: 'Telegram',
  snapchat: 'Snapchat',
}

const SOCIAL_BASES: Record<SocialPlatform, string> = {
  linkedin: 'https://www.linkedin.com/in/',
  instagram: 'https://instagram.com/',
  x: 'https://x.com/',
  facebook: 'https://facebook.com/',
  tiktok: 'https://www.tiktok.com/@',
  youtube: 'https://www.youtube.com/@',
  whatsapp: 'https://wa.me/',
  github: 'https://github.com/',
  telegram: 'https://t.me/',
  snapchat: 'https://www.snapchat.com/add/',
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * An absolute https URL for a link, or '' when it can't be made safe. Bare domains get https://,
 * http:// is upgraded, other schemes (javascript:, data:, relative paths) are dropped.
 */
export function absoluteUrl(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed.replace(/^http:\/\//i, 'https://')
    : /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)
      ? `https://${trimmed}`
      : ''
  if (!candidate) return ''
  try {
    const url = new URL(candidate)
    return url.protocol === 'https:' ? url.toString() : ''
  } catch {
    return ''
  }
}

/** Image source: absolute https, or a data:image URL (mock uploads; warned in the UI). */
export function imageUrl(value: string | null): string {
  if (!value) return ''
  if (/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(value)) return value
  return /^https:\/\//i.test(value) ? absoluteUrl(value) : ''
}

export function isDataImage(value: string | null): boolean {
  return Boolean(value && value.startsWith('data:'))
}

/** Profile social value (handle or URL) → absolute link. */
export function socialUrl(platform: SocialPlatform, value: string): string {
  const trimmed = value.trim()
  if (/^https?:\/\//i.test(trimmed) || /^[a-z0-9-]+\.[a-z]{2,}\//i.test(trimmed)) {
    return absoluteUrl(trimmed)
  }
  const handle = platform === 'whatsapp' ? trimmed.replace(/[^\d]/g, '') : trimmed.replace(/^@/, '')
  return handle ? absoluteUrl(SOCIAL_BASES[platform] + encodeURIComponent(handle)) : ''
}

function telHref(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, '')
  return digits ? `tel:${digits}` : ''
}

function mailHref(email: string): string {
  const trimmed = email.trim()
  return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(trimmed) ? `mailto:${trimmed}` : ''
}

function displayWebsite(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/\/$/, '')
}

function accentOf(design: SignatureDesign): string {
  return /^#[0-9a-f]{6}$/i.test(design.accent) ? design.accent : DEFAULT_ACCENT
}

function fontOf(design: SignatureDesign): string {
  return (SIGNATURE_FONTS.find((font) => font.key === design.font) ?? SIGNATURE_FONTS[0]!).stack
}

interface Parts {
  name: string
  role: string
  photo: (size: number) => string
  logo: (maxWidth: number) => string
  contacts: (align: 'left' | 'center', separator?: boolean) => string
  socials: (align: 'left' | 'center') => string
  button: string
}

function buildParts(input: SignatureInput, design: SignatureDesign): Parts {
  const accent = accentOf(design)
  const linkStyle = `color:${accent};text-decoration:none;`
  const name = escapeHtml(input.fullName.trim())
  const role = escapeHtml([input.jobTitle.trim(), input.company.trim()].filter(Boolean).join(' · '))
  const photoSrc = imageUrl(input.photoUrl)
  const logoSrc = imageUrl(input.logoUrl)
  const website = absoluteUrl(input.website)
  const tel = telHref(input.phone)
  const mail = mailHref(input.email)

  const contactItems: string[] = []
  if (tel) {
    contactItems.push(
      `<a href="${escapeHtml(tel)}" style="${linkStyle}">${escapeHtml(input.phone.trim())}</a>`,
    )
  }
  if (mail) {
    contactItems.push(
      `<a href="${escapeHtml(mail)}" style="${linkStyle}">${escapeHtml(input.email.trim())}</a>`,
    )
  }
  if (website) {
    contactItems.push(
      `<a href="${escapeHtml(website)}" style="${linkStyle}">${escapeHtml(displayWebsite(website))}</a>`,
    )
  }

  const socialItems = input.socials
    .filter((social) => social.enabled)
    .map((social) => ({
      label: SOCIAL_LABELS[social.platform],
      url: socialUrl(social.platform, social.value),
    }))
    .filter((social) => social.url)
    .map(
      (social) =>
        `<a href="${escapeHtml(social.url)}" style="color:${MUTED};text-decoration:underline;">${escapeHtml(social.label)}</a>`,
    )

  const profileLink = absoluteUrl(input.profileLink)
  const buttonText = escapeHtml(input.buttonText.trim() || 'View my Kedak card')

  return {
    name,
    role,
    photo: (size) =>
      photoSrc
        ? `<img src="${escapeHtml(photoSrc)}" width="${size}" height="${size}" alt="${name}" style="display:block;width:${size}px;height:${size}px;max-width:${size}px;border-radius:${Math.round(size / 2)}px;border:0;" />`
        : '',
    logo: (maxWidth) =>
      logoSrc
        ? `<img src="${escapeHtml(logoSrc)}" width="${maxWidth}" alt="${escapeHtml(input.company.trim() || 'Company logo')}" style="display:block;width:${maxWidth}px;max-width:${maxWidth}px;height:auto;border:0;" />`
        : '',
    contacts: (align, separator = true) =>
      contactItems.length
        ? `<p style="margin:6px 0 0;font-size:13px;line-height:20px;color:${TEXT};text-align:${align};">${contactItems.join(separator ? `<span style="color:${MUTED};">&nbsp;&nbsp;|&nbsp;&nbsp;</span>` : '<br />')}</p>`
        : '',
    socials: (align) =>
      socialItems.length
        ? `<p style="margin:6px 0 0;font-size:12px;line-height:18px;color:${MUTED};text-align:${align};">${socialItems.join('&nbsp;&nbsp;·&nbsp;&nbsp;')}</p>`
        : '',
    button:
      input.showProfileLink && profileLink
        ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px;border-collapse:separate;"><tr><td style="border-radius:4px;background:${accent};"><a href="${escapeHtml(profileLink)}" style="display:inline-block;padding:7px 14px;font-size:13px;line-height:18px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:4px;">${buttonText}</a></td></tr></table>`
        : '',
  }
}

function nameLine(parts: Parts, align: 'left' | 'center', size = 17): string {
  return `<p style="margin:0;font-size:${size}px;line-height:${size + 5}px;font-weight:bold;color:${TEXT};text-align:${align};">${parts.name}</p>`
}

function roleLine(parts: Parts, align: 'left' | 'center', accent: string): string {
  return parts.role
    ? `<p style="margin:2px 0 0;font-size:13px;line-height:18px;color:${accent};text-align:${align};">${parts.role}</p>`
    : ''
}

function wrap(design: SignatureDesign, body: string, width = 520): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;max-width:${width}px;font-family:${fontOf(design)};color:${TEXT};">${body}</table>`
}

/** The signature HTML (a table fragment you can paste into an email client). */
export function buildSignatureHtml(input: SignatureInput, design: SignatureDesign): string {
  const accent = accentOf(design)
  const parts = buildParts(input, design)
  const photo = parts.photo(design.template === 'centered' ? 72 : 80)

  if (design.template === 'compact') {
    return wrap(
      design,
      `<tr><td style="padding:0;">${nameLine(parts, 'left', 15)}${roleLine(parts, 'left', accent)}${parts.contacts('left')}${parts.socials('left')}${parts.button}${parts.logo(100) ? `<div style="margin-top:10px;">${parts.logo(100)}</div>` : ''}</td></tr>`,
      460,
    )
  }

  if (design.template === 'centered') {
    return wrap(
      design,
      `<tr><td align="center" style="padding:0;text-align:center;">${photo ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 8px;"><tr><td>${photo}</td></tr></table>` : ''}${nameLine(parts, 'center')}${roleLine(parts, 'center', accent)}${parts.contacts('center')}${parts.socials('center')}${parts.button ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto;"><tr><td>${parts.button}</td></tr></table>` : ''}${parts.logo(110) ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:10px auto 0;"><tr><td>${parts.logo(110)}</td></tr></table>` : ''}</td></tr>`,
      440,
    )
  }

  if (design.template === 'banner') {
    const logo = parts.logo(120)
    return wrap(
      design,
      `<tr><td style="padding:0 0 0 14px;border-left:4px solid ${accent};"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;"><tr>${photo ? `<td valign="top" style="padding:0 14px 0 0;">${parts.photo(64)}</td>` : ''}<td valign="top" style="padding:0;">${nameLine(parts, 'left')}${roleLine(parts, 'left', accent)}${parts.contacts('left')}${parts.socials('left')}</td></tr></table></td></tr><tr><td style="padding:10px 14px;background:${accent};"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;"><tr>${logo ? `<td valign="middle" style="padding:0 12px 0 0;">${logo}</td>` : ''}<td valign="middle" style="padding:0;font-size:12px;line-height:18px;color:#ffffff;">${escapeHtml(input.company.trim() || input.fullName.trim())}</td>${input.showProfileLink && absoluteUrl(input.profileLink) ? `<td valign="middle" align="right" style="padding:0;text-align:right;"><a href="${escapeHtml(absoluteUrl(input.profileLink))}" style="font-size:12px;line-height:18px;font-weight:bold;color:#ffffff;text-decoration:underline;">${escapeHtml(input.buttonText.trim() || 'View my Kedak card')}</a></td>` : ''}</tr></table></td></tr>`,
    )
  }

  // classic: photo left, accent divider, details right
  return wrap(
    design,
    `<tr>${photo ? `<td valign="top" style="padding:0 14px 0 0;">${photo}</td><td style="width:2px;padding:0;background:${accent};font-size:0;line-height:0;">&nbsp;</td>` : ''}<td valign="top" style="padding:0 0 0 ${photo ? 14 : 0}px;">${nameLine(parts, 'left')}${roleLine(parts, 'left', accent)}${parts.contacts('left', false)}${parts.socials('left')}${parts.button}${parts.logo(110) ? `<div style="margin-top:10px;">${parts.logo(110)}</div>` : ''}</td></tr>`,
  )
}

/** Plain-text version (clipboard fallback and multipart emails). */
export function signaturePlainText(input: SignatureInput): string {
  const lines = [
    input.fullName.trim(),
    [input.jobTitle.trim(), input.company.trim()].filter(Boolean).join(' · '),
    input.phone.trim(),
    input.email.trim(),
    absoluteUrl(input.website) ? displayWebsite(absoluteUrl(input.website)) : '',
    input.showProfileLink && absoluteUrl(input.profileLink)
      ? `${input.buttonText.trim() || 'View my Kedak card'}: ${absoluteUrl(input.profileLink)}`
      : '',
  ]
  return lines.filter(Boolean).join('\n')
}

/** A full HTML document around the signature (download, iframe preview). */
export function signatureDocument(html: string, title = 'Email signature'): string {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><base target="_blank"></head><body style="margin:0;padding:20px;background:#ffffff;">${html}</body></html>`
}

/** Starting fields from a profile (all editable afterwards). */
export function signatureFieldsFromProfile(profile: Profile): SignatureFields {
  return {
    fullName: profile.fullName,
    jobTitle: profile.jobTitle,
    company: profile.company || profile.companyProfile.name,
    photoUrl: profile.photoUrl,
    logoUrl: profile.branding.logoUrl ?? profile.companyProfile.logoUrl,
    phone: profile.phone,
    email: profile.email,
    website: profile.website || profile.companyProfile.website,
    socials: profile.socialLinks.map((link) => ({
      id: link.id,
      platform: link.platform,
      value: link.value,
      enabled: link.platform !== 'whatsapp',
    })),
    showProfileLink: true,
    buttonText: 'View my Kedak card',
  }
}
