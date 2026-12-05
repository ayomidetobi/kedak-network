import { describe, expect, it } from 'vitest'
import { parseQr, parseText, parseVCard } from './scanParse'

describe('parseQr', () => {
  it('reads a vCard 3.0 with folded lines and escapes', () => {
    const result = parseQr(
      [
        'BEGIN:VCARD',
        'VERSION:3.0',
        'N:Okafor;Adaeze;;;',
        'FN:Adaeze Okafor',
        'ORG:Lagos Fintech Ltd\\, Payments;',
        'TITLE:Head of Partner',
        ' ships',
        'TEL;TYPE=CELL:+234 803 555 0101',
        'item1.EMAIL;TYPE=INTERNET:ada@lagosfintech.ng',
        'URL:https://lagosfintech.ng',
        'ADR;TYPE=WORK:;;12 Marina Rd;Lagos;LA;101001;Nigeria',
        'END:VCARD',
      ].join('\r\n'),
    )
    expect(result).toEqual({
      kind: 'contact',
      draft: {
        fullName: 'Adaeze Okafor',
        email: 'ada@lagosfintech.ng',
        phone: '+234 803 555 0101',
        company: 'Lagos Fintech Ltd, Payments',
        jobTitle: 'Head of Partnerships',
        website: 'https://lagosfintech.ng',
        location: 'Lagos, LA, Nigeria',
      },
    })
  })

  it('builds the name from N when FN is missing, and decodes quoted-printable (vCard 2.1)', () => {
    const draft = parseVCard(
      [
        'BEGIN:VCARD',
        'VERSION:2.1',
        'N;ENCODING=QUOTED-PRINTABLE;CHARSET=UTF-8:M=C3=BCller;J=C3=BCrgen',
        'TEL;WORK:030 1234567',
        'END:VCARD',
      ].join('\n'),
    )
    expect(draft).toEqual({ fullName: 'Jürgen Müller', phone: '030 1234567' })
  })

  it('reads a MECARD', () => {
    expect(
      parseQr('MECARD:N:Doe,John;TEL:+15551234567;EMAIL:john@acme.com;ORG:Acme Inc;;'),
    ).toEqual({
      kind: 'contact',
      draft: {
        fullName: 'John Doe',
        email: 'john@acme.com',
        phone: '+15551234567',
        company: 'Acme Inc',
      },
    })
  })

  it('sends Kedak profile and card links to the app', () => {
    expect(parseQr('https://kedak.site/@ana')).toEqual({ kind: 'kedak', path: '/@ana' })
    expect(parseQr('https://kedak.site/%40ana')).toEqual({ kind: 'kedak', path: '/@ana' })
    expect(parseQr('https://kedak.site/c/7Gk2pQ9xLm3Nb8Vt4Hs1Zq')).toEqual({
      kind: 'kedak',
      path: '/c/7Gk2pQ9xLm3Nb8Vt4Hs1Zq',
    })
    expect(parseQr('http://localhost:5175/@ana', 'localhost')).toEqual({
      kind: 'kedak',
      path: '/@ana',
    })
  })

  it('keeps other links as the website, mailto and tel as their field', () => {
    expect(parseQr('https://linkedin.com/in/jane')).toEqual({
      kind: 'contact',
      draft: { website: 'https://linkedin.com/in/jane' },
    })
    expect(parseQr('mailto:jane@example.com?subject=Hi')).toEqual({
      kind: 'contact',
      draft: { email: 'jane@example.com' },
    })
    expect(parseQr('tel:+447700900123')).toEqual({
      kind: 'contact',
      draft: { phone: '+447700900123' },
    })
  })

  it('says when a code holds no contact', () => {
    expect(parseQr('WIFI:S:Expo Hall;T:WPA;P:secret;;')).toEqual({ kind: 'other' })
    expect(parseQr('   ')).toEqual({ kind: 'other' })
  })
})

describe('parseText (OCR)', () => {
  it('reads a classic business card', () => {
    const text = `ACME LOGISTICS LTD
Jane Smith
Senior Account Manager
M: +44 7700 900123
T: 020 7946 0958
jane.smith@acmelogistics.co.uk
www.acmelogistics.co.uk
221B Baker Street, London NW1 6XE`
    expect(parseText(text)).toEqual({
      fullName: 'Jane Smith',
      email: 'jane.smith@acmelogistics.co.uk',
      phone: '+44 7700 900123',
      company: 'ACME LOGISTICS LTD',
      jobTitle: 'Senior Account Manager',
      website: 'https://www.acmelogistics.co.uk',
      location: '221B Baker Street, London NW1 6XE',
    })
  })

  it('copes with OCR noise: spaces around @, labels, all caps names', () => {
    const text = `CHINEDU EZE
Founder & CEO

Tel: 0803 123 4567
Email: chinedu @ brightpath.ng
brightpath.ng
`
    expect(parseText(text)).toEqual({
      fullName: 'Chinedu Eze',
      email: 'chinedu@brightpath.ng',
      phone: '0803 123 4567',
      company: 'Brightpath',
      jobTitle: 'Founder & CEO',
      website: 'https://brightpath.ng',
    })
  })

  it('reads an event badge (name, title, company only)', () => {
    const text = `AfriTech Summit 2026
SPEAKER
Amara Nwosu
Product Designer
Paystack Technologies`
    const draft = parseText(text)
    expect(draft.fullName).toBe('Amara Nwosu')
    expect(draft.jobTitle).toBe('Product Designer')
    expect(draft.company).toBe('Paystack Technologies')
    expect(draft.phone).toBeUndefined()
  })

  it('does not use a free email provider as the company', () => {
    const draft = parseText('Tom Baker\ntom.baker@gmail.com\n+1 (415) 555-0132')
    expect(draft.fullName).toBe('Tom Baker')
    expect(draft.company).toBeUndefined()
    expect(draft.phone).toBe('+1 (415) 555-0132')
  })

  it('falls back to the email name when no line looks like a name', () => {
    expect(parseText('sara.lee@northwind.io').fullName).toBe('Sara Lee')
  })

  it('reads a pasted email signature', () => {
    const draft = parseText(`Best regards,
Daniel Adeyemi | Operations Director
Kedak Metal Cards
d.adeyemi@kedak.site | +234 (0) 1 700 1234`)
    expect(draft.email).toBe('d.adeyemi@kedak.site')
    expect(draft.company).toBe('Kedak Metal Cards')
    expect(draft.phone).toBe('+234 (0) 1 700 1234')
    expect(draft.fullName).toBe('Daniel Adeyemi')
    expect(draft.jobTitle).toBe('Operations Director')
  })
})
