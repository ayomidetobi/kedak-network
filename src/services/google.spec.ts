import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PendingIntegrationError, ServiceError } from './errors'
import {
  _resetGoogleForTests,
  isGoogleSignInConfigured,
  renderGoogleButton,
  type GoogleIdentity,
} from './google'

function fakeGoogle() {
  let callback: ((response: { credential?: string }) => void) | undefined
  const initialize = vi.fn((config: { callback: typeof callback }) => {
    callback = config.callback
  })
  const renderButton = vi.fn()
  const google = { accounts: { id: { initialize, renderButton } } } as unknown as GoogleIdentity
  return {
    google,
    initialize,
    renderButton,
    respond: (credential?: string) => callback?.({ credential }),
  }
}

function container() {
  const parent = document.createElement('div')
  const slot = document.createElement('div')
  parent.appendChild(slot)
  document.body.appendChild(parent)
  return slot
}

beforeEach(() => {
  _resetGoogleForTests()
  delete window.google
  document.head.querySelectorAll('script').forEach((script) => script.remove())
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('renderGoogleButton', () => {
  it('rejects with a pending notice when no client ID is configured', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '  ')
    expect(isGoogleSignInConfigured()).toBe(false)
    const error = await renderGoogleButton(container(), vi.fn()).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(PendingIntegrationError)
    expect((error as PendingIntegrationError).feature).toBe('Google sign-in')
    expect(document.head.querySelector('script')).toBeNull()
  })

  it('initialises with the client ID and draws the button with the requested text', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'client-123.apps.googleusercontent.com')
    const fake = fakeGoogle()
    window.google = fake.google
    const onCredential = vi.fn()

    await renderGoogleButton(container(), onCredential, 'signup_with')

    expect(fake.initialize).toHaveBeenCalledWith(
      expect.objectContaining({
        client_id: 'client-123.apps.googleusercontent.com',
        ux_mode: 'popup',
      }),
    )
    expect(fake.renderButton).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({ text: 'signup_with', theme: 'outline', size: 'large' }),
    )
    const width = fake.renderButton.mock.calls[0]![1].width as number
    expect(width).toBeGreaterThanOrEqual(200)
    expect(width).toBeLessThanOrEqual(400)

    fake.respond('id-token')
    fake.respond(undefined) // dismissed popup: no credential, no call
    expect(onCredential).toHaveBeenCalledTimes(1)
    expect(onCredential).toHaveBeenCalledWith('id-token')
  })

  it('loads the Google script once and resolves when it is ready', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'client-123')
    const fake = fakeGoogle()
    const rendering = renderGoogleButton(container(), vi.fn())
    const script = document.head.querySelector('script')!
    expect(script.src).toBe('https://accounts.google.com/gsi/client')
    window.google = fake.google
    script.onload?.(new Event('load'))
    await rendering
    expect(fake.renderButton).toHaveBeenCalledTimes(1)
  })

  it('rejects with a friendly message when the script cannot load, and retries later', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'client-123')
    const rendering = renderGoogleButton(container(), vi.fn())
    const script = document.head.querySelector('script')!
    script.onerror?.(new Event('error'))
    const error = await rendering.catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ServiceError)
    expect((error as ServiceError).message).toBe(
      'Google sign-in couldn’t load. Check your connection.',
    )

    void renderGoogleButton(container(), vi.fn()).catch(() => undefined)
    expect(document.head.querySelectorAll('script')).toHaveLength(2)
  })
})
