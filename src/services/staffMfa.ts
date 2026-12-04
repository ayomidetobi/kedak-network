/**
 * Staff two-step sign-in (`/auth/2fa`, apps.accounts.staff_mfa in the API). Ops pages stay
 * locked until the session enters an authenticator-app (or recovery) code; the API enforces it.
 */
import type { Account } from '../types/network'
import { toAccount, type ApiUser } from './auth'
import { post, resetCsrf } from './http'

export interface StaffMfaSetup {
  /** Server-made SVG of the otpauth:// QR code (our own API, no user content). */
  qrSvg: string
  /** The same key for typing in by hand, in groups of four. */
  secret: string
  otpauthUrl: string
}

interface VerifiedSession {
  user: ApiUser
  recoveryCodes?: string[]
}

export function startStaffMfaSetup(): Promise<StaffMfaSetup> {
  return post<StaffMfaSetup>('/auth/2fa/setup')
}

/** Turns the authenticator on; the recovery codes are shown once. */
export async function confirmStaffMfa(
  code: string,
): Promise<{ account: Account; recoveryCodes: string[] }> {
  const body = await post<VerifiedSession>('/auth/2fa/confirm', { code })
  resetCsrf()
  return { account: toAccount(body.user), recoveryCodes: body.recoveryCodes ?? [] }
}

export async function verifyStaffMfa(code: string): Promise<Account> {
  const body = await post<VerifiedSession>('/auth/2fa/verify', { code })
  resetCsrf()
  return toAccount(body.user)
}
