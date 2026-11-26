import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ServiceError } from './errors'
import * as http from './http'
import {
  EXAMPLE_ACCOUNT,
  checkSlug,
  createProfile,
  deleteProfile,
  duplicateProfile,
  getPublicProfile,
  listProfiles,
  normaliseWebUrl,
  parseVideoUrl,
  primaryProfileId,
  recordPublicEvent,
  setPrimaryProfile,
  updateProfile,
  uploadFile,
  uploadImage,
  validateSlug,
  validateSocialValue,
} from './profiles'

vi.mock('./http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./http')>()
  return { ...actual, get: vi.fn(), post: vi.fn(), patch: vi.fn(), del: vi.fn() }
})

const mocked = vi.mocked(http)

describe('parseVideoUrl', () => {
  it('parses YouTube watch, short, embed and shorts links', () => {
    for (const url of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ?t=10',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
      'https://youtube.com/shorts/dQw4w9WgXcQ',
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ&list=x',
    ]) {
      expect(parseVideoUrl(url)).toMatchObject({
        provider: 'youtube',
        id: 'dQw4w9WgXcQ',
        embedUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
      })
    }
  })

  it('parses Vimeo links', () => {
    expect(parseVideoUrl('https://vimeo.com/76979871')).toMatchObject({
      provider: 'vimeo',
      id: '76979871',
      embedUrl: 'https://player.vimeo.com/video/76979871',
    })
    expect(parseVideoUrl('https://player.vimeo.com/video/76979871')?.id).toBe('76979871')
  })

  it('rejects other links and malformed ids', () => {
    expect(parseVideoUrl('https://example.com/watch?v=dQw4w9WgXcQ')).toBeNull()
    expect(parseVideoUrl('https://www.youtube.com/watch?v=short')).toBeNull()
    expect(parseVideoUrl('not a url')).toBeNull()
    expect(parseVideoUrl('javascript:alert(1)')).toBeNull()
  })
})

describe('validation helpers', () => {
  it('validates usernames', () => {
    expect(validateSlug('ayo-kedak')).toBe('')
    expect(validateSlug('ab')).not.toBe('')
    expect(validateSlug('-ayo')).not.toBe('')
    expect(validateSlug('Ayo')).not.toBe('')
    expect(validateSlug('ayo--kedak')).not.toBe('')
    expect(validateSlug('example')).not.toBe('')
  })

  it('normalises web addresses', () => {
    expect(normaliseWebUrl('kedak.site')).toBe('https://kedak.site/')
    expect(normaliseWebUrl('https://cal.com/kedak')).toBe('https://cal.com/kedak')
    expect(normaliseWebUrl('not a site')).toBe('')
    expect(normaliseWebUrl('ftp://kedak.site')).toBe('')
    expect(normaliseWebUrl('localhost')).toBe('')
  })

  it('validates social values', () => {
    expect(validateSocialValue('instagram', '@kedak.card')).toBe('')
    expect(validateSocialValue('whatsapp', '+351 912 345 678')).toBe('')
    expect(validateSocialValue('whatsapp', 'call me')).not.toBe('')
    expect(validateSocialValue('x', 'has spaces in it')).not.toBe('')
    expect(validateSocialValue('linkedin', 'https://linkedin.com/in/ayo')).toBe('')
    expect(validateSocialValue('x', '')).not.toBe('')
  })
})

function problemError(
  status: number,
  code: string,
  errors: { pointer: string; message: string }[],
) {
  const error = new ServiceError('Check the highlighted fields.', code, {})
  Object.defineProperty(error, 'cause', {
    value: { status, problem: { status, code, errors } },
  })
  return error
}

const profile = (overrides: Record<string, unknown> = {}) => ({
  id: 'prf_1',
  slug: 'test-user',
  isPrimary: true,
  ...overrides,
})

describe('profiles service (HTTP)', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('lists profiles and remembers the primary id', async () => {
    mocked.get.mockResolvedValue({ data: [profile(), profile({ id: 'prf_2', isPrimary: false })] })
    const list = await listProfiles()
    expect(mocked.get).toHaveBeenCalledWith('/connect/profiles')
    expect(list).toHaveLength(2)
    expect(primaryProfileId()).toBe('prf_1')
  })

  it('checks slugs and turns a null problem into an empty string', async () => {
    mocked.get.mockResolvedValue({ slug: 'ana', available: true, problem: null })
    expect(await checkSlug('ana', 'prf_1')).toEqual({ slug: 'ana', available: true, problem: '' })
    expect(mocked.get).toHaveBeenCalledWith('/connect/profiles/slug-availability', {
      slug: 'ana',
      profileId: 'prf_1',
    })
  })

  it('creates, duplicates, sets primary and deletes', async () => {
    mocked.post.mockResolvedValue(profile({ id: 'prf_3' }))
    await createProfile({ label: ' Work ', fullName: '', copyFromId: 'prf_1' })
    expect(mocked.post).toHaveBeenCalledWith('/connect/profiles', {
      label: 'Work',
      copyFromId: 'prf_1',
    })
    await duplicateProfile('prf_1')
    expect(mocked.post).toHaveBeenLastCalledWith('/connect/profiles/prf_1/duplicate', {})
    mocked.post.mockResolvedValue({ data: [profile({ id: 'prf_3' })] })
    await setPrimaryProfile('prf_3')
    expect(primaryProfileId()).toBe('prf_3')
    mocked.del.mockResolvedValue(undefined)
    await deleteProfile('prf_3')
    expect(mocked.del).toHaveBeenCalledWith('/connect/profiles/prf_3')
  })

  it('validates locally before patching', async () => {
    await expect(updateProfile('prf_1', { slug: 'Bad Slug' })).rejects.toMatchObject({
      code: 'invalid_slug',
      fields: { slug: expect.any(String) },
    })
    await expect(
      updateProfile('prf_1', {
        branding: {
          accent: 'red',
          cardTone: 'light',
          cardStyle: 'default',
          coverUrl: null,
          logoUrl: null,
        },
      }),
    ).rejects.toMatchObject({ fields: { 'branding.accent': expect.any(String) } })
    expect(mocked.patch).not.toHaveBeenCalled()
  })

  it('maps API pointers to the editor field paths', async () => {
    mocked.patch.mockRejectedValue(
      problemError(422, 'invalid', [
        { pointer: '/socialLinks/soc_1', message: 'Bad link.' },
        { pointer: '/companyProfile/website', message: 'Bad site.' },
      ]),
    )
    await expect(updateProfile('prf_1', { bio: 'Hi' })).rejects.toMatchObject({
      fields: { 'socialLinks.soc_1': 'Bad link.', 'companyProfile.website': 'Bad site.' },
    })
    mocked.patch.mockRejectedValue(
      problemError(409, 'slug_taken', [{ pointer: '/slug', message: 'That link is taken.' }]),
    )
    await expect(updateProfile('prf_1', { slug: 'taken-name' })).rejects.toMatchObject({
      code: 'slug_taken',
      fields: { slug: 'That link is taken.' },
    })
  })

  it('uploads images and files as multipart', async () => {
    mocked.post.mockResolvedValue({
      id: 'upl_1',
      url: '/api/v1/connect/media/upl_1',
      name: 'a.webp',
      size: 10,
      type: 'image/webp',
    })
    const url = await uploadImage(new File(['x'], 'a.png', { type: 'image/png' }), 'cover')
    expect(url).toBe('/api/v1/connect/media/upl_1')
    const [path, form] = mocked.post.mock.calls[0]!
    expect(path).toBe('/connect/uploads')
    expect((form as FormData).get('purpose')).toBe('cover')
    await expect(
      uploadImage(new File(['x'], 'a.txt', { type: 'text/plain' })),
    ).rejects.toMatchObject({ code: 'invalid_type' })
    const file = await uploadFile(new File(['pdf'], 'Brochure.pdf', { type: 'application/pdf' }))
    expect(file).toMatchObject({ name: 'Brochure.pdf', url: '/api/v1/connect/media/upl_1' })
    await expect(uploadFile(new File([], 'empty.pdf'))).rejects.toMatchObject({ code: 'empty' })
  })

  it('loads public profiles keyed by slug, never by account id', async () => {
    mocked.get.mockResolvedValue({ slug: 'ana', fullName: 'Ana', showKedakBadge: false })
    const result = await getPublicProfile('ana')
    expect(mocked.get).toHaveBeenCalledWith('/connect/public/profiles/ana')
    expect(result.accountId).toBe('ana')
    expect(result.showKedakBadge).toBe(false)
    expect(result.profile).toMatchObject({ id: 'ana', slug: 'ana', isPublished: true })
    const example = await getPublicProfile('example')
    expect(example.accountId).toBe(EXAMPLE_ACCOUNT)
  })

  it('records public events fire-and-forget and skips the example', async () => {
    mocked.post.mockResolvedValue(undefined)
    recordPublicEvent('ana', { profileId: 'ana', kind: 'click', linkId: 'lnk_1', source: 'qr' })
    expect(mocked.post).toHaveBeenCalledWith('/connect/public/profiles/ana/events', {
      kind: 'click',
      linkId: 'lnk_1',
      source: 'qr',
    })
    mocked.post.mockClear()
    recordPublicEvent(EXAMPLE_ACCOUNT, { profileId: 'example', kind: 'view' })
    expect(mocked.post).not.toHaveBeenCalled()
    mocked.post.mockRejectedValue(new Error('offline'))
    expect(() => recordPublicEvent('ana', { profileId: 'ana', kind: 'view' })).not.toThrow()
  })

  it('sends campaign and referrer values with events, capped in length', () => {
    mocked.post.mockResolvedValue(undefined)
    recordPublicEvent('ana', {
      profileId: 'ana',
      kind: 'view',
      utmSource: 'linkedin',
      utmCampaign: 'x'.repeat(150),
      referrerDomain: 'linkedin.com',
    })
    expect(mocked.post).toHaveBeenCalledWith('/connect/public/profiles/ana/events', {
      kind: 'view',
      utmSource: 'linkedin',
      utmCampaign: 'x'.repeat(100),
      referrerDomain: 'linkedin.com',
    })
  })
})
