/**
 * Card scanner parsing (contacts/scan). Pure functions: text from a QR code or from OCR goes in,
 * a contact draft comes out. Everything runs on the device; the user checks the draft before
 * anything is saved, so the OCR heuristics only need to be a good first guess.
 */
import type { ContactInput } from '../../../types/network'

export type ScanDraft = Pick<
  ContactInput,
  'fullName' | 'email' | 'phone' | 'company' | 'jobTitle' | 'website' | 'location'
>

export type QrResult =
  | { kind: 'contact'; draft: ScanDraft }
  /** A Kedak profile or card link: open it, so the contact keeps the live profile. */
  | { kind: 'kedak'; path: string }
  /** Something that holds no contact details (Wi-Fi login, a calendar event...). */
  | { kind: 'other' }

const LIMITS: Record<keyof ScanDraft, number> = {
  fullName: 120,
  email: 254,
  phone: 40,
  company: 120,
  jobTitle: 120,
  website: 300,
  location: 120,
}

/** Trims every field to the API's lengths and drops the empty ones. */
export function cleanDraft(draft: ScanDraft): ScanDraft {
  const out: ScanDraft = {}
  for (const key of Object.keys(LIMITS) as (keyof ScanDraft)[]) {
    const value = draft[key]?.replace(/\s+/g, ' ').trim()
    if (value) out[key] = value.slice(0, LIMITS[key])
  }
  return out
}

export function isEmptyDraft(draft: ScanDraft): boolean {
  return Object.values(draft).every((value) => !value)
}

// ── QR codes ─────────────────────────────────────────────────────────────────────────────────

const KEDAK_HOSTS = ['kedak.site', 'www.kedak.site']

export function parseQr(raw: string, currentHost = ''): QrResult {
  const text = raw.trim()
  if (/^BEGIN:VCARD/i.test(text)) return contact(parseVCard(text))
  if (/^MECARD:/i.test(text)) return contact(parseMeCard(text))
  if (/^mailto:/i.test(text)) {
    return contact({ email: decodeSafe(text.slice(7).split('?')[0] ?? '') })
  }
  if (/^tel:/i.test(text)) return contact({ phone: text.slice(4) })
  if (/^(WIFI|BEGIN:VEVENT|BEGIN:VCALENDAR|SMSTO|MATMSG|geo):/i.test(text)) return { kind: 'other' }

  const url = asUrl(text)
  if (url) {
    const host = url.hostname.toLowerCase()
    if (KEDAK_HOSTS.includes(host) || (currentHost && host === currentHost.toLowerCase())) {
      const path = decodeSafe(url.pathname)
      if (/^\/@[^/]+\/?$/.test(path) || /^\/c\/[A-Za-z0-9]+\/?$/.test(path)) {
        return { kind: 'kedak', path }
      }
    }
    return contact({ website: url.href })
  }
  // Plain text (some badges print the details straight into the code).
  return contact(parseText(text))
}

function contact(draft: ScanDraft): QrResult {
  const cleaned = cleanDraft(draft)
  return isEmptyDraft(cleaned) ? { kind: 'other' } : { kind: 'contact', draft: cleaned }
}

function asUrl(text: string): URL | null {
  if (/\s/.test(text)) return null
  const candidate = /^https?:\/\//i.test(text)
    ? text
    : /^www\./i.test(text)
      ? `https://${text}`
      : ''
  if (!candidate) return null
  try {
    return new URL(candidate)
  } catch {
    return null
  }
}

function decodeSafe(value: string): string {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/** vCard 2.1, 3.0 and 4.0 (the properties a contact needs). */
export function parseVCard(text: string): ScanDraft {
  const lines = text
    .replace(/\r\n?/g, '\n')
    .replace(/=\n/g, '') // quoted-printable soft line breaks (vCard 2.1)
    .replace(/\n[ \t]/g, '') // folded lines
    .split('\n')
  const draft: ScanDraft = {}
  let structuredName = ''
  for (const line of lines) {
    const colon = line.indexOf(':')
    if (colon < 1) continue
    const head = line.slice(0, colon)
    const params = head.split(';')
    const name = (params[0] ?? '').replace(/^[^.]*\./, '').toUpperCase() // drops "item1."
    const quoted = /ENCODING=QUOTED-PRINTABLE/i.test(head)
    const rawValue = line.slice(colon + 1)
    const value = quoted ? decodeQuotedPrintable(rawValue) : rawValue
    const parts = splitEscaped(value, ';').map(unescapeVCard)
    const first = parts.find((part) => part.trim()) ?? ''
    switch (name) {
      case 'FN':
        draft.fullName ||= unescapeVCard(value)
        break
      case 'N': {
        const [family = '', given = '', middle = '', prefix = '', suffix = ''] = parts
        structuredName = [prefix, given, middle, family, suffix].filter(Boolean).join(' ')
        break
      }
      case 'ORG':
        draft.company ||= parts.filter(Boolean).join(', ')
        break
      case 'TITLE':
        draft.jobTitle ||= unescapeVCard(value)
        break
      case 'ROLE':
        draft.jobTitle ||= unescapeVCard(value)
        break
      case 'TEL':
        draft.phone ||= first.replace(/^tel:/i, '')
        break
      case 'EMAIL':
        draft.email ||= first.replace(/^mailto:/i, '')
        break
      case 'URL':
        draft.website ||= unescapeVCard(value)
        break
      case 'ADR': {
        // PO box; extended; street; city; region; postcode; country
        const [, , street = '', city = '', region = '', , country = ''] = parts
        draft.location ||= [city || street, region, country].filter(Boolean).join(', ')
        break
      }
    }
  }
  draft.fullName ||= structuredName
  return cleanDraft(draft)
}

/** MECARD:N:Doe,John;TEL:...;EMAIL:...;ORG:...;URL:...;ADR:...;; (Japanese phone format, still common). */
export function parseMeCard(text: string): ScanDraft {
  const draft: ScanDraft = {}
  for (const field of splitEscaped(text.replace(/^MECARD:/i, ''), ';')) {
    const colon = field.indexOf(':')
    if (colon < 1) continue
    const key = field.slice(0, colon).toUpperCase()
    const value = unescapeVCard(field.slice(colon + 1))
    if (key === 'N') {
      const [family = '', given = ''] = splitEscaped(field.slice(colon + 1), ',').map(unescapeVCard)
      draft.fullName ||= [given, family].filter(Boolean).join(' ')
    } else if (key === 'TEL') draft.phone ||= value
    else if (key === 'EMAIL') draft.email ||= value
    else if (key === 'ORG') draft.company ||= value
    else if (key === 'TITLE') draft.jobTitle ||= value
    else if (key === 'URL') draft.website ||= value
    else if (key === 'ADR') draft.location ||= value
  }
  return cleanDraft(draft)
}

function splitEscaped(value: string, separator: string): string[] {
  const parts: string[] = []
  let current = ''
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index]!
    if (char === '\\' && index + 1 < value.length) {
      current += char + value[index + 1]
      index += 1
    } else if (char === separator) {
      parts.push(current)
      current = ''
    } else current += char
  }
  parts.push(current)
  return parts
}

function unescapeVCard(value: string): string {
  return value
    .replace(/\\n/gi, ' ')
    .replace(/\\([,;:\\])/g, '$1')
    .trim()
}

function decodeQuotedPrintable(value: string): string {
  try {
    return decodeURIComponent(value.replace(/%/g, '%25').replace(/=([0-9A-F]{2})/gi, '%$1'))
  } catch {
    return value
  }
}

// ── OCR text (business cards, badges, pasted signatures) ──────────────────────────────────────

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/i
const URL_TOKEN =
  /\b(?:https?:\/\/)?(?:www\.)?[a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|co|ng|uk|de|fr|es|it|nl|ie|ca|us|eu|africa|site|app|dev|ai|biz|info|me|tech|agency|studio|za|ke|gh|in|au)(?:\.[a-z]{2})?(?:\/[^\s]*)?/i
const PHONE = /(?:\+|\b00)?\d[\d\s().\-/]{5,}\d/g
const LABEL =
  /^(?:e-?mail|email|mail|e|tel|telephone|phone|ph|mob|mobile|cell|m|t|p|o|office|direct|d|w|web|website|www|fax|f|a|address|addr)\s*[:.|-]\s*/i
const FREE_MAIL = new Set([
  'gmail',
  'googlemail',
  'yahoo',
  'ymail',
  'hotmail',
  'outlook',
  'live',
  'msn',
  'icloud',
  'me',
  'mac',
  'aol',
  'proton',
  'protonmail',
  'gmx',
  'mail',
  'zoho',
  'yandex',
])
const COMPANY_WORDS =
  /\b(?:ltd|limited|inc|llc|llp|plc|gmbh|bv|pty|corp|corporation|company|co\.|group|holdings|bank|solutions|technologies|technology|tech|systems|services|agency|studio|studios|partners|consulting|consultants|associates|labs|ventures|capital|industries|enterprises|international|global|foundation|university|college|institute|hospital|clinic|media|digital|logistics|network|networks)\b/i
const TITLE_WORDS =
  /\b(?:ceo|cto|cfo|coo|cmo|cio|vp|svp|evp|founder|co-founder|cofounder|owner|president|chair(?:man|woman|person)?|director|manager|head|lead|leader|chief|officer|executive|engineer|developer|designer|architect|consultant|analyst|specialist|coordinator|administrator|assistant|associate|advisor|adviser|partner|principal|representative|rep|sales|marketing|accountant|attorney|lawyer|counsel|doctor|dr\.?|nurse|professor|lecturer|teacher|scientist|researcher|editor|producer|photographer|recruiter|strategist|supervisor|intern|secretary|treasurer|agent|broker|realtor|planner|technician|operator)\b/i
const ADDRESS_WORDS =
  /\b(?:street|st\.?|road|rd\.?|avenue|ave\.?|lane|ln\.?|close|crescent|drive|way|boulevard|blvd|place|pl\.?|square|sq\.?|suite|floor|fl\.?|building|bldg|estate|plaza|p\.?o\.? box|highway|hwy|park)\b/i

/** Best guess at a contact from free text, one line per printed line. */
export function parseText(text: string): ScanDraft {
  const lines = text
    .replace(/\r\n?/g, '\n')
    .split(/\n|\s[|¦•·]\s/) // signatures separate parts with " | " or " • "
    .map((line) =>
      line
        .replace(/[|¦•·]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter((line) => line.length > 1)
  const used = new Set<number>()
  const draft: ScanDraft = {}

  // Email (OCR often adds spaces around "@").
  lines.forEach((line, index) => {
    if (draft.email) return
    const match = line.replace(/\s*@\s*/g, '@').match(EMAIL)
    if (match) {
      draft.email = match[0].replace(/[.,;]+$/, '').toLowerCase()
      if (stripLabel(line).replace(/\s*@\s*/g, '@').length <= match[0].length + 2) used.add(index)
    }
  })

  // Website: a URL that isn't the email's domain part.
  lines.forEach((line, index) => {
    if (draft.website) return
    const withoutEmail = line.replace(/\s*@\s*/g, '@').replace(EMAIL, ' ')
    const match = withoutEmail.match(URL_TOKEN)
    if (match) {
      const value = match[0].replace(/[.,;]+$/, '')
      draft.website = /^https?:\/\//i.test(value) ? value : `https://${value.toLowerCase()}`
      if (stripLabel(withoutEmail).trim().length <= value.length + 2 && !line.includes('@')) {
        used.add(index)
      }
    }
  })

  // Phone: prefer a line labelled mobile/cell, then the first number with 7–15 digits.
  const phones: { value: string; index: number; mobile: boolean }[] = []
  lines.forEach((rawLine, index) => {
    const line = rawLine.replace(/s*@s*/g, '@').replace(EMAIL, ' ')
    for (const match of line.matchAll(PHONE)) {
      const digits = match[0].replace(/\D/g, '')
      if (digits.length < 7 || digits.length > 15) continue
      if (/^(19|20)\d{2}$/.test(digits)) continue
      phones.push({
        value: match[0].replace(/[\s.\-/]+$/, '').trim(),
        index,
        mobile: /\b(mob|mobile|cell|m)\b\s*[:.]?/i.test(line),
      })
    }
  })
  const phone = phones.find((item) => item.mobile) ?? phones[0]
  if (phone) {
    draft.phone = phone.value
    if (stripLabel(lines[phone.index]!).length <= phone.value.length + 2) used.add(phone.index)
  }

  // Address.
  const addressIndex = lines.findIndex(
    (line, index) =>
      !used.has(index) &&
      (ADDRESS_WORDS.test(line) || /\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/.test(line)) &&
      !TITLE_WORDS.test(line),
  )
  if (addressIndex >= 0) {
    draft.location = stripLabel(lines[addressIndex]!)
    used.add(addressIndex)
  }

  const candidates = lines
    .map((line, index) => ({ line: stripLabel(line), index }))
    .filter(({ line, index }) => !used.has(index) && line.length > 1)

  // Company: a line matching the email/website domain, else a line with a company word.
  const domain = companyDomain(draft.email, draft.website)
  let companyIndex = -1
  if (domain) {
    companyIndex =
      candidates.find(({ line }) =>
        line
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '')
          .includes(domain),
      )?.index ?? -1
  }
  if (companyIndex < 0) {
    companyIndex =
      candidates.find(({ line }) => COMPANY_WORDS.test(line) && !TITLE_WORDS.test(line))?.index ??
      -1
  }
  if (companyIndex >= 0) {
    draft.company = stripLabel(lines[companyIndex]!)
    used.add(companyIndex)
  } else if (domain) {
    draft.company = domain.charAt(0).toUpperCase() + domain.slice(1)
  }

  // Job title.
  const titleIndex =
    candidates.find(
      ({ line, index }) => !used.has(index) && TITLE_WORDS.test(line) && !/\d/.test(line),
    )?.index ?? -1
  if (titleIndex >= 0) {
    draft.jobTitle = stripLabel(lines[titleIndex]!)
    used.add(titleIndex)
  }

  // Name: a short line of 2–4 words, no digits, best match with the email's local part.
  const local = (draft.email?.split('@')[0] ?? '').toLowerCase().replace(/[^a-z]/g, ' ')
  const localWords = local.split(' ').filter((word) => word.length > 1)
  let best: { index: number; score: number } | null = null
  for (const { line, index } of candidates) {
    if (used.has(index) || /[\d@/\\]/.test(line) || URL_TOKEN.test(line)) continue
    const words = line.split(' ')
    if (words.length < 2 || words.length > 4 || line.length > 40) continue
    if (!words.every((word) => /^[\p{L}][\p{L}'’.-]*$/u.test(word))) continue
    let score = 1 - index * 0.1
    if (words.every((word) => /^\p{Lu}/u.test(word))) score += 1
    const lower = line.toLowerCase()
    if (localWords.some((word) => lower.includes(word))) score += 3
    if (COMPANY_WORDS.test(line) || TITLE_WORDS.test(line)) score -= 3
    if (!best || score > best.score) best = { index, score }
  }
  if (best && best.score > 0) {
    draft.fullName = titleCase(stripLabel(lines[best.index]!))
  } else if (localWords.length >= 2) {
    draft.fullName = localWords.map((word) => titleCase(word)).join(' ')
  }

  return cleanDraft(draft)
}

function stripLabel(line: string): string {
  return line.replace(LABEL, '').trim()
}

function companyDomain(email?: string, website?: string): string {
  const fromEmail = email?.split('@')[1] ?? ''
  let fromWebsite: string
  try {
    fromWebsite = website ? new URL(website).hostname : ''
  } catch {
    fromWebsite = ''
  }
  for (const host of [fromEmail, fromWebsite]) {
    const label = host
      .toLowerCase()
      .replace(/^www\./, '')
      .split('.')[0]
    if (label && label.length > 2 && !FREE_MAIL.has(label)) return label.replace(/[^a-z0-9]/g, '')
  }
  return ''
}

/** "JANE DOE" → "Jane Doe"; mixed case is left alone ("Jane McDonald"). */
function titleCase(value: string): string {
  if (value !== value.toUpperCase() && value !== value.toLowerCase()) return value
  return value
    .toLowerCase()
    .replace(/(^|[\s'’-])(\p{L})/gu, (_, start, letter) => start + letter.toUpperCase())
}
