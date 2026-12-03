import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NotSignedInError, ServiceError } from './errors'
import * as http from './http'
import { continueWithGoogle, logIn } from './auth'

vi.mock('./http', () => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  resetCsrf: vi.fn(),
  problemFrom: vi.fn(() => null),
}))

const post = vi.mocked(http.post)
const resetCsrf = vi.mocked(http.resetCsrf)
const problemFrom = vi.mocked(http.problemFrom)

const user = {
  id: 'u1',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  provider: 'google' as const,
  dateJoined: '2026-01-02T00:00:00Z',
}

beforeEach(() => {
  vi.clearAllMocks()
  problemFrom.mockReturnValue(null)
})

describe('continueWithGoogle', () => {
  it('posts the ID token and starts a session like email login', async () => {
    post.mockResolvedValue({ user, expiresAt: '2026-01-03T00:00:00Z' })
    const account = await continueWithGoogle('id-token')
    expect(post).toHaveBeenCalledWith('/auth/google', { idToken: 'id-token' })
    expect(resetCsrf).toHaveBeenCalled()
    expect(account).toEqual({
      id: 'u1',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      createdAt: '2026-01-02T00:00:00Z',
      role: 'customer',
      provider: 'google', // Settings uses it: Google accounts delete without a password
    })
  })

  it('reads the staff role from access.role', async () => {
    post.mockResolvedValue({
      user: { ...user, access: { role: 'ops', staff: true, roles: ['ops'] } },
      expiresAt: '2026-01-03T00:00:00Z',
    })
    expect((await continueWithGoogle('id-token')).role).toBe('ops')
    post.mockResolvedValue({
      user: { ...user, access: { role: 'wizard' } },
      expiresAt: '2026-01-03T00:00:00Z',
    })
    expect((await continueWithGoogle('id-token')).role).toBe('customer')
  })

  it('maps 401 google_token_invalid to a Google message, not a password one', async () => {
    post.mockRejectedValue(new NotSignedInError())
    const error = await continueWithGoogle('bad').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ServiceError)
    expect((error as ServiceError).code).toBe('google_token_invalid')
    expect((error as ServiceError).message).toBe(
      'We couldn’t verify your Google sign-in. Please try again.',
    )
  })

  it('prefers the API detail on a 401 (e.g. unverified Google email)', async () => {
    post.mockRejectedValue(new NotSignedInError())
    problemFrom.mockReturnValue({
      type: 'x',
      title: 'Unauthorized',
      status: 401,
      code: 'google_token_invalid',
      detail: 'Your Google account email isn’t verified.',
    })
    await expect(continueWithGoogle('t')).rejects.toThrow(
      'Your Google account email isn’t verified.',
    )
  })

  it('maps 503 google_sign_in_unavailable to a friendly message', async () => {
    post.mockRejectedValue(new ServiceError('Service unavailable', 'google_sign_in_unavailable'))
    await expect(continueWithGoogle('t')).rejects.toThrow(
      'Google sign-in isn’t available right now. Use your email instead.',
    )
  })

  it('passes other errors (rate limits, network) through unchanged', async () => {
    const limited = new ServiceError('Too many attempts. Try again soon.', 'throttled')
    post.mockRejectedValue(limited)
    await expect(continueWithGoogle('t')).rejects.toBe(limited)
  })
})

describe('logIn', () => {
  it('still maps 401 to the email/password message', async () => {
    post.mockRejectedValue(new NotSignedInError())
    await expect(logIn({ email: 'A@x.com ', password: 'p' })).rejects.toThrow(
      'That email and password don’t match.',
    )
    expect(post).toHaveBeenCalledWith('/auth/login', { email: 'a@x.com', password: 'p' })
  })
})
