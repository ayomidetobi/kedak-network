import type { RouteLocationRaw } from 'vue-router'
import type { StaffRole } from '../../stores/auth'
import type { AccountRole } from '../../types/network'

/**
 * Who may open which ops page. Display only: the API enforces every rule, the UI hides what a
 * role can't use. Route records carry `meta.staffRoles` (see routes.ts); the router guard and the
 * ops sidebar both read it through these helpers.
 *
 *   production: NFC cards only
 *   ops:        everything except admin-only pages (Plans & features)
 *   admin:      everything (superusers)
 */
export const ALL_STAFF: StaffRole[] = ['production', 'ops', 'admin']
export const OPS_AND_ADMIN: StaffRole[] = ['ops', 'admin']
export const ADMIN_ONLY: StaffRole[] = ['admin']

export function isStaffRole(role: AccountRole | null | undefined): role is StaffRole {
  return role === 'production' || role === 'ops' || role === 'admin'
}

/** Whether `role` may open a page whose meta lists `staffRoles` (no list = any staff). */
export function canOpen(
  role: AccountRole | null | undefined,
  staffRoles: readonly StaffRole[] | undefined,
): boolean {
  if (!isStaffRole(role)) return false
  return !staffRoles || staffRoles.includes(role)
}

/** Where a staff member lands in the ops area: production on the card inventory, others on Overview. */
export function opsHome(role: AccountRole | null | undefined): RouteLocationRaw {
  return { name: role === 'production' ? 'ops-cards' : 'ops-overview' }
}

/**
 * The guard's decision for an ops page: `null` to let the navigation through, otherwise where
 * to send the visitor. Non-staff go to the workspace (/app); staff without the role go to their
 * ops home (production: /ops/cards, ops: /ops).
 */
export function opsRedirect(
  role: AccountRole | null | undefined,
  staffRoles: readonly StaffRole[] | undefined,
): RouteLocationRaw | null {
  if (!isStaffRole(role)) return { name: 'dashboard' }
  if (canOpen(role, staffRoles)) return null
  return opsHome(role)
}
