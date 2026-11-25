import type { HelpEntry } from '../types'
import { bodyText } from './text'

export interface SearchResult {
  entry: HelpEntry
  score: number
  /** A short piece of the body around the first match, when the match is not in the title. */
  snippet: string
}

export function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[^a-z0-9@/]+/)
    .filter((token) => token.length > 1)
}

/** A short snippet of `text` around the first token found, or the start of it. */
export function makeSnippet(text: string, tokens: string[], length = 150): string {
  const lower = text.toLowerCase()
  const positions = tokens.map((token) => lower.indexOf(token)).filter((index) => index >= 0)
  if (!positions.length) return text.slice(0, length)
  const first = Math.min(...positions)
  const start = Math.max(0, first - 40)
  const piece = text.slice(start, start + length).trim()
  return `${start > 0 ? '…' : ''}${piece}${start + length < text.length ? '…' : ''}`
}

/**
 * Client-side search. Every word must appear somewhere in the title, summary or body.
 * Title matches count most, then summary, then body.
 */
export function searchEntries(entries: HelpEntry[], query: string): SearchResult[] {
  const tokens = tokenize(query)
  if (!tokens.length) return []
  const results: SearchResult[] = []
  for (const entry of entries) {
    const title = entry.article.title.toLowerCase()
    const summary = entry.article.summary.toLowerCase()
    const body = bodyText(entry.article.body)
    const bodyLower = body.toLowerCase()
    const category = entry.category.name.toLowerCase()
    let score = 0
    let all = true
    for (const token of tokens) {
      let tokenScore = 0
      if (title.includes(token)) tokenScore += 10
      if (title.startsWith(token)) tokenScore += 3
      if (summary.includes(token)) tokenScore += 4
      if (category.includes(token)) tokenScore += 2
      if (bodyLower.includes(token)) tokenScore += 1
      if (!tokenScore) {
        all = false
        break
      }
      score += tokenScore
    }
    if (!all) continue
    if (entry.article.popular) score += 0.5
    const inTitleOrSummary = tokens.every(
      (token) => title.includes(token) || summary.includes(token),
    )
    results.push({
      entry,
      score,
      snippet: inTitleOrSummary ? entry.article.summary : makeSnippet(body, tokens),
    })
  }
  return results.sort(
    (a, b) => b.score - a.score || a.entry.article.title.localeCompare(b.entry.article.title),
  )
}

/** Split text into pieces, marking the parts that match a token (for highlighting). */
export function highlightParts(text: string, tokens: string[]): { text: string; match: boolean }[] {
  const usable = tokens.filter(Boolean)
  if (!usable.length) return [{ text, match: false }]
  const escaped = usable.map((token) => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const pattern = new RegExp(`(${escaped.join('|')})`, 'gi')
  return text
    .split(pattern)
    .filter((part) => part !== '')
    .map((part) => ({ text: part, match: usable.some((token) => part.toLowerCase() === token) }))
}
