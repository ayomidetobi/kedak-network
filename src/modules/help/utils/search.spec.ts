import { describe, expect, it } from 'vitest'
import { ALL_ENTRIES, CATEGORIES, resolveRelated } from '../content'
import { highlightParts, makeSnippet, searchEntries, tokenize } from './search'
import { parseInline, readingMinutes } from './text'

describe('help search', () => {
  it('tokenizes and drops one-letter words', () => {
    expect(tokenize('How do I  QR-code?')).toEqual(['how', 'do', 'qr', 'code'])
  })

  it('returns nothing for an empty query', () => {
    expect(searchEntries(ALL_ENTRIES, '   ')).toEqual([])
  })

  it('ranks title matches first', () => {
    const results = searchEntries(ALL_ENTRIES, 'email signature')
    expect(results[0]?.entry.article.slug).toBe('email-signature')
  })

  it('finds words that only appear in the body', () => {
    const results = searchEntries(ALL_ENTRIES, 'mirror')
    expect(results.some((r) => r.entry.article.slug === 'virtual-backgrounds')).toBe(true)
  })

  it('requires every word to match', () => {
    expect(searchEntries(ALL_ENTRIES, 'qr zzzzqq')).toEqual([])
  })

  it('builds a snippet around the match', () => {
    const text = `${'a '.repeat(100)}needle ${'b '.repeat(100)}`
    expect(makeSnippet(text, ['needle'])).toContain('needle')
  })

  it('splits text into highlighted parts', () => {
    expect(highlightParts('Share your QR code', ['qr'])).toEqual([
      { text: 'Share your ', match: false },
      { text: 'QR', match: true },
      { text: ' code', match: false },
    ])
  })

  it('escapes regex characters in tokens', () => {
    expect(() => highlightParts('a (b)', ['(b)'])).not.toThrow()
  })
})

describe('help content', () => {
  it('has unique slugs and sensible sizes', () => {
    const slugs = CATEGORIES.map((c) => c.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    expect(CATEGORIES.length).toBeGreaterThanOrEqual(8)
    for (const category of CATEGORIES) {
      const articles = category.articles.map((a) => a.slug)
      expect(new Set(articles).size).toBe(articles.length)
      expect(articles.length).toBeGreaterThanOrEqual(4)
    }
  })

  it('only relates to articles that exist', () => {
    for (const { article } of ALL_ENTRIES) {
      expect(resolveRelated(article.related).length).toBe(article.related?.length ?? 0)
    }
  })

  it('parses inline markup and counts reading time', () => {
    expect(parseInline('a **b** `c`').map((s) => s.kind)).toEqual(['text', 'bold', 'text', 'code'])
    expect(readingMinutes([{ type: 'p', text: 'short' }])).toBe(1)
  })
})
