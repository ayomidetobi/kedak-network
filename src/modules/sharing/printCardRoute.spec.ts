import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NAV_SECTIONS } from '../../layouts/navigation'
import { queryClient } from '../../queries/query-client'
import { getAccess } from '../../services/subscription'
import { router, ROUTE_FEATURES } from '../../router'

/** The business card designer is Pro and Team only: Free is sent to Plans with the feature named. */
vi.mock('../../stores/auth', () => ({
  useAuthStore: () => ({ restore: async () => undefined, isSignedIn: true, role: 'customer' }),
}))
vi.mock('../../services/subscription', () => ({ getAccess: vi.fn() }))

const mockedAccess = vi.mocked(getAccess)
// jsdom has no scrolling; the router's scrollBehavior calls it.
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo

function access(plan: 'free' | 'pro' | 'team') {
  return { entitlements: { plan, overrides: {}, flags: {} } } as unknown as Awaited<
    ReturnType<typeof getAccess>
  >
}

describe('business card designer route', () => {
  beforeEach(async () => {
    queryClient.clear()
    mockedAccess.mockReset()
    await router.push('/')
  })

  it('is gated by sharing.print-card and listed in the Share navigation', () => {
    expect(ROUTE_FEATURES['print-card']).toBe('sharing.print-card')
    const share = NAV_SECTIONS.find((section) => section.title === 'Share')
    expect(share?.items.some((item) => item.name === 'print-card')).toBe(true)
  })

  it('sends Free accounts to Plans with the feature highlighted', async () => {
    mockedAccess.mockResolvedValue(access('free'))
    await router.push('/app/share/print-card')
    expect(router.currentRoute.value.name).toBe('plans')
    expect(router.currentRoute.value.query).toMatchObject({
      feature: 'sharing.print-card',
      from: '/app/share/print-card',
    })
  })

  it.each(['pro', 'team'] as const)('opens for %s', async (plan) => {
    mockedAccess.mockResolvedValue(access(plan))
    await router.push('/app/share/print-card')
    expect(router.currentRoute.value.name).toBe('print-card')
  })
})
