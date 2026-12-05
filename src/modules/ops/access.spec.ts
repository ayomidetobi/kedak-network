import { describe, expect, it } from 'vitest'
import {
  ADMIN_ONLY,
  ALL_STAFF,
  canOpen,
  isStaffRole,
  OPS_AND_ADMIN,
  opsHome,
  opsRedirect,
} from './access'
import { opsRoutes } from './routes'
import type { StaffRole } from '../../stores/auth'

/** Route name -> staffRoles, from the real route table. */
const pageRoles = new Map<string, StaffRole[] | undefined>(
  (opsRoutes[0]!.children ?? []).map((route) => [
    String(route.name),
    route.meta?.staffRoles as StaffRole[] | undefined,
  ]),
)
const openable = (role: StaffRole) =>
  [...pageRoles].filter(([, roles]) => canOpen(role, roles)).map(([name]) => name)

describe('ops access', () => {
  it('knows which roles are staff', () => {
    expect(isStaffRole('customer')).toBe(false)
    expect(isStaffRole(null)).toBe(false)
    expect(ALL_STAFF.every(isStaffRole)).toBe(true)
  })

  it('sends customers and signed-out visitors to the workspace', () => {
    expect(opsRedirect('customer', OPS_AND_ADMIN)).toEqual({ name: 'dashboard' })
    expect(opsRedirect(undefined, ALL_STAFF)).toEqual({ name: 'dashboard' })
  })

  it('lets a role through to the pages it may open', () => {
    expect(opsRedirect('production', ALL_STAFF)).toBeNull()
    expect(opsRedirect('ops', OPS_AND_ADMIN)).toBeNull()
    expect(opsRedirect('admin', ADMIN_ONLY)).toBeNull()
    expect(opsRedirect('ops', undefined)).toBeNull()
  })

  it('sends production to the card inventory and ops to the overview when the role is too low', () => {
    expect(opsRedirect('production', OPS_AND_ADMIN)).toEqual({ name: 'ops-cards' })
    expect(opsRedirect('ops', ADMIN_ONLY)).toEqual({ name: 'ops-overview' })
    expect(opsHome('production')).toEqual({ name: 'ops-cards' })
    expect(opsHome('admin')).toEqual({ name: 'ops-overview' })
  })

  it('gives production the cards pages and the staff guide only', () => {
    expect(openable('production').sort()).toEqual(['ops-card', 'ops-cards', 'ops-guide'])
  })

  it('gives ops everything except plans', () => {
    const pages = openable('ops')
    expect(pages).not.toContain('ops-plans')
    expect(pages).toHaveLength(pageRoles.size - 1)
  })

  it('gives admin every page', () => {
    expect(openable('admin')).toHaveLength(pageRoles.size)
    // 13 original pages + Legal pages + Shop (products x3, orders x2, coupons x3, gifting) +
    // the staff guide.
    expect(pageRoles.size).toBe(24)
  })

  it('never redirects a role to a page it cannot open (no loops)', () => {
    for (const role of ALL_STAFF) {
      const home = opsHome(role) as { name: string }
      expect(canOpen(role, pageRoles.get(home.name))).toBe(true)
    }
  })
})
