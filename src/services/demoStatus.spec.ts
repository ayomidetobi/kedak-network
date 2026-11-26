import { AxiosError, AxiosHeaders, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, describe, expect, it } from 'vitest'
import { demoAllows, demoReadOnlyHits, setDemoMode } from './demoStatus'
import { ServiceError } from './errors'
import { createHttpClient, toServiceError } from './http'

function clientCounting() {
  const calls: string[] = []
  const adapter: AxiosAdapter = async (config) => {
    calls.push(`${config.method} ${config.url}`)
    return {
      data: { csrfToken: 't', ok: true },
      status: 200,
      statusText: 'OK',
      headers: {},
      config,
    }
  }
  const client = createHttpClient('/api/v1')
  client.instance.defaults.adapter = adapter
  return { client, calls }
}

afterEach(() => setDemoMode(false))

describe('read-only demo in the HTTP layer', () => {
  it('maps 403 demo_read_only to a ServiceError and counts a hit (one toast)', () => {
    const before = demoReadOnlyHits.value
    const config = { url: '/connect/x', headers: new AxiosHeaders() } as InternalAxiosRequestConfig
    const error = new AxiosError('failed', 'ERR', config, null, {
      status: 403,
      statusText: '',
      data: { status: 403, code: 'demo_read_only', detail: 'This is a read-only demo.' },
      headers: {},
      config,
    })
    const mapped = toServiceError(error)
    expect(mapped).toBeInstanceOf(ServiceError)
    expect(mapped.code).toBe('demo_read_only')
    expect(demoReadOnlyHits.value).toBe(before + 1)
  })

  it('refuses unsafe requests without a network call in demo mode', async () => {
    const { client, calls } = clientCounting()
    setDemoMode(true)
    const before = demoReadOnlyHits.value
    await expect(client.instance.post('/connect/profiles', {})).rejects.toMatchObject({
      code: 'demo_read_only',
    })
    await expect(client.instance.delete('/connect/contacts/cnt_1')).rejects.toBeInstanceOf(
      ServiceError,
    )
    expect(calls).toEqual([])
    expect(demoReadOnlyHits.value).toBe(before + 2)
  })

  it('still sends reads, sign-out and public-page writes in demo mode', async () => {
    const { client, calls } = clientCounting()
    setDemoMode(true)
    await client.instance.get('/connect/profiles')
    await client.instance.post('/auth/logout')
    await client.instance.post('/connect/public/profiles/ana/events', {})
    expect(calls).toContain('get /connect/profiles')
    expect(calls).toContain('post /auth/logout')
    expect(calls).toContain('post /connect/public/profiles/ana/events')
  })

  it('sends unsafe requests normally outside demo mode', async () => {
    const { client, calls } = clientCounting()
    await client.instance.post('/connect/profiles', {})
    expect(calls).toContain('post /connect/profiles')
  })

  it('knows which paths a demo may still post to', () => {
    expect(demoAllows('/auth/token/refresh')).toBe(true)
    expect(demoAllows('/connect/demo-requests')).toBe(true)
    expect(demoAllows('/auth/me')).toBe(false)
    expect(demoAllows('/connect/contacts')).toBe(false)
  })
})
