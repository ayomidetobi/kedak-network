import { AxiosError, AxiosHeaders, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { describe, expect, it } from 'vitest'
import { accountSuspended, clearAccountSuspended } from './accountStatus'
import { NotFoundError, NotSignedInError, PendingIntegrationError, ServiceError } from './errors'
import { createHttpClient, pointerField, problemFrom, toServiceError } from './http'

function axiosError(status: number, data: unknown, url = '/connect/x'): AxiosError {
  const config = { url, headers: new AxiosHeaders() } as InternalAxiosRequestConfig
  return new AxiosError('failed', 'ERR_BAD_RESPONSE', config, null, {
    status,
    statusText: '',
    data,
    headers: {},
    config,
  })
}

const problem = (status: number, code: string, extra: Record<string, unknown> = {}) => ({
  type: 'https://api.kedak.test/problems/x',
  title: 'Problem',
  status,
  code,
  ...extra,
})

describe('toServiceError', () => {
  it('flags a suspended account (403 account_suspended) for the workspace screen', () => {
    clearAccountSuspended()
    const error = toServiceError(axiosError(403, problem(403, 'account_suspended')))
    expect(error.code).toBe('account_suspended')
    expect(accountSuspended.value).toBe(true)
    clearAccountSuspended()
    toServiceError(axiosError(403, problem(403, 'feature_not_in_plan')))
    expect(accountSuspended.value).toBe(false)
  })

  it('maps 422 field errors keyed by the last pointer segment', () => {
    const error = toServiceError(
      axiosError(
        422,
        problem(422, 'validation_failed', {
          errors: [
            { pointer: '/fullName', code: 'invalid', message: 'Too short.' },
            { pointer: '/companyProfile/website', code: 'invalid', message: 'Use https.' },
            { pointer: '/fullName', code: 'invalid', message: 'Second message ignored.' },
          ],
        }),
      ),
    )
    expect(error).toBeInstanceOf(ServiceError)
    expect(error.code).toBe('validation_failed')
    expect(error.fields).toEqual({ fullName: 'Too short.', website: 'Use https.' })
    expect(error.message).toBe('Some details need fixing.')
  })

  it('uses the only field message when there is one and no detail', () => {
    const error = toServiceError(
      axiosError(
        422,
        problem(422, 'invalid_slug', { errors: [{ pointer: '/slug', message: 'Taken.' }] }),
      ),
    )
    expect(error.message).toBe('Taken.')
    expect(error.code).toBe('invalid_slug')
  })

  it('maps 404, 401 and keeps the problem on the error', () => {
    const notFound = toServiceError(
      axiosError(404, problem(404, 'not_found', { detail: 'No such profile.' })),
    )
    expect(notFound).toBeInstanceOf(NotFoundError)
    expect(notFound.message).toBe('No such profile.')
    expect(problemFrom(notFound)?.code).toBe('not_found')
    expect(toServiceError(axiosError(401, problem(401, 'unauthorized')))).toBeInstanceOf(
      NotSignedInError,
    )
  })

  it('maps 503 integration_not_configured to PendingIntegrationError', () => {
    const withFeature = toServiceError(
      axiosError(503, problem(503, 'integration_not_configured', { feature: 'Apple Wallet' })),
    )
    expect(withFeature).toBeInstanceOf(PendingIntegrationError)
    expect((withFeature as PendingIntegrationError).feature).toBe('Apple Wallet')
    expect(withFeature.code).toBe('pending')
    const fromUrl = toServiceError(
      axiosError(503, problem(503, 'integration_not_configured'), '/connect/integrations/hubspot'),
    )
    expect((fromUrl as PendingIntegrationError).feature).toBe('hubspot')
  })

  it('maps plan denials to ServiceError with the problem code', () => {
    const error = toServiceError(
      axiosError(
        403,
        problem(403, 'feature_not_in_plan', {
          detail: 'CSV import and export is available on Pro.',
          feature: 'connections.import-export',
          requiredPlan: 'pro',
        }),
      ),
    )
    expect(error.code).toBe('feature_not_in_plan')
    expect(error.message).toBe('CSV import and export is available on Pro.')
    expect(problemFrom(error)?.requiredPlan).toBe('pro')
  })

  it('maps 409 conflicts with their code and detail', () => {
    const error = toServiceError(
      axiosError(
        409,
        problem(409, 'limit_reached', { detail: 'Your plan allows 1 profile.', limit: 'profiles' }),
      ),
    )
    expect(error.code).toBe('limit_reached')
    expect(error.message).toBe('Your plan allows 1 profile.')
    expect(error.fields).toEqual({})
  })

  it('maps network failures', () => {
    const config = { url: '/x', headers: new AxiosHeaders() } as InternalAxiosRequestConfig
    const error = toServiceError(new AxiosError('Network Error', 'ERR_NETWORK', config))
    expect(error.code).toBe('network')
  })

  it('passes service errors through', () => {
    const original = new ServiceError('x', 'y')
    expect(toServiceError(original)).toBe(original)
  })

  it('decodes JSON pointer segments', () => {
    expect(pointerField('/socialLinks/soc_1')).toBe('soc_1')
    expect(pointerField('/a~1b')).toBe('a/b')
    expect(pointerField('')).toBe('')
  })
})

describe('interceptors', () => {
  function fakeServer(
    handler: (config: InternalAxiosRequestConfig) => { status: number; data?: unknown },
  ) {
    const calls: InternalAxiosRequestConfig[] = []
    const adapter: AxiosAdapter = async (config) => {
      calls.push(config)
      const { status, data } = handler(config)
      const response = { status, statusText: '', data, headers: {}, config }
      if (status >= 400) throw new AxiosError('failed', 'ERR_BAD_RESPONSE', config, null, response)
      return response
    }
    const client = createHttpClient('/api/v1')
    client.instance.defaults.adapter = adapter
    return { client, calls }
  }

  it('fetches the CSRF token once for unsafe requests', async () => {
    const { client, calls } = fakeServer((config) =>
      config.url === '/auth/csrf'
        ? { status: 200, data: { csrfToken: 'tok' } }
        : { status: 200, data: {} },
    )
    await client.instance.post('/connect/a', {})
    await client.instance.patch('/connect/b', {})
    await client.instance.get('/connect/c')
    expect(calls.map((call) => call.url)).toEqual([
      '/auth/csrf',
      '/connect/a',
      '/connect/b',
      '/connect/c',
    ])
    expect(calls[1]!.headers.get('X-CSRFToken')).toBe('tok')
    expect(calls[3]!.headers.get('X-CSRFToken')).toBeUndefined()
  })

  it('refreshes the session once on 401 and retries (single flight)', async () => {
    let refreshed = false
    const { client, calls } = fakeServer((config) => {
      if (config.url === '/auth/csrf') return { status: 200, data: { csrfToken: 'tok' } }
      if (config.url === '/auth/token/refresh') {
        refreshed = true
        return { status: 200, data: {} }
      }
      return refreshed
        ? { status: 200, data: { ok: config.url } }
        : { status: 401, data: problem(401, 'unauthorized') }
    })
    const [a, b] = await Promise.all([
      client.instance.get('/connect/a'),
      client.instance.get('/connect/b'),
    ])
    expect(a.data).toEqual({ ok: '/connect/a' })
    expect(b.data).toEqual({ ok: '/connect/b' })
    expect(calls.filter((call) => call.url === '/auth/token/refresh')).toHaveLength(1)
  })

  it('does not refresh for login failures', async () => {
    const { client, calls } = fakeServer((config) =>
      config.url === '/auth/csrf'
        ? { status: 200, data: { csrfToken: 'tok' } }
        : { status: 401, data: problem(401, 'invalid_credentials') },
    )
    await expect(client.instance.post('/auth/login', {})).rejects.toBeInstanceOf(AxiosError)
    expect(calls.some((call) => call.url === '/auth/token/refresh')).toBe(false)
  })

  it('gives up when the refresh fails', async () => {
    const { client, calls } = fakeServer(() => ({
      status: 401,
      data: problem(401, 'unauthorized'),
    }))
    await expect(client.instance.get('/auth/me')).rejects.toBeInstanceOf(AxiosError)
    expect(calls.filter((call) => call.url === '/auth/me')).toHaveLength(1) // no retry loop
  })

  it('re-fetches the CSRF token after csrf_failed', async () => {
    let tokens = 0
    const { client, calls } = fakeServer((config) => {
      if (config.url === '/auth/csrf') return { status: 200, data: { csrfToken: `tok${++tokens}` } }
      return config.headers.get('X-CSRFToken') === 'tok2'
        ? { status: 200, data: {} }
        : { status: 403, data: problem(403, 'csrf_failed') }
    })
    await client.instance.post('/connect/a', {})
    expect(calls.map((call) => call.url)).toEqual([
      '/auth/csrf',
      '/connect/a',
      '/auth/csrf',
      '/connect/a',
    ])
  })
})
