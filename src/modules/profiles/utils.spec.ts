import { describe, expect, it } from 'vitest'
import {
  cleanSlugInput,
  expandHex,
  fieldTab,
  fileKind,
  moveItem,
  readableTextOn,
  socialHandle,
  socialUrl,
  telUrl,
} from './utils'

describe('socialUrl', () => {
  it('builds profile URLs from handles', () => {
    expect(socialUrl('instagram', '@kedak.card')).toBe('https://www.instagram.com/kedak.card')
    expect(socialUrl('x', 'kedakcard')).toBe('https://x.com/kedakcard')
    expect(socialUrl('tiktok', '@kedak')).toBe('https://www.tiktok.com/@kedak')
    expect(socialUrl('youtube', '@kedak')).toBe('https://www.youtube.com/@kedak')
    expect(socialUrl('linkedin', 'ayo-kedak')).toBe('https://www.linkedin.com/in/ayo-kedak')
    expect(socialUrl('telegram', '@ayo')).toBe('https://t.me/ayo')
  })

  it('turns a WhatsApp phone number into a wa.me link', () => {
    expect(socialUrl('whatsapp', '+351 912 345 678')).toBe('https://wa.me/351912345678')
  })

  it('keeps full URLs and adds https to bare ones', () => {
    expect(socialUrl('linkedin', 'https://linkedin.com/company/kedak')).toBe(
      'https://linkedin.com/company/kedak',
    )
    expect(socialUrl('github', 'github.com/kedak')).toBe('https://github.com/kedak')
  })

  it('returns an empty string for empty input', () => {
    expect(socialUrl('x', '  ')).toBe('')
  })
})

describe('socialHandle', () => {
  it('shows @handles and the last path segment of URLs', () => {
    expect(socialHandle('x', 'kedakcard')).toBe('@kedakcard')
    expect(socialHandle('linkedin', 'https://linkedin.com/company/kedak/')).toBe('@kedak')
    expect(socialHandle('whatsapp', '+351 912')).toBe('+351 912')
  })
})

describe('moveItem', () => {
  it('moves an item up or down without mutating the list', () => {
    const list = ['a', 'b', 'c']
    expect(moveItem(list, 2, -1)).toEqual(['a', 'c', 'b'])
    expect(moveItem(list, 0, 1)).toEqual(['b', 'a', 'c'])
    expect(list).toEqual(['a', 'b', 'c'])
  })

  it('leaves the order when the move goes out of range', () => {
    expect(moveItem(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
    expect(moveItem(['a', 'b'], 1, 1)).toEqual(['a', 'b'])
  })
})

describe('colours', () => {
  it('expands short hex colours and rejects invalid ones', () => {
    expect(expandHex('#ABC')).toBe('#aabbcc')
    expect(expandHex('#c4622d')).toBe('#c4622d')
    expect(expandHex('c4622d')).toBe('')
    expect(expandHex('#12345')).toBe('')
  })

  it('picks readable text for a background', () => {
    expect(readableTextOn('#171719')).toBe('#ffffff')
    expect(readableTextOn('#ffffff')).toBe('#171719')
    expect(readableTextOn('#f5d76e')).toBe('#171719')
  })
})

describe('helpers', () => {
  it('maps service field errors to editor tabs', () => {
    expect(fieldTab('fullName')).toBe('details')
    expect(fieldTab('customLinks.lnk_1')).toBe('links')
    expect(fieldTab('videos.vid_1')).toBe('media')
    expect(fieldTab('branding.accent')).toBe('branding')
    expect(fieldTab('companyProfile.website')).toBe('company')
    expect(fieldTab('leadCapture.headline')).toBe('lead-capture')
  })

  it('cleans usernames as they are typed', () => {
    expect(cleanSlugInput('Ayo Kedak!')).toBe('ayo-kedak')
  })

  it('formats phone links and file kinds', () => {
    expect(telUrl('+351 (912) 345-678')).toBe('tel:+351912345678')
    expect(fileKind('brochure.pdf', 'application/pdf')).toBe('PDF')
    expect(fileKind('notes', 'text/plain')).toBe('PLAIN')
  })
})
