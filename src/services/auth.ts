/**
 * Accounts and sessions: the shared Kedak account API (one login for the shop and Connect).
 *
 * Endpoints (kedak-bank-api `apps/accounts`): POST /auth/signup, POST /auth/login,
 * POST /auth/google, POST /auth/logout, GET/PATCH /auth/me. Tokens are HTTP-only cookies set by the API; nothing
 * secret is stored here.
 *
 */
import type { Account, AccountRole } from '../types/network'
import { NotSignedInError, ServiceError } from './errors'
import { get, patch, post, problemFrom, resetCsrf } from './http'

export const DEMO_EMAIL = 'demo@kedak.site'

/**
 * "Try the demo" shows only when the build sets VITE_DEMO_LOGIN=true AND VITE_DEMO_PASSWORD (local
 * env files only: no demo login is committed or built into production).
 */
const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD ?? ''
export const demoLoginEnabled = import.meta.env.VITE_DEMO_LOGIN === 'true' && DEMO_PASSWORD !== ''

/** `User` from the API (contract `User`; core adds `emailVerified`, `access`). */
export interface ApiUser {
  id: string
  name: string
  email: string
  provider: 'email' | 'google'
  emailVerified?: boolean
  createdAt?: string
  dateJoined?: string
  /** Core addition (accounts UserSerializer): role is customer, production, ops or admin. */
  access?: {
    role?: string
    staff?: boolean
    roles?: string[]
    /** Staff only: two-step sign-in (apps.accounts.staff_mfa). */
    mfa?: { required: boolean; enabled: boolean; verified: boolean }
  }
  /** Only on read-only demo sessions (docs/networking-api-requirements.md#demo-access). */
  demo?: { endsAt: string } | null
}

const ROLES: readonly AccountRole[] = ['customer', 'production', 'ops', 'admin']

/** `access.role` from the API, or 'customer' when missing or unknown. */
export function roleOf(user: Pick<ApiUser, 'access'>): AccountRole {
  const role = user.access?.role as AccountRole | undefined
  return role && ROLES.includes(role) ? role : 'customer'
}

interface ApiSession {
  user: ApiUser
  expiresAt: string
}

export function toAccount(user: ApiUser): Account {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    // The core User payload has no join date yet (proposed addition); keep the type's shape.
    createdAt: user.createdAt ?? user.dateJoined ?? '',
    role: roleOf(user),
    provider: user.provider,
    ...(user.demo?.endsAt ? { demo: { endsAt: user.demo.endsAt } } : {}),
    ...(user.access?.mfa ? { staffMfa: { ...user.access.mfa } } : {}),
  }
}

function startSession(user: ApiUser): Account {
  return toAccount(user)
}

export async function currentAccount(): Promise<Account | null> {
  try {
    return startSession(await get<ApiUser>('/auth/me'))
  } catch (error) {
    if (error instanceof NotSignedInError) return null
    throw error
  }
}

function mapAuthError(error: unknown): never {
  if (error instanceof ServiceError && error.code === 'email_taken') {
    throw new ServiceError(
      'An account with this email already exists. Log in instead.',
      'email_taken',
      {
        email: 'This email is already registered.',
        ...error.fields,
      },
    )
  }
  if (error instanceof NotSignedInError) {
    // POST /auth/login answers 401 invalid_credentials for a wrong email or password.
    throw new ServiceError('That email and password don’t match.', 'invalid_credentials')
  }
  throw error
}

export async function signUp(input: { name: string; email: string; password: string }) {
  try {
    const session = await post<ApiSession>('/auth/signup', {
      fullName: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      password: input.password,
      acceptTerms: true,
    })
    resetCsrf()
    return startSession(session.user)
  } catch (error) {
    return mapAuthError(error)
  }
}

export async function logIn(input: { email: string; password: string }) {
  try {
    const session = await post<ApiSession>('/auth/login', {
      email: input.email.trim().toLowerCase(),
      password: input.password,
    })
    resetCsrf()
    return startSession(session.user)
  } catch (error) {
    return mapAuthError(error)
  }
}

/** One-click demo login (demo@kedak.site, seeded by `manage.py seed_connect_demo`). */
export async function logInDemo() {
  if (!demoLoginEnabled) throw new ServiceError('The demo login is turned off.', 'demo_disabled')
  return logIn({ email: DEMO_EMAIL, password: DEMO_PASSWORD })
}

export async function logOut(): Promise<void> {
  try {
    await post<void>('/auth/logout')
  } catch (error) {
    // Already signed out on the server: the local session still ends.
    if (!(error instanceof NotSignedInError)) throw error
  } finally {
    resetCsrf()
  }
}

export async function updateName(name: string): Promise<Account> {
  return startSession(await patch<ApiUser>('/auth/me', { name: name.trim() }))
}

/**
 * POST /auth/password/reset: always answers the same way (never reveals whether an account
 * exists). The emailed link opens /reset-password on the site the request came from.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  await post<void>('/auth/password/reset', { email: email.trim().toLowerCase() })
}

/** POST /auth/password/reset/confirm with the uid and token from the emailed link. */
export async function confirmPasswordReset(input: {
  uid: string
  token: string
  newPassword: string
}): Promise<void> {
  try {
    await post<void>('/auth/password/reset/confirm', {
      uid: input.uid,
      token: input.token,
      new_password1: input.newPassword,
      new_password2: input.newPassword,
    })
  } catch (error) {
    // A used, expired or mangled link comes back as a uid/token validation error.
    if (error instanceof ServiceError && (error.fields.uid || error.fields.token)) {
      throw new ServiceError(
        'This reset link is invalid or has expired. Request a new one.',
        'invalid_link',
      )
    }
    throw error
  }
}

/** Friendly messages for POST /auth/google failures (the API's own detail when it sends one). */
function mapGoogleError(error: unknown): never {
  const detail = problemFrom(error)?.detail
  if (error instanceof NotSignedInError) {
    // 401 google_token_invalid: bad/expired token, wrong client, or unverified Google email.
    throw new ServiceError(
      detail || 'We couldn’t verify your Google sign-in. Please try again.',
      'google_token_invalid',
    )
  }
  if (error instanceof ServiceError && error.code === 'google_sign_in_unavailable') {
    // 503: the API has no Google client configured.
    throw new ServiceError(
      'Google sign-in isn’t available right now. Use your email instead.',
      error.code,
    )
  }
  throw error
}

/**
 * Exchanges the ID token from Google's button (services/google.ts) for a Kedak session.
 * Shared accounts with the shop: an existing account with the same verified email is linked.
 */
export async function continueWithGoogle(idToken: string): Promise<Account> {
  try {
    const session = await post<ApiSession>('/auth/google', { idToken })
    resetCsrf()
    return startSession(session.user)
  } catch (error) {
    return mapGoogleError(error)
  }
}
