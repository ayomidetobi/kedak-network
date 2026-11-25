/**
 * Integrations: CRM sync, Zapier, webhooks and CSV export.
 *
 * API (docs/networking-api-requirements.md#integrations): GET /connect/integrations,
 * GET/PATCH /connect/integrations/{id}, POST /connect/integrations/{id}/connect (OAuth authorizeUrl),
 * GET /connect/integrations/{id}/callback (server side), POST /connect/integrations/{id}/test,
 * DELETE /connect/integrations/{id}/connection, POST /connect/api-keys,
 * POST /connect/integrations/webhooks/secret, GET /connect/integrations/webhooks/deliveries.
 *
 * The catalogue text below (bullets, field labels, docs anchors) is presentation; the API owns
 * the state (config, status, connectedAt). Connecting needs provider credentials on the server;
 * without them the API answers 503 and the UI shows its pending state, never a fake Connected.
 */
import type { Integration } from '../types/network'
import { NotFoundError, ServiceError } from './errors'
import { del, get, patch, post } from './http'

export type IntegrationId =
  | 'zapier'
  | 'hubspot'
  | 'salesforce'
  | 'google-contacts'
  | 'microsoft-outlook'
  | 'webhooks'
  | 'csv-export'

export type IntegrationFieldType = 'text' | 'url' | 'email' | 'checkbox' | 'readonly'

export interface IntegrationField {
  key: string
  label: string
  type: IntegrationFieldType
  help?: string
  required?: boolean
  /** Checkbox fields in the same group render together (e.g. webhook events). */
  group?: string
  /** For `url` fields: the host must end with this (e.g. salesforce.com). */
  hostSuffix?: string
}

export interface IntegrationDetail extends Integration {
  id: IntegrationId
  category: 'Automation' | 'CRM' | 'Address book' | 'Developer' | 'Export'
  /** What it will do, as short bullet points. */
  features: string[]
  fields: IntegrationField[]
  /** Works today without the API (CSV export). */
  worksOffline: boolean
  /** Anchor in the API docs (docs/networking-api-requirements.md). */
  doc: string
  /** When the configuration was last saved. */
  savedAt: string | null
  /** Why the last sync or test failed (status `error`). */
  lastError?: string
  /** How it connects, for the detail page. */
  authMethod: string
}

type Definition = Omit<IntegrationDetail, 'config' | 'savedAt' | 'connectedAt'> & {
  defaults: Record<string, string | boolean>
}

const SYNC_FIELDS: IntegrationField[] = [
  {
    key: 'syncContacts',
    label: 'Send new contacts',
    type: 'checkbox',
    group: 'What to sync',
    help: 'Contacts you add, import or exchange.',
  },
  {
    key: 'syncLeads',
    label: 'Send new leads',
    type: 'checkbox',
    group: 'What to sync',
    help: 'Details left on your profile’s exchange form.',
  },
]

export const WEBHOOK_EVENTS = [
  { key: 'events.lead.created', label: 'lead.created', help: 'Someone shares their details.' },
  { key: 'events.contact.created', label: 'contact.created', help: 'A contact is added.' },
  { key: 'events.contact.updated', label: 'contact.updated', help: 'A contact changes.' },
]

const DEFINITIONS: Definition[] = [
  {
    id: 'zapier',
    name: 'Zapier',
    category: 'Automation',
    icon: 'pi pi-bolt',
    description: 'Connect Kedak to 6,000+ apps with Zaps: no code needed.',
    status: 'planned',
    plannedNote:
      'The Kedak Zapier app is planned. Triggers: “New lead” and “New contact”. Action: “Create contact”. You’ll connect it with a Kedak API key.',
    features: [
      'Trigger “New lead” when someone shares their details',
      'Trigger “New contact” when a contact is added',
      'Action “Create contact” from any other app',
    ],
    fields: [
      {
        key: 'apiKey',
        label: 'API key',
        type: 'readonly',
        help: 'Created by the Kedak Connect API and shown once. Paste it into Zapier when you connect.',
      },
    ],
    defaults: {},
    worksOffline: false,
    doc: 'integrations-zapier',
    authMethod: 'API key',
  },
  {
    id: 'hubspot',
    name: 'HubSpot',
    category: 'CRM',
    icon: 'pi pi-sitemap',
    description: 'Create and update HubSpot contacts from your Kedak contacts and leads.',
    status: 'not-connected',
    features: [
      'New contacts and leads become HubSpot contacts',
      'Matches existing HubSpot contacts by email',
      'Never deletes anything in HubSpot',
    ],
    fields: [
      ...SYNC_FIELDS,
      {
        key: 'ownerEmail',
        label: 'Contact owner email (optional)',
        type: 'email',
        help: 'The HubSpot user who owns new contacts.',
      },
    ],
    defaults: { syncContacts: true, syncLeads: true, ownerEmail: '' },
    worksOffline: false,
    doc: 'integrations-hubspot',
    authMethod: 'Sign in with HubSpot (OAuth)',
  },
  {
    id: 'salesforce',
    name: 'Salesforce',
    category: 'CRM',
    icon: 'pi pi-cloud',
    description: 'Send leads and contacts to Salesforce as Leads or Contacts.',
    status: 'not-connected',
    features: [
      'Exchange-form submissions become Salesforce Leads',
      'Contacts sync with your chosen lead source',
      'Matches existing records by email',
    ],
    fields: [
      {
        key: 'instanceUrl',
        label: 'Salesforce URL',
        type: 'url',
        required: true,
        hostSuffix: 'salesforce.com',
        help: 'For example https://yourcompany.my.salesforce.com',
      },
      {
        key: 'leadSource',
        label: 'Lead source',
        type: 'text',
        help: 'Written to the Lead Source field, e.g. “Kedak card”.',
      },
      ...SYNC_FIELDS,
    ],
    defaults: { instanceUrl: '', leadSource: 'Kedak card', syncContacts: true, syncLeads: true },
    worksOffline: false,
    doc: 'integrations-salesforce',
    authMethod: 'Sign in with Salesforce (OAuth)',
  },
  {
    id: 'google-contacts',
    name: 'Google Contacts',
    category: 'Address book',
    icon: 'pi pi-google',
    description: 'Keep your Kedak contacts in your Google address book and on your phone.',
    status: 'not-connected',
    features: [
      'Adds new contacts to Google Contacts',
      'Puts them under a label you choose',
      'Shows up on Android and Gmail automatically',
    ],
    fields: [
      {
        key: 'labelName',
        label: 'Google Contacts label',
        type: 'text',
        required: true,
        help: 'Kedak contacts are grouped under this label.',
      },
      SYNC_FIELDS[0]!,
    ],
    defaults: { labelName: 'Kedak', syncContacts: true },
    worksOffline: false,
    doc: 'integrations-google-contacts',
    authMethod: 'Sign in with Google (OAuth)',
  },
  {
    id: 'microsoft-outlook',
    name: 'Microsoft Outlook',
    category: 'Address book',
    icon: 'pi pi-microsoft',
    description: 'Save Kedak contacts to Outlook and Microsoft 365.',
    status: 'not-connected',
    features: [
      'Adds new contacts to your Outlook contacts',
      'Keeps them in a folder you choose',
      'Works with Microsoft 365 work accounts',
    ],
    fields: [
      {
        key: 'folderName',
        label: 'Contacts folder',
        type: 'text',
        required: true,
        help: 'Created in Outlook if it doesn’t exist.',
      },
      SYNC_FIELDS[0]!,
    ],
    defaults: { folderName: 'Kedak', syncContacts: true },
    worksOffline: false,
    doc: 'integrations-microsoft-outlook',
    authMethod: 'Sign in with Microsoft (OAuth)',
  },
  {
    id: 'webhooks',
    name: 'Webhooks',
    category: 'Developer',
    icon: 'pi pi-code',
    description: 'Post leads and contacts to your own URL as they happen.',
    status: 'not-connected',
    features: [
      'JSON POST to your HTTPS endpoint for each event',
      'Signed with a secret so you can verify it came from Kedak',
      'Retries with back-off when your server is down',
    ],
    fields: [
      {
        key: 'url',
        label: 'Endpoint URL',
        type: 'url',
        required: true,
        help: 'Must start with https://',
      },
      ...WEBHOOK_EVENTS.map((event) => ({
        key: event.key,
        label: event.label,
        type: 'checkbox' as const,
        group: 'Events',
        help: event.help,
      })),
      {
        key: 'secret',
        label: 'Signing secret',
        type: 'readonly',
        help: 'Generated by the Kedak Connect API. Verify the Kedak-Signature header with it.',
      },
    ],
    defaults: {
      url: '',
      'events.lead.created': true,
      'events.contact.created': true,
      'events.contact.updated': false,
    },
    worksOffline: false,
    doc: 'integrations-webhooks',
    authMethod: 'Signed HTTPS requests',
  },
  {
    id: 'csv-export',
    name: 'CSV export',
    category: 'Export',
    icon: 'pi pi-file-export',
    description: 'Download your contacts as a spreadsheet for Excel, Numbers or any CRM import.',
    status: 'not-connected',
    features: [
      'Exports the contacts list with your current search and filters',
      'Name, email, phone, company, title, website, location, tags and source',
      'Opens in Excel, Google Sheets and Numbers',
    ],
    fields: [],
    defaults: {},
    worksOffline: true,
    doc: 'integrations-csv-export',
    authMethod: 'Download (no connection needed)',
  },
]

/** `Integration` from the API (contract + the `savedAt` and `lastError` members). */
interface ApiIntegration extends Integration {
  id: IntegrationId
  lastError?: string
  savedAt?: string | null
}

function definitionOf(id: string): Definition {
  const definition = DEFINITIONS.find((item) => item.id === id)
  if (!definition) throw new NotFoundError('That integration doesn’t exist.')
  return definition
}

/** Presentation (frontend) merged with the account's state (API). Secrets never come back. */
function present(definition: Definition, api: ApiIntegration | undefined): IntegrationDetail {
  const { defaults, ...rest } = definition
  return {
    ...rest,
    status: api?.status ?? definition.status,
    plannedNote: api?.plannedNote ?? definition.plannedNote,
    config: { ...defaults, ...(api?.config ?? {}) },
    savedAt: api?.savedAt ?? null,
    connectedAt: api?.connectedAt ?? null,
    ...(api?.lastError ? { lastError: api.lastError } : {}),
  }
}

export async function listIntegrations(): Promise<IntegrationDetail[]> {
  const { data } = await get<{ data: ApiIntegration[] }>('/connect/integrations')
  const byId = new Map(data.map((item) => [item.id, item]))
  return DEFINITIONS.map((definition) => present(definition, byId.get(definition.id)))
}

export async function getIntegration(id: string): Promise<IntegrationDetail> {
  const definition = definitionOf(id)
  return present(definition, await get<ApiIntegration>(`/connect/integrations/${definition.id}`))
}

/** Field errors for a configuration (pure; the API runs the same checks plus the SSRF guard). */
export function validateIntegrationConfig(
  id: string,
  config: Record<string, string | boolean>,
): Record<string, string> {
  const definition = definitionOf(id)
  const fields: Record<string, string> = {}
  for (const field of definition.fields) {
    const value = config[field.key]
    if (field.type === 'checkbox' || field.type === 'readonly') continue
    const text = typeof value === 'string' ? value.trim() : ''
    if (field.required && !text) {
      fields[field.key] = `Enter the ${field.label.toLowerCase()}.`
      continue
    }
    if (!text) continue
    if (field.type === 'url') {
      let url: URL | null
      try {
        url = new URL(text)
      } catch {
        url = null
      }
      if (!url || url.protocol !== 'https:') {
        fields[field.key] = 'Enter a full https:// address.'
      } else if (/^(localhost|127\.|10\.|192\.168\.|0\.0\.0\.0)/.test(url.hostname)) {
        fields[field.key] = 'Use a public address (not localhost or a private network).'
      } else if (field.hostSuffix && !url.hostname.endsWith(field.hostSuffix)) {
        fields[field.key] = `Use your ${field.hostSuffix} address.`
      }
    } else if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
      fields[field.key] = 'Enter a valid email address.'
    } else if (text.length > 120) {
      fields[field.key] = 'Keep it under 120 characters.'
    }
  }
  const groups = new Set(definition.fields.map((field) => field.group).filter(Boolean))
  for (const group of groups) {
    const boxes = definition.fields.filter((field) => field.group === group)
    if (boxes.every((field) => field.type === 'checkbox') && !boxes.some((f) => config[f.key])) {
      fields[boxes[0]!.key] =
        group === 'Events' ? 'Choose at least one event.' : 'Choose at least one.'
    }
  }
  return fields
}

/** Saves the configuration for this account (`PATCH /connect/integrations/{id}`). */
export async function saveIntegrationConfig(
  id: string,
  config: Record<string, string | boolean>,
): Promise<IntegrationDetail> {
  const definition = definitionOf(id)
  if (definition.status === 'planned') {
    throw new ServiceError(
      `${definition.name} isn’t available yet, so there’s nothing to save.`,
      'planned',
    )
  }
  const fields = validateIntegrationConfig(id, config)
  if (Object.keys(fields).length) {
    throw new ServiceError('Check the highlighted settings.', 'invalid', fields)
  }
  const editable = Object.fromEntries(
    definition.fields
      .filter((field) => field.type !== 'readonly')
      .map((field) => {
        const value = config[field.key]
        return [field.key, field.type === 'checkbox' ? Boolean(value) : String(value ?? '').trim()]
      }),
  )
  const saved = await patch<ApiIntegration>(`/connect/integrations/${definition.id}`, {
    config: editable,
  })
  return present(definition, saved)
}

/**
 * Starts the connection. OAuth providers answer with an authorize URL and the browser goes
 * there (it comes back to /app/integrations/{id}); webhooks are switched on and returned.
 * Rejects with PendingIntegrationError when the server has no credentials for the provider.
 */
export async function connectIntegration(
  id: string,
): Promise<IntegrationDetail | { authorizeUrl: string }> {
  const definition = definitionOf(id)
  if (definition.worksOffline) {
    throw new ServiceError(`${definition.name} works without connecting.`, 'not_needed')
  }
  const result = await post<ApiIntegration | { authorizeUrl: string }>(
    `/connect/integrations/${definition.id}/connect`,
  )
  if ('authorizeUrl' in result) {
    window.location.assign(result.authorizeUrl)
    return result
  }
  return present(definition, result)
}

/** Sends a test (webhook ping or a cheap provider call). A failed test rejects with its message. */
export async function testIntegration(id: string): Promise<{ ok: true; message: string }> {
  const definition = definitionOf(id)
  const result = await post<{ ok: boolean; message: string }>(
    `/connect/integrations/${definition.id}/test`,
  )
  if (!result.ok) throw new ServiceError(result.message, 'test_failed')
  return { ok: true, message: result.message }
}

/** Forgets the tokens and stops syncing; the configuration is kept. */
export async function disconnectIntegration(id: string): Promise<IntegrationDetail> {
  const definition = definitionOf(id)
  return present(
    definition,
    await del<ApiIntegration>(`/connect/integrations/${definition.id}/connection`),
  )
}

/** New API key for Zapier (shown once; the previous key stops working). */
export function createApiKey(label: string): Promise<{ id: string; key: string }> {
  return post<{ id: string; key: string }>('/connect/api-keys', { label })
}

/** New webhook signing secret (shown once). */
export async function rotateWebhookSecret(): Promise<string> {
  return (await post<{ secret: string }>('/connect/integrations/webhooks/secret')).secret
}

export interface WebhookDelivery {
  id: string
  event: string
  status: string
  attempts: number
  responseCode: number | null
  createdAt: string
}

/** Webhook deliveries of the last 30 days, newest first. */
export function listWebhookDeliveries(
  cursor?: string,
): Promise<{ data: WebhookDelivery[]; nextCursor: string | null }> {
  return get('/connect/integrations/webhooks/deliveries', cursor ? { cursor } : undefined)
}
