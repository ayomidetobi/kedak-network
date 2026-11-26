import { describe, expect, it } from 'vitest'
import { ServiceError } from '../../../../services/errors'
import { contrastRatio, qrContrast, textContrastWarning } from './color'
import { fieldText, normaliseDesign, singleLine, toApiDesign, type CardProfileData } from './design'
import { crc32, printFileName, withPngDpi } from './export'
import { cropMarks, pageSizeMm, pageSizePt, pixelSize, PT_PER_MM } from './geometry'
import { DesignHistory } from './history'
import {
  afterDownload,
  downloadLabel,
  isExhausted,
  limitNoticeFrom,
  limitNoticeFromQuota,
  planRaising,
} from './quota'
import { applyTemplate, CARD_TEMPLATES, defaultDesign } from './templates'

const data: CardProfileData = {
  fullName: 'Ayo Kedak',
  jobTitle: 'Founder',
  company: 'Kedak',
  phone: '+351 912 345 678',
  email: 'ayo@kedak.site',
  website: 'https://kedak.site/',
  location: 'Lisbon',
  logoUrl: null,
  qrValue: 'https://connect.kedak.site/@ayo?src=qr',
}

describe('defaults', () => {
  it('starts with the Ink template, identity on the front and contacts + QR on the back', () => {
    const design = defaultDesign()
    expect(design.template).toBe('ink')
    expect(design.size).toBe('eu')
    expect(design.front.fields).toEqual(['fullName', 'jobTitle', 'company', 'logo'])
    expect(design.back.fields).toEqual(['phone', 'email', 'website', 'location'])
    expect(design.front.qr.show).toBe(false)
    expect(design.back.qr.show).toBe(true)
    expect(qrContrast(design.back.qr).level).toBe('ok')
  })
})

describe('normaliseDesign (client validator)', () => {
  it('keeps a valid design as is', () => {
    const design = defaultDesign()
    expect(normaliseDesign(design, defaultDesign())).toEqual(design)
  })

  it('drops unknown keys, bad enums, bad colours, duplicate fields and long overrides', () => {
    const raw = {
      ...defaultDesign(),
      evil: true,
      size: 'a4',
      template: 'neon',
      colors: {
        background: 'red',
        background2: '#ABCDEF',
        gradient: 'yes',
        text: '#fff',
        accent: '#C4622D',
      },
      overrides: { fullName: 'x'.repeat(200), jobTitle: 'Line\nbreak', bio: 'nope' },
      front: {
        ...defaultDesign().front,
        fields: ['fullName', 'fullName', 'password'],
        align: 'justify',
      },
    }
    const clean = normaliseDesign(raw, defaultDesign())
    expect(clean).not.toHaveProperty('evil')
    expect(clean.size).toBe('eu')
    expect(clean.template).toBe('ink')
    expect(clean.colors.background).toBe(defaultDesign().colors.background)
    expect(clean.colors.background2).toBe('#abcdef')
    expect(clean.colors.text).toBe(defaultDesign().colors.text)
    expect(clean.colors.gradient).toBe(true)
    expect(clean.overrides.fullName).toHaveLength(120)
    expect(clean.overrides.jobTitle).toBe('Line break')
    expect(clean.overrides).not.toHaveProperty('bio')
    expect(clean.front.fields).toEqual(['fullName'])
    expect(clean.front.align).toBe('left')
  })

  it('accepts null and garbage', () => {
    expect(normaliseDesign(null, defaultDesign())).toEqual(defaultDesign())
    expect(normaliseDesign('x', defaultDesign()).version).toBe(1)
  })

  it('sends no empty overrides to the API', () => {
    const design = { ...defaultDesign(), overrides: { fullName: '', jobTitle: 'CEO' } }
    expect(toApiDesign(design).overrides).toEqual({ jobTitle: 'CEO' })
  })

  it('reads overrides first, then the profile; websites show without the scheme', () => {
    const design = { ...defaultDesign(), overrides: { jobTitle: '  CEO ' } }
    expect(fieldText(design, data, 'jobTitle')).toBe('CEO')
    expect(fieldText(design, data, 'fullName')).toBe('Ayo Kedak')
    expect(fieldText(design, data, 'website')).toBe('kedak.site')
    expect(singleLine('a\tb')).toBe('a b')
  })
})

describe('templates', () => {
  it('has six templates with dark and light options and readable QR colours', () => {
    expect(CARD_TEMPLATES).toHaveLength(6)
    expect(new Set(CARD_TEMPLATES.map((t) => t.tone))).toEqual(new Set(['dark', 'light']))
    for (const template of CARD_TEMPLATES) {
      expect(qrContrast(template.qr).level).toBe('ok')
      const backgrounds = template.colors.gradient
        ? [template.colors.background, template.colors.background2]
        : [template.colors.background]
      expect(textContrastWarning(template.colors.text, backgrounds)).toBe('')
    }
  })

  it('applies the style and keeps the content', () => {
    const start = defaultDesign()
    start.overrides = { fullName: 'Ayo K.' }
    start.front.fields = ['fullName']
    start.back.qr.show = false
    start.size = 'us'
    start.front.image = {
      uploadId: 'upl_1',
      url: '/api/v1/connect/media/upl_1',
      fit: 'cover',
      position: 'center',
      overlay: 'darken',
    }
    const next = applyTemplate(start, 'minimal')
    expect(next.template).toBe('minimal')
    expect(next.colors.background).toBe('#ffffff')
    expect(next.front.font).toBe('serif')
    expect(next.front.align).toBe('center')
    expect(next.overrides).toEqual({ fullName: 'Ayo K.' })
    expect(next.front.fields).toEqual(['fullName'])
    expect(next.back.qr.show).toBe(false)
    expect(next.size).toBe('us')
    expect(next.front.image?.uploadId).toBe('upl_1')
    expect(start.template).toBe('ink') // not mutated
  })
})

describe('contrast', () => {
  it('computes WCAG ratios', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1)
    expect(contrastRatio('#c4622d', '#c4622d')).toBe(1)
  })

  it('refuses inverted or low-contrast QR colours and warns below 4.5:1', () => {
    expect(qrContrast({ dark: '#171719', light: '#ffffff' }).level).toBe('ok')
    expect(qrContrast({ dark: '#ffffff', light: '#000000' }).level).toBe('refuse')
    expect(qrContrast({ dark: '#777777', light: '#999999' }).level).toBe('refuse')
    expect(qrContrast({ dark: '#777777', light: '#ffffff' }).level).toBe('warn')
  })

  it('warns about text that is hard to read', () => {
    expect(textContrastWarning('#ffffff', ['#171719'])).toBe('')
    expect(textContrastWarning('#999999', ['#ffffff'])).toMatch(/4.5:1/)
  })
})

describe('print geometry', () => {
  it('EU page is 85 x 55 mm plus 3 mm bleed on each edge', () => {
    expect(pageSizeMm('eu')).toEqual({ width: 91, height: 61 })
    const pt = pageSizePt('eu')
    expect(pt.width).toBeCloseTo(91 * PT_PER_MM, 6)
    expect(pt.width).toBeCloseTo(257.95, 2)
    expect(pt.height).toBeCloseTo(172.91, 2)
  })

  it('US page is 3.5 x 2 in plus bleed', () => {
    const page = pageSizeMm('us')
    expect(page.width).toBeCloseTo(94.9, 6)
    expect(page.height).toBeCloseTo(56.8, 6)
    expect(pageSizePt('us').width).toBeCloseTo(3.5 * 72 + 6 * PT_PER_MM, 6)
  })

  it('rasterises at 600 dpi', () => {
    expect(pixelSize('eu')).toMatchObject({ width: 2150, height: 1441 })
    expect(pixelSize('us')).toMatchObject({ width: 2242, height: 1342 })
  })

  it('puts the crop marks in the bleed, on the trim lines, never inside the card', () => {
    const marks = cropMarks('eu')
    expect(marks).toHaveLength(8)
    for (const mark of marks) {
      const xs = [mark.x1, mark.x2]
      const ys = [mark.y1, mark.y2]
      const outsideX = xs.every((x) => x <= 3) || xs.every((x) => x >= 88)
      const outsideY = ys.every((y) => y <= 3) || ys.every((y) => y >= 58)
      expect(outsideX || outsideY).toBe(true)
      for (const value of [...xs, ...ys]) expect(value).toBeGreaterThanOrEqual(0)
      expect(Math.max(...xs)).toBeLessThanOrEqual(91)
      expect(Math.max(...ys)).toBeLessThanOrEqual(61)
    }
  })
})

describe('PNG dpi', () => {
  it('computes the PNG CRC', () => {
    expect(crc32(new TextEncoder().encode('IEND'))).toBe(0xae426082)
  })

  it('inserts a pHYs chunk after IHDR', () => {
    const png = new Uint8Array(8 + 25 + 12)
    const out = withPngDpi(png, 600)
    expect(out).toHaveLength(png.length + 21)
    expect(new TextDecoder().decode(out.subarray(37, 41))).toBe('pHYs')
    const view = new DataView(out.buffer)
    expect(view.getUint32(41)).toBe(23622) // 600 dpi in pixels per metre
  })

  it('names files', () => {
    expect(printFileName('ayo', 'eu', 'front', 'png')).toBe('kedak-card-ayo-front-85x55mm.png')
    expect(printFileName('ayo', 'us', '', 'pdf')).toBe('kedak-card-ayo-3.5x2in.pdf')
  })
})

describe('quota', () => {
  const quota = { limit: 30, used: 28, remaining: 2, resetsAt: '2026-12-01T00:00:00Z' }

  it('labels the download button', () => {
    expect(downloadLabel(quota)).toBe('Download · 2 left this month')
    expect(downloadLabel({ ...quota, remaining: 0 })).toBe('Download · none left this month')
    expect(downloadLabel(null)).toBe('Download')
  })

  it('counts down and detects the end of the allowance', () => {
    const next = afterDownload(afterDownload(quota))
    expect(next.remaining).toBe(0)
    expect(isExhausted(next)).toBe(true)
    expect(isExhausted(quota)).toBe(false)
    expect(isExhausted({ ...quota, limit: null, remaining: null })).toBe(false)
  })

  it('names the plan that raises a used-up allowance', () => {
    expect(planRaising(0)).toBe('pro')
    expect(planRaising(30)).toBeNull()
    expect(limitNoticeFromQuota({ ...quota, limit: 0, used: 0, remaining: 0 })).toEqual({
      limit: 0,
      requiredPlan: 'pro',
    })
    expect(limitNoticeFromQuota({ ...quota, used: 30, remaining: 0 })).toEqual({
      limit: 30,
      requiredPlan: null,
    })
    expect(limitNoticeFromQuota(quota)).toBeNull()
  })

  it('reads the 409 limit_reached problem', () => {
    const error = new ServiceError(
      'Your plan allows 30 print card downloads a month.',
      'limit_reached',
    )
    Object.defineProperty(error, 'cause', {
      value: {
        status: 409,
        problem: {
          status: 409,
          code: 'limit_reached',
          limit: 'printCardDownloads',
          limitValue: 0,
          requiredPlan: 'pro',
        },
      },
    })
    expect(limitNoticeFrom(error)).toEqual({ limit: 0, requiredPlan: 'pro' })
    expect(limitNoticeFrom(new ServiceError('x'))).toBeNull()
  })
})

describe('history', () => {
  it('undoes, redoes, merges grouped edits and caps the steps', () => {
    const history = DesignHistory.of({ n: 0 }, 3)
    history.commit({ n: 1 })
    history.commit({ n: 2 }, 'typing', 1000)
    history.commit({ n: 3 }, 'typing', 1200) // merged with the previous step
    expect(history.undo()).toEqual({ n: 1 })
    expect(history.redo()).toEqual({ n: 3 })
    expect(history.commit({ n: 3 })).toBe(false)
    for (let n = 4; n < 10; n += 1) history.commit({ n })
    expect(history.size).toBe(3)
    expect(history.canRedo).toBe(false)
  })
})
