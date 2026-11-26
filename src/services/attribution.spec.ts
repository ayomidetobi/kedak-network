import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./http', () => ({ post: vi.fn() }))

import {
  FIRST_TOUCH_KEY,
  captureFirstTouch,
  pageAcquisition,
  readFirstTouch,
  referrerDomainOf,
  sendSignupAttribution,
  utmFrom,
} from './attribution'
import { post } from './http'

const mockedPost = vi.mocked(post)
const here = { pathname: '/pricing', search: '', hostname: 'connect.kedak.site' }

describe('attribution', () => {
  beforeEach(() => {
    localStorage.clear()
    mockedPost.mockReset()
  })

  it('reads and normalises UTM parameters', () => {
    expect(
      utmFrom('?utm_source=%20LinkedIn%20&utm_medium=Social&utm_campaign=Launch%20%20Day'),
    ).toEqual({ utmSource: 'linkedin', utmMedium: 'social', utmCampaign: 'launch day' })
    expect(utmFrom('?utm_source=&src=qr')).toEqual({})
    expect(utmFrom(`?utm_source=${'a'.repeat(300)}`).utmSource).toHaveLength(100)
  })

  it('keeps only other sites as the referrer domain', () => {
    expect(referrerDomainOf('https://www.google.com/search?q=x', 'connect.kedak.site')).toBe(
      'google.com',
    )
    expect(
      referrerDomainOf('https://connect.kedak.site/@ana', 'connect.kedak.site'),
    ).toBeUndefined()
    expect(
      referrerDomainOf('https://app.connect.kedak.site/', 'connect.kedak.site'),
    ).toBeUndefined()
    expect(referrerDomainOf('android-app://com.linkedin', 'x.site')).toBeUndefined()
    expect(referrerDomainOf('not a url', 'x.site')).toBeUndefined()
    expect(referrerDomainOf('', 'x.site')).toBeUndefined()
  })

  it('stores the first touch once, without the query string', () => {
    const now = new Date('2026-11-20T10:00:00Z')
    captureFirstTouch(
      { ...here, pathname: '/@ana', search: '?utm_source=instagram&token=secret' },
      'https://l.instagram.com/',
      now,
    )
    captureFirstTouch({ ...here, search: '?utm_source=google' }, '', now)
    const touch = JSON.parse(localStorage.getItem(FIRST_TOUCH_KEY)!)
    expect(touch).toEqual({
      utmSource: 'instagram',
      referrerDomain: 'l.instagram.com',
      landingPath: '/@ana',
      firstSeenAt: '2026-11-20T10:00:00.000Z',
    })
    expect(JSON.stringify(touch)).not.toContain('secret')
  })

  it('replaces a first touch older than 90 days', () => {
    captureFirstTouch(here, '', new Date(Date.now() - 100 * 86_400_000))
    expect(readFirstTouch()).toBeNull()
    captureFirstTouch({ ...here, search: '?utm_source=new' }, '')
    expect(readFirstTouch()?.utmSource).toBe('new')
  })

  it('posts the first touch after sign-up and forgets it once recorded', async () => {
    captureFirstTouch({ ...here, search: '?utm_source=newsletter' }, '')
    mockedPost.mockResolvedValueOnce({ recorded: false })
    await sendSignupAttribution()
    expect(mockedPost).toHaveBeenCalledWith(
      '/connect/attribution',
      expect.objectContaining({ utmSource: 'newsletter', landingPath: '/pricing' }),
    )
    expect(readFirstTouch()).not.toBeNull() // not recorded (existing account): kept
    mockedPost.mockResolvedValueOnce({ recorded: true })
    await sendSignupAttribution()
    expect(readFirstTouch()).toBeNull()
  })

  it('never throws when the API fails or nothing was captured', async () => {
    await sendSignupAttribution()
    expect(mockedPost).not.toHaveBeenCalled()
    captureFirstTouch(here, '')
    mockedPost.mockRejectedValueOnce(new Error('offline'))
    await expect(sendSignupAttribution()).resolves.toBeUndefined()
  })

  it('builds the public page acquisition values', () => {
    expect(
      pageAcquisition('?utm_source=qr-flyer&src=qr', 'https://t.co/abc', 'connect.kedak.site'),
    ).toEqual({ utmSource: 'qr-flyer', referrerDomain: 't.co' })
  })
})
