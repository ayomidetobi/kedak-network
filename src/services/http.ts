/**
 * The single HTTP client for the Kedak API (shared Django backend with the shop).
 *
 * - `withCredentials`: the HTTP-only JWT cookies (`kedak_access`, `kedak_refresh`) travel with
 *   every request. In dev, Vite proxies `/api` to the local API so cookies stay first-party.
 * - CSRF: unsafe requests carry `X-CSRFToken`, fetched once from `GET /auth/csrf` (and again
 *   after a `csrf_failed` 403).
 * - Session refresh: on a 401 the client refreshes once via `POST /auth/token/refresh` (single
 *   flight) and retries the request.
 * - Errors: problem JSON (RFC 9457) becomes the service errors views already understand
 *   (`ServiceError`, `NotFoundError`, `NotSignedInError`, `PendingIntegrationError`).
 *
 * Services call only the typed helpers below (`get`, `post`, `patch`, `put`, `del`,
 * `download`), never axios directly.
 */
import axios, {
  isAxiosError,
  isCancel,
  type AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios'
import { markAccountSuspended } from './accountStatus'
import {
  DEMO_READ_ONLY_MESSAGE,
  demoAllows,
  demoMode,
  markDemoEnded,
  markDemoReadOnly,
} from './demoStatus'
import { NotFoundError, NotSignedInError, PendingIntegrationError, ServiceError } from './errors'

export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

/** RFC 9457 problem body returned by the API. Extension members vary by `code`. */
export interface Problem {
  type?: string
  title?: string
  status: number
  code: string
  detail?: string
  errors?: { pointer: string; code?: string; message: string }[]
  feature?: string
  requiredPlan?: string | null
  limit?: string
  limitValue?: number
  retryAfter?: number
  [member: string]: unknown
}

/** Raw failure kept on every ServiceError the client throws (`(err as ServiceError).cause`). */
export interface HttpFailure {
  status: number
  problem: Problem | null
}

const SAFE_METHODS = new Set(['get', 'head', 'options', 'trace'])

/** Credential-exchange endpoints: a 401 here is a real answer, never a reason to refresh. */
const NO_REFRESH_PATHS = [
  '/auth/login',
  '/auth/signup',
  '/auth/google',
  '/auth/token/refresh',
  '/auth/csrf',
  '/auth/logout',
]

/** 401 codes that are not about the session. */
const NON_SESSION_401_CODES = new Set(['invalid_credentials'])

interface RetryableConfig extends InternalAxiosRequestConfig {
  _csrfRetried?: boolean
  _sessionRetried?: boolean
}

function pathOf(config: { url?: string }) {
  return (config.url ?? '').split('?')[0]!
}

function problemOf(error: AxiosError): Problem | null {
  const data = error.response?.data as Problem | undefined
  return data && typeof data === 'object' && typeof data.code === 'string' ? data : null
}

/** Installs CSRF + refresh interceptors. Returns helpers for tests and logout. */
export function installInterceptors(instance: AxiosInstance) {
  let csrfToken: string | null = null
  let csrfRequest: Promise<string> | null = null
  let refreshRequest: Promise<boolean> | null = null

  function fetchCsrfToken(): Promise<string> {
    csrfRequest ??= instance
      .get<{ csrfToken: string }>('/auth/csrf')
      .then((response) => {
        csrfToken = response.data.csrfToken
        return csrfToken
      })
      .finally(() => {
        csrfRequest = null
      })
    return csrfRequest
  }

  function refreshSession(): Promise<boolean> {
    refreshRequest ??= instance
      .post('/auth/token/refresh', {}, { _sessionRetried: true } as RetryableConfig)
      .then(() => true)
      .catch(() => false)
      .finally(() => {
        refreshRequest = null
      })
    return refreshRequest
  }

  instance.interceptors.request.use(async (config) => {
    const method = (config.method ?? 'get').toLowerCase()
    if (demoMode.value && !SAFE_METHODS.has(method) && !demoAllows(pathOf(config))) {
      // Read-only demo: the API would answer 403 demo_read_only; don't even send it.
      markDemoReadOnly()
      throw new ServiceError(`${DEMO_READ_ONLY_MESSAGE}.`, 'demo_read_only')
    }
    if (!SAFE_METHODS.has(method) && pathOf(config) !== '/auth/csrf') {
      const token = csrfToken ?? (await fetchCsrfToken())
      config.headers.set('X-CSRFToken', token)
    }
    return config
  })

  instance.interceptors.response.use(undefined, async (error: AxiosError) => {
    const config = error.config as RetryableConfig | undefined
    const status = error.response?.status ?? 0
    const code = problemOf(error)?.code ?? ''
    if (!config) throw error
    const path = pathOf(config)

    if (status === 403 && code === 'csrf_failed' && !config._csrfRetried) {
      config._csrfRetried = true
      csrfToken = null
      config.headers.set('X-CSRFToken', await fetchCsrfToken())
      return instance.request(config)
    }

    if (
      status === 401 &&
      !config._sessionRetried &&
      !NON_SESSION_401_CODES.has(code) &&
      !NO_REFRESH_PATHS.includes(path)
    ) {
      config._sessionRetried = true
      if (await refreshSession()) {
        csrfToken = null // Django rotates the CSRF secret on login; fetch a fresh one.
        return instance.request(config)
      }
    }
    throw error
  })

  return {
    /** Forget the cached CSRF token (after login/logout the server rotates it). */
    resetCsrf() {
      csrfToken = null
    },
  }
}

export function createHttpClient(baseURL = API_BASE_URL) {
  const instance = axios.create({
    baseURL,
    timeout: 20_000,
    withCredentials: true,
    headers: { Accept: 'application/json, application/problem+json' },
  })
  const controls = installInterceptors(instance)
  return { instance, ...controls }
}

const client = createHttpClient()

/** The axios instance (prefer the typed helpers). */
export const http = client.instance

/** Forget the cached CSRF token; call after logging in or out. */
export const resetCsrf = client.resetCsrf

// --- Error mapping ---------------------------------------------------------------------------

const FEATURE_CODES = new Set(['feature_not_in_plan', 'feature_disabled', 'feature_revoked'])

/** Last segment of a JSON pointer: `/companyProfile/website` -> `website`, `/slug` -> `slug`. */
export function pointerField(pointer: string): string {
  const parts = pointer.split('/').filter(Boolean)
  return (parts[parts.length - 1] ?? '').replace(/~1/g, '/').replace(/~0/g, '~')
}

/** `/connect/integrations/hubspot/connect` -> `hubspot`: a readable fallback feature name. */
function featureFromUrl(url: string | undefined): string {
  const parts = (url ?? '').split('?')[0]!.split('/').filter(Boolean)
  const meaningful = parts.filter(
    (part) => part !== 'connect' && !/^[a-z]+_[0-9a-f]{32}$/.test(part),
  )
  return meaningful[meaningful.length - 1] ?? 'This feature'
}

function withCause<T extends ServiceError>(error: T, failure: HttpFailure): T {
  Object.defineProperty(error, 'cause', { value: failure, enumerable: false })
  return error
}

const STATUS_MESSAGES: Record<number, string> = {
  400: 'That request wasn’t valid. Please check and try again.',
  403: 'You don’t have permission to do that.',
  404: 'That item no longer exists.',
  409: 'That can’t be done right now.',
  413: 'That file is too large.',
  415: 'That file type isn’t supported.',
  422: 'Some details need fixing.',
  429: 'Too many attempts. Please wait a moment and try again.',
}

/** Any thrown value -> the service error classes (already mapped errors pass through). */
export function toServiceError(error: unknown): ServiceError {
  if (error instanceof ServiceError) return error
  if (isCancel(error)) return new ServiceError('The request was cancelled.', 'cancelled')
  if (!isAxiosError(error)) {
    return new ServiceError(
      error instanceof Error && error.message ? error.message : 'Something went wrong.',
    )
  }
  const response = error.response
  if (!response) {
    const timedOut = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
    return new ServiceError(
      timedOut
        ? 'The server took too long to respond. Please try again.'
        : 'We couldn’t reach Kedak. Check your connection and try again.',
      'network',
    )
  }
  const status = response.status
  const problem = problemOf(error)
  const failure: HttpFailure = { status, problem }
  const code = problem?.code ?? `http_${status}`
  const detail = problem?.detail ?? ''
  const fields: Record<string, string> = {}
  for (const item of problem?.errors ?? []) {
    const field = pointerField(item.pointer)
    if (field && !(field in fields)) fields[field] = item.message
  }

  if (status === 401) {
    if (code === 'demo_ended') markDemoEnded()
    return withCause(new NotSignedInError(), failure)
  }
  if (status === 404) return withCause(new NotFoundError(detail || undefined), failure)
  if (status === 503 && code === 'integration_not_configured') {
    const feature =
      typeof problem?.feature === 'string' && problem.feature
        ? problem.feature
        : featureFromUrl(error.config?.url)
    return withCause(new PendingIntegrationError(feature, detail || undefined), failure)
  }
  if (status === 403 && code === 'account_suspended') {
    markAccountSuspended()
    return withCause(
      new ServiceError(detail || 'Your Kedak Connect account is suspended.', code),
      failure,
    )
  }
  if (status === 403 && code === 'demo_read_only') {
    // Read-only demo session: one toast app-wide (demoStatus.ts), never an error page.
    markDemoReadOnly()
    return withCause(new ServiceError(detail || `${DEMO_READ_ONLY_MESSAGE}.`, code), failure)
  }
  if (status === 403 && FEATURE_CODES.has(code)) {
    return withCause(
      new ServiceError(detail || 'This feature isn’t included in your plan.', code),
      failure,
    )
  }
  let message = detail
  if (!message && status === 422) {
    const first = Object.values(fields)[0]
    message = Object.keys(fields).length === 1 && first ? first : STATUS_MESSAGES[422]!
  }
  if (!message) {
    message =
      status >= 500
        ? 'Something went wrong on our side. Please try again.'
        : (STATUS_MESSAGES[status] ?? problem?.title ?? 'Something went wrong. Please try again.')
  }
  return withCause(new ServiceError(message, code, status === 422 ? fields : {}), failure)
}

/** The API's problem body behind a ServiceError thrown by these helpers, if any. */
export function problemFrom(error: unknown): Problem | null {
  const cause = (error as { cause?: HttpFailure } | null)?.cause
  return cause && typeof cause === 'object' && 'problem' in cause ? cause.problem : null
}

// --- Typed helpers ---------------------------------------------------------------------------

type Params = Record<string, unknown>

async function send<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const response = await http.request<T>(config)
    return response.data
  } catch (error) {
    // Blob downloads return their problem body as a Blob too: parse it so codes still map.
    if (isAxiosError(error) && error.response && error.response.data instanceof Blob) {
      try {
        error.response.data = JSON.parse(await error.response.data.text())
      } catch {
        error.response.data = null
      }
    }
    throw toServiceError(error)
  }
}

export function get<T>(url: string, params?: Params, config: AxiosRequestConfig = {}): Promise<T> {
  return send<T>({ ...config, method: 'get', url, params })
}

export function post<T>(url: string, data?: unknown, config: AxiosRequestConfig = {}): Promise<T> {
  return send<T>({ ...config, method: 'post', url, data })
}

export function patch<T>(url: string, data?: unknown, config: AxiosRequestConfig = {}): Promise<T> {
  return send<T>({ ...config, method: 'patch', url, data })
}

export function put<T>(url: string, data?: unknown, config: AxiosRequestConfig = {}): Promise<T> {
  return send<T>({ ...config, method: 'put', url, data })
}

export function del<T = void>(url: string, config: AxiosRequestConfig = {}): Promise<T> {
  return send<T>({ ...config, method: 'delete', url })
}

/** Binary download (CSV export, vCard, wallet pass...). */
export function download(
  url: string,
  params?: Params,
  config: AxiosRequestConfig = {},
): Promise<Blob> {
  return send<Blob>({ ...config, method: 'get', url, params, responseType: 'blob' })
}
