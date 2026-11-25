import { describe, expect, it } from 'vitest'
import {
  SIGNATURE_TEMPLATES,
  absoluteUrl,
  buildSignatureHtml,
  escapeHtml,
  signaturePlainText,
  socialUrl,
  type SignatureInput,
} from './signature'

function input(overrides: Partial<SignatureInput> = {}): SignatureInput {
  return {
    fullName: 'Ayo Kedak',
    jobTitle: 'CEO',
    company: 'Kedak Tech',
    photoUrl: 'https://cdn.kedak.site/ayo.jpg',
    logoUrl: 'https://cdn.kedak.site/logo.png',
    phone: '+351 912 345 678',
    email: 'ayo@kedak.site',
    website: 'kedak.site',
    socials: [
      {
        id: 's1',
        platform: 'linkedin',
        value: 'https://linkedin.com/company/kedak',
        enabled: true,
      },
      { id: 's2', platform: 'instagram', value: '@kedak.card', enabled: true },
      { id: 's3', platform: 'x', value: '@hidden', enabled: false },
    ],
    showProfileLink: true,
    buttonText: 'View my Kedak card',
    profileLink: 'https://connect.kedak.site/@kedak-demo?src=email-signature',
    ...overrides,
  }
}

const design = { template: 'classic' as const, accent: '#c4622d', font: 'arial' as const }

describe('escapeHtml', () => {
  it('escapes markup characters', () => {
    expect(escapeHtml(`<b>"Tom" & 'Jerry'</b>`)).toBe(
      '&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;',
    )
  })
})

describe('absoluteUrl', () => {
  it('adds https to bare domains and upgrades http', () => {
    expect(absoluteUrl('kedak.site')).toBe('https://kedak.site/')
    expect(absoluteUrl('http://kedak.site/team')).toBe('https://kedak.site/team')
  })
  it('drops unsafe or relative links', () => {
    expect(absoluteUrl('javascript:alert(1)')).toBe('')
    expect(absoluteUrl('/@ayo')).toBe('')
    expect(absoluteUrl('')).toBe('')
  })
})

describe('socialUrl', () => {
  it('turns handles into profile links', () => {
    expect(socialUrl('instagram', '@kedak.card')).toBe('https://instagram.com/kedak.card')
    expect(socialUrl('whatsapp', '+351 912 345 678')).toBe('https://wa.me/351912345678')
  })
})

describe('buildSignatureHtml', () => {
  it('escapes user values', () => {
    const html = buildSignatureHtml(input({ fullName: '<script>alert(1)</script>' }), design)
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
  })

  it('is email-safe: no classes, scripts or relative links', () => {
    const html = buildSignatureHtml(input(), design)
    expect(html).not.toMatch(/\sclass=/)
    expect(html).not.toMatch(/<script|<style/i)
    const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]!)
    expect(hrefs.length).toBeGreaterThan(0)
    for (const href of hrefs) expect(href).toMatch(/^(https:\/\/|mailto:|tel:)/)
    for (const img of html.match(/<img [^>]+>/g) ?? []) {
      expect(img).toMatch(/alt="/)
      expect(img).toMatch(/max-width:\d+px/)
      expect(img).toMatch(/src="https:\/\//)
    }
  })

  it('uses the website as an absolute link', () => {
    expect(buildSignatureHtml(input(), design)).toContain('href="https://kedak.site/"')
  })

  it('shows only enabled social links, as text', () => {
    const html = buildSignatureHtml(input(), design)
    expect(html).toContain('>LinkedIn</a>')
    expect(html).toContain('>Instagram</a>')
    expect(html).not.toContain('hidden')
  })

  it.each(SIGNATURE_TEMPLATES.map((template) => template.key))(
    'template %s renders the required fields',
    (template) => {
      const html = buildSignatureHtml(input(), { ...design, template })
      expect(html).toContain('Ayo Kedak')
      expect(html).toContain('CEO')
      expect(html).toContain('Kedak Tech')
      expect(html).toContain('mailto:ayo@kedak.site')
      expect(html).toContain('tel:+351912345678')
      expect(html).toContain('https://connect.kedak.site/@kedak-demo?src=email-signature')
      expect(html).toContain('View my Kedak card')
      expect(html.startsWith('<table')).toBe(true)
    },
  )

  it('leaves out the button when disabled and falls back on a bad accent', () => {
    const html = buildSignatureHtml(input({ showProfileLink: false }), {
      ...design,
      accent: 'red;background:url(x)',
    })
    expect(html).not.toContain('src=email-signature')
    expect(html).not.toContain('url(x)')
    expect(html).toContain('#c4622d')
  })

  it('drops images that are not https or data URLs', () => {
    const html = buildSignatureHtml(
      input({ photoUrl: 'http://x.test/a.png', logoUrl: null }),
      design,
    )
    expect(html).not.toContain('<img')
  })
})

describe('signaturePlainText', () => {
  it('lists the details line by line', () => {
    const text = signaturePlainText(input())
    expect(text.split('\n')[0]).toBe('Ayo Kedak')
    expect(text).toContain('CEO · Kedak Tech')
    expect(text).toContain(
      'View my Kedak card: https://connect.kedak.site/@kedak-demo?src=email-signature',
    )
  })
})
