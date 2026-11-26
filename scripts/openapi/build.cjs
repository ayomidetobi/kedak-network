const fs = require('fs')
const YAML = require('yaml')
const { schemas } = require('./schemas.cjs')
const { paths, R, P, json, S, hp } = require('./paths.cjs')

delete schemas.NoContent

const prob = (name, description, example) => ({
  description,
  content: { 'application/problem+json': { schema: S('Problem'), ...(example ? { example } : {}) } },
})
const T = 'https://connect.kedak.site/problems/'

const responses = {
  BadRequest: prob('BadRequest', 'Malformed request (unparseable JSON, bad signature, bad state).', { type: T + 'bad-request', title: 'Bad request', status: 400, code: 'bad_request', detail: 'The request body is not valid JSON.' }),
  Unauthorized: prob('Unauthorized', 'No valid session (missing, expired or invalid cookie, or bad API key).', { type: T + 'unauthorized', title: 'Unauthorized', status: 401, code: 'unauthorized', detail: 'Please log in to continue.' }),
  Forbidden: {
    description: 'Authenticated but not allowed: missing team permission or staff role (`forbidden`), or a plan/flag/override denial (`feature_not_in_plan`, `feature_disabled`, `feature_revoked`) which carries `feature` and `requiredPlan`.',
    content: {
      'application/problem+json': {
        schema: S('Problem'),
        examples: {
          featureNotInPlan: { summary: 'Feature not in the plan', value: { type: T + 'feature-not-in-plan', title: 'Upgrade required', status: 403, code: 'feature_not_in_plan', detail: 'CSV import and export is available on Pro.', feature: 'connections.import-export', requiredPlan: 'pro' } },
          featureDisabled: { summary: 'Globally switched off', value: { type: T + 'feature-disabled', title: 'Feature unavailable', status: 403, code: 'feature_disabled', detail: 'This feature is temporarily unavailable.', feature: 'sharing.wallet', requiredPlan: 'pro' } },
          featureRevoked: { summary: 'Revoked by support for this account', value: { type: T + 'feature-revoked', title: 'Feature revoked', status: 403, code: 'feature_revoked', detail: 'Access to this feature was revoked for your account.', feature: 'connections.discovery', requiredPlan: 'free' } },
          forbidden: { summary: 'Missing team permission', value: { type: T + 'forbidden', title: 'Forbidden', status: 403, code: 'forbidden', detail: 'You do not have permission to invite members.' } },
        },
      },
    },
  },
  NotFound: prob('NotFound', 'Not found (or not owned by the caller, or `no_team`, `unknown_serial`).', { type: T + 'not-found', title: 'Not found', status: 404, code: 'not_found', detail: 'That item no longer exists.' }),
  Conflict: {
    description: 'State conflict. Codes include `limit_reached` (with `limit`, `limitValue`), `slug_taken`, `duplicate`, `last_profile`, `last_owner`, `seats_full`, `seats_in_use`, `in_other_team`, `already_saved`, `registered_elsewhere`, `invalid_transition`, `export_too_large`, `disabled`, `planned`, `conflict`.',
    content: {
      'application/problem+json': {
        schema: S('Problem'),
        examples: {
          limitReached: { value: { type: T + 'limit-reached', title: 'Limit reached', status: 409, code: 'limit_reached', detail: 'Your plan allows 1 profile.', limit: 'profiles', limitValue: 1, requiredPlan: 'pro' } },
          slugTaken: { value: { type: T + 'slug-taken', title: 'Username taken', status: 409, code: 'slug_taken', detail: 'That username is already in use.' } },
          duplicate: { value: { type: T + 'duplicate', title: 'Duplicate', status: 409, code: 'duplicate', detail: 'This person is already in your team.' } },
          lastProfile: { value: { type: T + 'last-profile', title: 'Cannot delete', status: 409, code: 'last_profile', detail: 'You need at least one profile.' } },
          lastOwner: { value: { type: T + 'last-owner', title: 'Cannot change', status: 409, code: 'last_owner', detail: 'A team needs at least one owner.' } },
        },
      },
    },
  },
  Gone: prob('Gone', 'The resource has expired (`expired`), e.g. an invitation token.', { type: T + 'expired', title: 'Expired', status: 410, code: 'expired', detail: 'This invitation has expired.' }),
  PayloadTooLarge: prob('PayloadTooLarge', 'Upload over the size limit (images 5 MB, files 10 MB, CSV 2 MB).', { type: T + 'payload-too-large', title: 'File too large', status: 413, code: 'file_too_large', detail: 'Images can be up to 5 MB.' }),
  ValidationFailed: prob('ValidationFailed', 'Validation failed. `errors` has one entry per field with a JSON pointer.', { type: T + 'validation', title: 'Validation failed', status: 422, code: 'validation_failed', errors: [{ pointer: '/slug', code: 'invalid_slug', message: 'Use 3-40 letters, numbers or hyphens.' }] }),
  TooManyRequests: {
    description: 'Throttled (`throttled`).',
    headers: { 'Retry-After': { description: 'Seconds to wait.', schema: { type: 'integer' } } },
    content: { 'application/problem+json': { schema: S('Problem'), example: { type: T + 'throttled', title: 'Too many requests', status: 429, code: 'throttled', detail: 'Try again shortly.', retryAfter: 30 } } },
  },
}

const parameters = {
  Cursor: { name: 'cursor', in: 'query', description: 'Opaque cursor from the previous page\'s `nextCursor`.', schema: { type: 'string' } },
  Limit: { name: 'limit', in: 'query', description: 'Page size (1-100).', schema: { type: 'integer', minimum: 1, maximum: 100, default: 25 } },
}

const sigHeaders = [
  hp('Kedak-Signature', 'Signature: `t=<unix>,v1=<hex HMAC-SHA256 of "t.body">` using the webhook signing secret.'),
  hp('Kedak-Event', 'Event type.'),
  hp('Kedak-Delivery', 'Delivery id (use for idempotency).'),
]
const hook = (id, summary, schemaName, description) => ({
  post: {
    tags: ['Integrations'], operationId: id, summary, description: description + ' Delivery: 10 s timeout, any 2xx is success; retries with exponential backoff at 1 min, 5 min, 30 min, 2 h, 12 h (6 attempts). After 3 days of continuous failures the webhook is disabled (`status: error`) and the owner is emailed.',
    parameters: sigHeaders,
    requestBody: { required: true, content: { 'application/json': { schema: S(schemaName) } } },
    responses: { 200: { description: 'Acknowledged (any 2xx).' } },
  },
})
const webhooks = {
  leadCreated: hook('webhookLeadCreated', 'lead.created', 'LeadCreatedEvent', 'A visitor submitted the lead form. Also delivered to Zapier REST hooks.'),
  contactCreated: hook('webhookContactCreated', 'contact.created', 'ContactCreatedEvent', 'A contact was created.'),
  contactUpdated: hook('webhookContactUpdated', 'contact.updated', 'ContactUpdatedEvent', 'A contact was updated.'),
  ping: hook('webhookPing', 'ping', 'PingEvent', 'Sent by the Test action to verify the endpoint.'),
}

const tags = [
  ['Auth', 'Shop account endpoints reused by Connect (already exist in the shop API).'],
  ['Profiles', 'Profiles: CRUD, primary, duplicate, username availability.'],
  ['Public', 'Unauthenticated public profile, events, lead submission, team directory and file downloads.'],
  ['Uploads', 'Multipart image and file uploads.'],
  ['Contacts', 'Contacts, notes, CSV import/export and bulk operations.'],
  ['Tags', 'Contact tags.'],
  ['Leads', 'Leads captured from profiles.'],
  ['Discovery', 'People directory (search, facets, suggestions, save). Only searchable profiles (published AND discoverable).'],
  ['Privacy', 'Privacy fields on the profile: discoverable, isPublished, slug and availability.'],
  ['Analytics', 'Networking analytics.'],
  ['Integrations', 'CRM integrations, API keys, Zapier and outgoing webhooks.'],
  ['Sharing', 'QR styling, email signature and virtual background settings.'],
  ['Cards', 'Smart NFC cards, tap redirect and team card assignment.'],
  ['Wallet', 'Apple and Google Wallet passes and the Apple pass web service.'],
  ['Team', 'Team, activity and plan.'],
  ['Members', 'Team members and invitations.'],
  ['Roles', 'Roles and the permission matrix.'],
  ['TeamContacts', 'Shared team contacts.'],
  ['TeamAnalytics', 'Team analytics.'],
  ['Billing', 'Plans, subscription, checkout and billing webhooks.'],
  ['Entitlements', 'Computed access per account.'],
  ['Admin', 'Kedak staff/support only: entitlement overrides and global flags.'],
  ['Demo', 'Request-and-approve read-only demo access (request form, one-time sign-in link).'],
].map(([name, description]) => ({ name, description }))

const description = `Contract for the API that Kedak Connect (the networking app) needs. Kedak Connect is frontend-only today (mock services in \`localStorage\`); this contract is what the backend team will build. Source of truth: \`docs/networking-api-requirements.md\`, \`src/types/network.ts\` and the \`TODO(api)\` headers of \`src/services/*.ts\`.

**Conventions**
- Base path \`/api/v1\` on the Kedak Django API (same service as the shop, proxied by Netlify so cookies stay first-party). Connect endpoints live under \`/connect/...\`. The only other paths are the existing shop auth endpoints (\`/auth/*\`) and the NFC tap redirect \`/c/{serial}\` on the Connect domain root.
- **Auth:** the shop's HTTP-only JWT cookies (\`sessionCookie\`), shared with the shop. Unsafe methods also need the CSRF header (\`csrfToken\`). Public endpoints declare \`security: []\`. \`/connect/admin/...\` requires a Kedak staff user.
- JSON is **camelCase**, dates are ISO 8601 (UTC), ids are opaque strings, money is \`{ amount (minor units), currency }\`.
- **Errors** are RFC 9457 \`application/problem+json\` with a stable \`code\`, \`detail\` and, for 422, \`errors[{ pointer, code, message }]\` (400, 401, 403, 404, 409, 410, 413, 422, 429).
- **Pagination:** cursor pages \`{ data: [...], nextCursor }\` with \`limit\` (1-100), \`q\`, \`sort\` and filters as query parameters. The team contacts list is the documented exception (page numbers).
- **Uploads** are \`multipart/form-data\`; responses return stored file URLs (signed where private). **Every write is audited.**
- **Entitlements:** access is decided by one rule, implemented server-side and mirrored by the UI: \`allowed = flag on AND (override = grant OR (plan includes the feature AND override != revoke))\`. Gated operations carry \`x-required-feature\` and fail with 403 \`feature_not_in_plan\`, \`feature_disabled\` or \`feature_revoked\` (extension members \`feature\`, \`requiredPlan\`). Creating past a plan limit fails with 409 \`limit_reached\`. Where the gate depends on a body field, query value or upload purpose, \`x-required-feature-by-field\`, \`-by-range\` or \`-by-purpose\` list it. Team operations carry \`x-required-permission\` (a TeamPermission) and failing checks return 403 \`forbidden\`.
- **Visibility:** \`discoverable\` (search) and \`isPublished\` (the page loads) are independent. A profile is searchable only when both are true; the public profile endpoint works regardless of \`discoverable\`.

**Status:** proposal. None of the \`/connect\` endpoints exist yet.`

const doc = {
  openapi: '3.1.0',
  info: {
    title: 'Kedak Connect API',
    version: '0.1.0',
    summary: 'Backend API for Kedak Connect: profiles, contacts, leads, discovery, sharing, cards and teams.',
    description,
    contact: { name: 'Kedak engineering' },
    license: { name: 'Proprietary', identifier: 'LicenseRef-Proprietary' },
  },
  servers: [
    { url: 'http://localhost:8000/api/v1', description: 'Local development (Django runserver)' },
    { url: 'https://{host}/api/v1', description: 'Deployed API', variables: { host: { default: 'api.kedak.site', description: 'API host (proxied from the Connect domain).' } } },
  ],
  tags,
  security: [{ sessionCookie: [] }],
  paths,
  webhooks,
  components: {
    securitySchemes: {
      sessionCookie: { type: 'apiKey', in: 'cookie', name: 'access_token', description: 'HTTP-only JWT cookie set by /auth/login, /auth/signup or /auth/google (same cookie as the shop; the cookie name is the shop\'s configured one).' },
      csrfToken: { type: 'apiKey', in: 'header', name: 'X-CSRFToken', description: 'Required together with the session cookie on POST, PUT, PATCH and DELETE. Value of the CSRF cookie. Connect origin must be in CSRF_TRUSTED_ORIGINS.' },
      apiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-Api-Key', description: 'Account API key from `POST /connect/api-keys`, used by the Zapier app.' },
      applePassAuth: { type: 'apiKey', in: 'header', name: 'Authorization', description: 'Apple pass web service: `ApplePass {authenticationToken}`.' },
    },
    parameters,
    responses,
    schemas,
  },
}

const out = YAML.stringify(doc, { aliasDuplicateObjects: false, lineWidth: 0 })
fs.writeFileSync(process.argv[2], out)
// The browsable reference (/api-docs/) serves a copy from public/.
const path = require('path')
const served = path.join(__dirname, '..', '..', 'public', 'api-docs', 'openapi.yaml')
fs.mkdirSync(path.dirname(served), { recursive: true })
fs.writeFileSync(served, out)

const counts = {}
let n = 0
const ids = new Set()
for (const [p, item] of Object.entries(paths)) {
  for (const [m, o] of Object.entries(item)) {
    if (m === 'servers') continue
    n++
    counts[o.tags[0]] = (counts[o.tags[0]] || 0) + 1
    if (ids.has(o.operationId)) console.log('DUP', o.operationId)
    ids.add(o.operationId)
  }
}
console.log('operations', n, JSON.stringify(counts))
const all = {}
for (const item of Object.values(paths)) for (const [m, o] of Object.entries(item)) if (m !== 'servers') for (const t of o.tags) all[t] = (all[t] || 0) + 1
console.log('by any tag', JSON.stringify(all))
