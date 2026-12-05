/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API base, default `/api/v1` (Vite proxies `/api` to the local API in dev; Netlify in prod). */
  readonly VITE_API_BASE_URL?: string
  /** `'true'` shows "Try the demo" on /login (logs in demo@kedak.site). */
  readonly VITE_DEMO_LOGIN?: string
  /** Local only: password of the demo account (`manage.py seed_connect_demo`). No default. */
  readonly VITE_DEMO_PASSWORD?: string
  /** Build-time feature flags, e.g. `sharing.wallet:off,team.analytics:on`. */
  readonly VITE_FEATURE_FLAGS?: string
  /** Google OAuth web client ID for "Continue with Google"; empty hides the live button. */
  readonly VITE_GOOGLE_CLIENT_ID?: string
  /** Set by vite.config.ts: versioned path of the card scanner engines (OCR, QR). */
  readonly VITE_SCAN_BASE: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
