import type { HelpBlock } from '../types'

export interface InlineSegment {
  text: string
  kind: 'text' | 'bold' | 'code'
}

/** Split text with **bold** and `code` into segments. Nothing else is interpreted. */
export function parseInline(input: string): InlineSegment[] {
  const out: InlineSegment[] = []
  const pattern = /\*\*(.+?)\*\*|`(.+?)`/g
  let last = 0
  for (const match of input.matchAll(pattern)) {
    const index = match.index ?? 0
    if (index > last) out.push({ text: input.slice(last, index), kind: 'text' })
    if (match[1] !== undefined) out.push({ text: match[1], kind: 'bold' })
    else out.push({ text: match[2] ?? '', kind: 'code' })
    last = index + match[0].length
  }
  if (last < input.length) out.push({ text: input.slice(last), kind: 'text' })
  return out
}

/** Plain text of a string with inline markup removed. */
export function stripInline(input: string): string {
  return parseInline(input)
    .map((segment) => segment.text)
    .join('')
}

/** All the text a block holds, for search and reading time. */
export function blockText(block: HelpBlock): string {
  switch (block.type) {
    case 'steps':
    case 'list':
      return block.items.map(stripInline).join(' ')
    case 'go':
      return block.label
    default:
      return stripInline(block.text)
  }
}

export function bodyText(body: HelpBlock[]): string {
  return body.map(blockText).join(' ')
}

/** Whole minutes at about 200 words a minute, never less than 1. */
export function readingMinutes(body: HelpBlock[]): number {
  const words = bodyText(body).split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}

/** Stable id for a heading, used by the table of contents. */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function formatUpdated(iso: string): string {
  const date = new Date(`${iso}T00:00:00`)
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** Page titles end with a full stop, unless they already end with punctuation. */
export function withFullStop(title: string): string {
  return /[.?!]$/.test(title) ? title : `${title}.`
}
