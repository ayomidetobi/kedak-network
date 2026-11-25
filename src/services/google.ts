/**
 * Google Identity Services (same approach as the Kedak shop): renders Google's official
 * "Continue with Google" button, which opens Google's sign-in popup and hands back an ID token
 * (JWT credential) for `POST /auth/google` (see `continueWithGoogle` in auth.ts).
 *
 * Endpoints: none of ours; loads https://accounts.google.com/gsi/client.
 */
import { PendingIntegrationError, ServiceError } from './errors'

interface CredentialResponse {
  credential?: string
}

export interface GoogleIdentity {
  accounts: {
    id: {
      initialize(config: {
        client_id: string
        callback: (response: CredentialResponse) => void
        ux_mode?: 'popup' | 'redirect'
      }): void
      renderButton(
        parent: HTMLElement,
        options: {
          type?: 'standard' | 'icon'
          theme?: 'outline' | 'filled_blue' | 'filled_black'
          size?: 'large' | 'medium' | 'small'
          text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin'
          shape?: 'rectangular' | 'pill' | 'circle' | 'square'
          logo_alignment?: 'left' | 'center'
          width?: number
          locale?: string
        },
      ): void
    }
  }
}

declare global {
  interface Window {
    google?: GoogleIdentity
  }
}

export type GoogleButtonText = 'continue_with' | 'signup_with'

const GSI_SRC = 'https://accounts.google.com/gsi/client'
let scriptPromise: Promise<GoogleIdentity> | null = null

/** Read at call time so tests (and env changes in dev) see the current value. */
export function googleClientId(): string {
  return (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim()
}

export const isGoogleSignInConfigured = () => googleClientId().length > 0

function loadScript(): Promise<GoogleIdentity> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google)
  scriptPromise ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = GSI_SRC
    script.async = true
    script.defer = true
    script.onload = () => {
      if (window.google?.accounts?.id) resolve(window.google)
      else {
        scriptPromise = null
        reject(
          new ServiceError('Google sign-in didn’t load. Please try again.', 'google_unavailable'),
        )
      }
    }
    script.onerror = () => {
      scriptPromise = null
      reject(
        new ServiceError(
          'Google sign-in couldn’t load. Check your connection.',
          'google_unavailable',
        ),
      )
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

/**
 * Renders Google's button into `container`. `onCredential` receives the ID token after the
 * person signs in with Google. Rejects with PendingIntegrationError when no client ID is set,
 * or a ServiceError when Google's script can't load.
 */
export async function renderGoogleButton(
  container: HTMLElement,
  onCredential: (idToken: string) => void,
  text: GoogleButtonText = 'continue_with',
): Promise<void> {
  const clientId = googleClientId()
  if (!clientId) {
    throw new PendingIntegrationError(
      'Google sign-in',
      'Google sign-in isn’t set up on this site yet. Use your email instead.',
    )
  }
  const google = await loadScript()
  google.accounts.id.initialize({
    client_id: clientId,
    ux_mode: 'popup',
    callback: (response) => {
      if (response.credential) onCredential(response.credential)
    },
  })
  draw(google, container, text)
  watchWidth(container, () => draw(google, container, text))
}

/** Width the button may use: the parent's content box (inside its padding), like the inputs. */
function availableWidth(container: HTMLElement) {
  const parent = container.parentElement
  if (!parent) return container.clientWidth || 320
  const style = getComputedStyle(parent)
  const inner =
    parent.clientWidth -
    parseFloat(style.paddingLeft || '0') -
    parseFloat(style.paddingRight || '0')
  return Math.round(inner) || container.clientWidth || 320
}

function draw(google: GoogleIdentity, container: HTMLElement, text: GoogleButtonText) {
  container.replaceChildren()
  // Google's button has a fixed pixel width (200–400): match the column the email field uses.
  const available = availableWidth(container)
  container.dataset.width = String(available)
  google.accounts.id.renderButton(container, {
    type: 'standard',
    theme: 'outline',
    size: 'large',
    text,
    shape: 'rectangular',
    logo_alignment: 'center',
    width: Math.min(400, Math.max(200, available)), // Google's limits are 200–400
    locale: 'en-GB', // match the site, not the browser language
  })
}

const observed = new WeakSet<HTMLElement>()

/** Re-draws the button when its column changes width (rotation, window resize). */
function watchWidth(container: HTMLElement, redraw: () => void) {
  const parent = container.parentElement
  if (!parent || observed.has(container) || typeof ResizeObserver === 'undefined') return
  observed.add(container)
  let timer: ReturnType<typeof setTimeout> | undefined
  new ResizeObserver(() => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (!container.isConnected) return
      const width = availableWidth(container)
      if (Math.abs(width - Number(container.dataset.width || 0)) >= 8) redraw()
    }, 150)
  }).observe(parent)
}

/** Test hook: forget the cached script load. */
export function _resetGoogleForTests() {
  scriptPromise = null
}
