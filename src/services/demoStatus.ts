import { ref } from 'vue'

/**
 * Read-only demo sessions (docs/networking-api-requirements.md#demo-access). The API refuses
 * every change with 403 `demo_read_only`; the client never gets that far:
 *
 * - `demoMode` is true while /auth/me says the session is a demo (the auth store sets it).
 * - http.ts refuses unsafe requests client-side in demo mode (no network call) and counts a hit.
 * - services/demoLock.ts disables saving controls everywhere (form submits, uploads, switches,
 *   drag-to-reorder) with the title "Read-only demo"; ActionButton disables save/delete.
 * - App.vue shows one toast per burst of hits (useDemoReadOnlyToast).
 *
 * Lives outside the auth store so the HTTP layer can read it without an import cycle.
 */
export const DEMO_READ_ONLY_MESSAGE = 'This is a read-only demo: changes aren’t saved'
/** Tooltip on every control the demo disables. */
export const DEMO_DISABLED_TITLE = 'Read-only demo'

export const demoMode = ref(false)

export function setDemoMode(on: boolean) {
  demoMode.value = on
}

export const demoReadOnlyHits = ref(0)

export function markDemoReadOnly() {
  demoReadOnlyHits.value += 1
}

/**
 * Set when the API answers 401 `demo_ended` (the demo's 7 days are over or staff closed it). The
 * demo banner then signs the browser out and opens /demo?ended=1.
 */
export const demoEnded = ref(false)

export function markDemoEnded() {
  demoEnded.value = true
}

export function clearDemoEnded() {
  demoEnded.value = false
}

/**
 * Unsafe requests a demo session may still send: sign out / refresh, leaving the demo for a new
 * one, the public request form and anonymous public-page endpoints (profile events, lead form).
 */
const DEMO_ALLOWED_PATHS = new Set([
  '/auth/logout',
  '/auth/token/refresh',
  '/auth/login',
  '/auth/signup',
  '/auth/google',
  '/connect/demo/sessions',
  '/connect/demo-requests',
])

export function demoAllows(path: string): boolean {
  return DEMO_ALLOWED_PATHS.has(path) || path.startsWith('/connect/public/')
}
