import { beforeEach, describe, expect, it, vi } from 'vitest'
import { checkAccess, lowestPlanWith, type Entitlements } from './access'
import { FEATURE_KEYS, FEATURES } from './catalog'
import { envFlags } from './flags'
import * as subscription from '../services/subscription'
import { PendingIntegrationError } from '../services/errors'
import { del, get, post, put } from '../services/http'

vi.mock('../services/http', () => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }))

const mockedGet = vi.mocked(get)
const mockedPost = vi.mocked(post)
const mockedPut = vi.mocked(put)
const mockedDel = vi.mocked(del)

const base = (plan: Entitlements['plan']): Entitlements => ({ plan, overrides: {}, flags: {} })

describe('checkAccess', () => {
  it('follows the plan by default', () => {
    expect(checkAccess('sharing.wallet', base('free'))).toEqual({
      allowed: false,
      reason: 'not-in-plan',
      source: null,
    })
    expect(checkAccess('sharing.wallet', base('pro'))).toEqual({
      allowed: true,
      reason: null,
      source: 'plan',
    })
    expect(checkAccess('team.management', base('pro')).allowed).toBe(false)
    expect(checkAccess('team.management', base('team')).allowed).toBe(true)
  })

  it('lets a grant give a feature outside the plan', () => {
    const result = checkAccess('team.analytics', {
      ...base('free'),
      overrides: { 'team.analytics': 'grant' },
    })
    expect(result).toEqual({ allowed: true, reason: null, source: 'grant' })
  })

  it('lets a revoke remove a feature the plan includes', () => {
    const result = checkAccess('sharing.wallet', {
      ...base('pro'),
      overrides: { 'sharing.wallet': 'revoke' },
    })
    expect(result).toEqual({ allowed: false, reason: 'revoked', source: null })
  })

  it('a flag turned off beats both the plan and a grant', () => {
    const entitlements: Entitlements = {
      plan: 'team',
      overrides: { 'sharing.wallet': 'grant' },
      flags: { 'sharing.wallet': false },
    }
    expect(checkAccess('sharing.wallet', entitlements).reason).toBe('flag-off')
  })

  it('every feature is in at least one plan and the free tier keeps the core', () => {
    for (const key of FEATURE_KEYS) expect(FEATURES[key].plans.length).toBeGreaterThan(0)
    for (const key of [
      'connections.lead-capture',
      'connections.discovery',
      'sharing.email-signature',
    ] as const) {
      expect(checkAccess(key, base('free')).allowed).toBe(true)
    }
  })

  it('suggests the cheapest plan that includes a feature', () => {
    expect(lowestPlanWith('sharing.wallet')).toBe('pro')
    expect(lowestPlanWith('team.roles')).toBe('team')
    expect(lowestPlanWith('connections.discovery')).toBe('free')
  })
})

describe('envFlags', () => {
  it('parses known keys and ignores the rest', () => {
    expect(
      envFlags('sharing.wallet:off, team.analytics:on, nope:off, profile.media:maybe'),
    ).toEqual({
      'sharing.wallet': false,
      'team.analytics': true,
    })
  })
})

describe('subscription service (API)', () => {
  const entitlements = { plan: 'pro', overrides: {}, flags: {}, limits: {}, features: {} }
  const sub = {
    plan: 'pro',
    status: 'active',
    seats: 0,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
  }

  beforeEach(() => {
    vi.resetAllMocks()
    vi.unstubAllGlobals()
  })

  it('reads the subscription and entitlements from the API', async () => {
    mockedGet.mockImplementation(async (url: string) =>
      url === '/connect/subscription' ? sub : { ...entitlements, canManageAccess: true },
    )
    const state = await subscription.getAccess()
    expect(state.entitlements).toEqual({ plan: 'pro', overrides: {}, flags: {} })
    expect(state.subscription.plan).toBe('pro')
    expect(state.canManageAccess).toBe(true)
    expect(checkAccess('sharing.wallet', state.entitlements).allowed).toBe(true)
  })

  it('checkout goes to the hosted page; without billing keys it stays pending', async () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    mockedPost.mockResolvedValueOnce({ checkoutUrl: 'https://checkout.stripe.com/c/1' })
    await subscription.startCheckout('pro', 'year')
    expect(mockedPost).toHaveBeenCalledWith(
      '/connect/subscription/checkout',
      expect.objectContaining({ plan: 'pro', interval: 'year', provider: 'stripe' }),
    )
    expect(assign).toHaveBeenCalledWith('https://checkout.stripe.com/c/1')
    mockedPost.mockRejectedValueOnce(new PendingIntegrationError('Plan changes'))
    await expect(subscription.startCheckout('pro')).rejects.toMatchObject({ code: 'pending' })
  })

  it('support overrides call the admin endpoints for the signed-in account', async () => {
    mockedGet.mockImplementation(async (url: string) => {
      if (url === '/auth/me') return { id: 'usr_1' }
      return url === '/connect/subscription' ? sub : entitlements
    })
    mockedPut.mockResolvedValue({})
    mockedDel.mockResolvedValue(undefined)
    await subscription.previewSetOverride('sharing.wallet', 'revoke')
    expect(mockedPut).toHaveBeenCalledWith(
      '/connect/admin/accounts/usr_1/entitlements/sharing.wallet',
      expect.objectContaining({ mode: 'revoke' }),
    )
    await subscription.previewSetOverride('sharing.wallet', null)
    expect(mockedDel).toHaveBeenCalledWith(
      '/connect/admin/accounts/usr_1/entitlements/sharing.wallet',
    )
    await subscription.previewSetFlag('sharing.wallet', null)
    expect(mockedPut).toHaveBeenLastCalledWith('/connect/admin/flags/sharing.wallet', {
      enabled: FEATURES['sharing.wallet'].flag,
    })
    await expect(subscription.previewSetPlan('team')).rejects.toMatchObject({
      code: 'preview_unavailable',
    })
  })

  it('public results come from the public profile', async () => {
    mockedGet.mockResolvedValueOnce({ showKedakBadge: false })
    expect((await subscription.publicFeatures('ana')).showKedakBadge).toBe(false)
    mockedGet.mockRejectedValueOnce(new Error('404'))
    expect((await subscription.publicFeatures('nobody')).showKedakBadge).toBe(true)
  })
})

describe('planPrice', () => {
  it('applies the yearly discount and reports the saving', async () => {
    const { planPrice, YEARLY_DISCOUNT_PERCENT } = await import('./plans')
    expect(YEARLY_DISCOUNT_PERCENT).toBe(20)
    expect(planPrice('pro', 'month')).toMatchObject({
      amount: '€8',
      period: '/ month',
      savingPercent: 0,
    })
    expect(planPrice('pro', 'year')).toMatchObject({
      perMonth: 6.4,
      billedYearly: 76.8,
      amount: '€6.40',
      note: '€76.80 billed yearly',
      savingPercent: 20,
    })
    expect(planPrice('team', 'year')).toMatchObject({
      amount: '€4.80',
      period: 'per member / month',
    })
    expect(planPrice('free', 'year')).toMatchObject({ amount: '€0', savingPercent: 0 })
  })
})
