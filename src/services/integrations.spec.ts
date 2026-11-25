import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./http', () => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
}))

import { PendingIntegrationError, ServiceError } from './errors'
import { del, get, patch, post } from './http'
import {
  connectIntegration,
  createApiKey,
  disconnectIntegration,
  getIntegration,
  listIntegrations,
  saveIntegrationConfig,
  testIntegration,
  validateIntegrationConfig,
} from './integrations'

const mockedGet = vi.mocked(get)
const mockedPost = vi.mocked(post)
const mockedPatch = vi.mocked(patch)
const mockedDel = vi.mocked(del)

function api(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    name: id,
    description: '',
    icon: '',
    status: 'not-connected',
    config: {},
    connectedAt: null,
    savedAt: null,
    ...extra,
  }
}

describe('integrations', () => {
  beforeEach(() => vi.resetAllMocks())
  afterEach(() => vi.unstubAllGlobals())

  it('merges the catalogue with the account state from the API', async () => {
    mockedGet.mockResolvedValue({
      data: [
        api('zapier', { status: 'planned', plannedNote: 'Planned' }),
        api('hubspot', { status: 'connected', connectedAt: '2026-11-01T00:00:00Z' }),
        api('webhooks', { config: { url: 'https://hooks.example.com/k' } }),
      ],
    })
    const list = await listIntegrations()
    expect(list.map((item) => item.id)).toEqual([
      'zapier',
      'hubspot',
      'salesforce',
      'google-contacts',
      'microsoft-outlook',
      'webhooks',
      'csv-export',
    ])
    const byId = Object.fromEntries(list.map((item) => [item.id, item]))
    expect(byId.hubspot!.status).toBe('connected')
    expect(byId.hubspot!.features.length).toBeGreaterThan(0)
    expect(byId.webhooks!.config.url).toBe('https://hooks.example.com/k')
    expect(byId.webhooks!.config['events.lead.created']).toBe(true)
    expect(mockedGet).toHaveBeenCalledWith('/connect/integrations')
  })

  it('rejects unknown integrations without calling the API', async () => {
    await expect(getIntegration('nope')).rejects.toMatchObject({ code: 'not_found' })
    expect(mockedGet).not.toHaveBeenCalled()
  })

  it('validates webhook URLs and events', () => {
    expect(
      validateIntegrationConfig('webhooks', { url: 'http://x.com', 'events.lead.created': true })
        .url,
    ).toBeTruthy()
    expect(
      validateIntegrationConfig('webhooks', { url: 'https://hooks.example.com/k' })[
        'events.lead.created'
      ],
    ).toBeTruthy()
    expect(
      validateIntegrationConfig('salesforce', {
        instanceUrl: 'https://example.com',
        syncLeads: true,
      }).instanceUrl,
    ).toBeTruthy()
  })

  it('saves only editable fields through PATCH', async () => {
    mockedPatch.mockResolvedValue(api('webhooks', { savedAt: '2026-11-25T00:00:00Z' }))
    const saved = await saveIntegrationConfig('webhooks', {
      url: ' https://hooks.example.com/k ',
      'events.lead.created': true,
      secret: 'ignored',
    })
    expect(mockedPatch).toHaveBeenCalledWith('/connect/integrations/webhooks', {
      config: {
        url: 'https://hooks.example.com/k',
        'events.lead.created': true,
        'events.contact.created': false,
        'events.contact.updated': false,
      },
    })
    expect(saved.savedAt).toBe('2026-11-25T00:00:00Z')
  })

  it('does not save a planned integration', async () => {
    await expect(saveIntegrationConfig('zapier', {})).rejects.toMatchObject({ code: 'planned' })
    expect(mockedPatch).not.toHaveBeenCalled()
  })

  it('redirects to the OAuth authorize URL', async () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    mockedPost.mockResolvedValue({ authorizeUrl: 'https://app.hubspot.com/oauth/authorize?x=1' })
    await connectIntegration('hubspot')
    expect(assign).toHaveBeenCalledWith('https://app.hubspot.com/oauth/authorize?x=1')
  })

  it('passes the pending state through when the server has no credentials', async () => {
    mockedPost.mockRejectedValue(new PendingIntegrationError('HubSpot'))
    await expect(connectIntegration('hubspot')).rejects.toBeInstanceOf(PendingIntegrationError)
  })

  it('reports test results, rejecting failed ones with the reason', async () => {
    mockedPost.mockResolvedValueOnce({ ok: true, message: 'Your endpoint answered 204.' })
    await expect(testIntegration('webhooks')).resolves.toMatchObject({ ok: true })
    mockedPost.mockResolvedValueOnce({ ok: false, message: 'Answered 500.' })
    await expect(testIntegration('webhooks')).rejects.toMatchObject({
      code: 'test_failed',
      message: 'Answered 500.',
    })
  })

  it('disconnects and creates API keys', async () => {
    mockedDel.mockResolvedValue(api('hubspot'))
    expect((await disconnectIntegration('hubspot')).status).toBe('not-connected')
    expect(mockedDel).toHaveBeenCalledWith('/connect/integrations/hubspot/connection')
    mockedPost.mockResolvedValue({ id: 'key_1', key: 'kdk_x' })
    expect(await createApiKey('Zapier')).toEqual({ id: 'key_1', key: 'kdk_x' })
  })

  it('csv export needs no connection', async () => {
    await expect(connectIntegration('csv-export')).rejects.toBeInstanceOf(ServiceError)
  })
})
