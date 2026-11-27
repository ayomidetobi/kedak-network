const { ref, str, obj, arr, int, bool, en, filtersProps } = require('./schemas.cjs')

const paths = {}
const R = (n) => ({ $ref: `#/components/responses/${n}` })
const P = (n) => ({ $ref: `#/components/parameters/${n}` })
const json = (schema) => ({ 'application/json': { schema } })
const S = (n) => ({ $ref: `#/components/schemas/${n}` })
const ERR = {
  400: 'BadRequest',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'NotFound',
  409: 'Conflict',
  410: 'Gone',
  413: 'PayloadTooLarge',
  422: 'ValidationFailed',
  429: 'TooManyRequests',
}

const pp = (name, description, schema = { type: 'string' }) => ({
  name,
  in: 'path',
  required: true,
  description,
  schema,
})
const qp = (name, schema, description, extra = {}) => ({
  name,
  in: 'query',
  description,
  schema,
  ...extra,
})
const hp = (name, description, required = true) => ({
  name,
  in: 'header',
  required,
  description,
  schema: { type: 'string' },
})

const ID = (name = 'id', d = 'Resource id.') => pp(name, d, S('Id'))
const PROFILE = ID('id', 'Profile id.')
const SLUG = pp('slug', 'Profile slug (username).', { type: 'string' })
const CURSOR = P('Cursor')
const LIMIT = P('Limit')
const Q = qp('q', { type: 'string', maxLength: 80 }, 'Search text.')

/**
 * o: { t tag, id operationId, s summary, d description,
 *   auth: 'session' (default) | 'none' | 'apikey' | 'applepass' | 'staff',
 *   params, body {schema, mt, desc, required}, ok [[code, desc, content?, headers?]],
 *   e extra error codes, feat, perm, noCsrf, x extension map }
 */
function op(method, path, o) {
  const unsafe = method !== 'get'
  const auth = o.auth || 'session'
  const operation = { tags: [o.t, ...(o.t2 ? [o.t2] : [])], operationId: o.id, summary: o.s }
  if (o.d) operation.description = o.d
  if (o.feat) operation['x-required-feature'] = o.feat
  if (o.perm) operation['x-required-permission'] = o.perm
  if (auth === 'staff') operation['x-staff-only'] = true
  Object.assign(operation, o.x || {})
  const params = [...(o.params || [])]
  if (params.length) operation.parameters = params
  if (o.body) {
    const mt = o.body.mt || 'application/json'
    operation.requestBody = {
      required: o.body.required !== false,
      ...(o.body.desc ? { description: o.body.desc } : {}),
      content: {
        [mt]: { schema: o.body.schema, ...(o.body.example ? { example: o.body.example } : {}) },
      },
    }
  }
  if (auth === 'none') operation.security = []
  else if (auth === 'apikey') operation.security = [{ apiKeyAuth: [] }]
  else if (auth === 'applepass') operation.security = [{ applePassAuth: [] }]
  else if (auth === 'optional') operation.security = [{ sessionCookie: [] }, {}]
  else
    operation.security =
      unsafe && !o.noCsrf ? [{ sessionCookie: [], csrfToken: [] }] : [{ sessionCookie: [] }]
  const responses = {}
  for (const [code, desc, content, headers] of o.ok || [['200', 'OK']]) {
    responses[code] = {
      description: desc,
      ...(content ? { content } : {}),
      ...(headers ? { headers } : {}),
    }
  }
  const errs = new Set(o.e || [])
  if (auth === 'session' || auth === 'staff' || auth === 'apikey' || auth === 'applepass')
    errs.add(401)
  if (auth === 'session' || auth === 'staff') errs.add(403)
  if (params.some((p) => p.in === 'path')) errs.add(404)
  if (o.body && (o.body.mt || 'application/json') === 'application/json') errs.add(422)
  if (o.body && o.body.mt === 'multipart/form-data') errs.add(422)
  if (!errs.size) errs.add(400)
  for (const c of [...errs].sort()) responses[c] = R(ERR[c])
  operation.responses = responses
  paths[path] = paths[path] || {}
  paths[path][method] = operation
  return operation
}
const ok = (desc, schema, code = '200') => [[code, desc, schema ? json(schema) : undefined]]
const noContent = (desc = 'Done.') => [['204', desc]]
const pageParams = [CURSOR, LIMIT]

// ======================= Auth (existing shop endpoints) =======================
const AUTH_NOTE =
  'This endpoint already exists in the Kedak shop API; it is included so Kedak Connect clients have one contract. Connect shares accounts and cookies with the shop.'
op('post', '/auth/signup', {
  t: 'Auth',
  id: 'signUp',
  s: 'Create an account',
  d: AUTH_NOTE,
  auth: 'none',
  body: { schema: S('SignupRequest') },
  ok: [['201', 'Account created and signed in (cookies set).', json(S('Session'))]],
  e: [409, 429],
})
op('post', '/auth/login', {
  t: 'Auth',
  id: 'logIn',
  s: 'Sign in with email and password',
  d: AUTH_NOTE,
  auth: 'none',
  body: { schema: S('LoginRequest') },
  ok: [['200', 'Signed in (HTTP-only JWT cookies set).', json(S('Session'))]],
  e: [401, 429],
})
op('post', '/auth/logout', {
  t: 'Auth',
  id: 'logOut',
  s: 'Sign out',
  d: AUTH_NOTE,
  ok: noContent('Signed out; cookies cleared.'),
})
op('get', '/auth/me', {
  t: 'Auth',
  id: 'getCurrentUser',
  s: 'Get the signed-in user',
  d: AUTH_NOTE,
  ok: ok('The signed-in user.', S('User')),
})
op('post', '/auth/google', {
  t: 'Auth',
  id: 'signInWithGoogle',
  s: 'Sign in or sign up with Google',
  d:
    AUTH_NOTE +
    ' The Connect origin must be an authorised JavaScript origin of the Google OAuth client.',
  auth: 'none',
  body: { schema: S('GoogleSignInRequest') },
  ok: [
    ['200', 'Signed in (existing account).', json(S('Session'))],
    ['201', 'Account created and signed in.', json(S('Session'))],
  ],
  e: [401],
})
op('post', '/auth/password/reset', {
  t: 'Auth',
  id: 'requestPasswordReset',
  s: 'Request a password reset email',
  d:
    AUTH_NOTE +
    ' Always answers 202 so the response never reveals whether the email exists; the reset link must point at the site the request came from.',
  auth: 'none',
  body: { schema: S('PasswordResetRequest') },
  ok: [['202', 'Accepted.']],
  e: [429],
})

// ======================= Profiles =======================
const MANY = 'x-required-feature-note'
op('get', '/connect/profiles', {
  t: 'Profiles',
  id: 'listProfiles',
  s: 'List my profiles',
  d: 'Primary first, then createdAt ascending. With `slug`, returns only the caller\'s own profile with that slug (lets the public page show "Edit profile" to the owner without exposing account ids). Team admins with `profiles.edit-team` also see team members\' profiles.',
  params: [
    qp('slug', { type: 'string' }, "Owner check: only the caller's profile with this slug."),
  ],
  ok: ok('Profiles.', S('ProfileList')),
})
op('post', '/connect/profiles', {
  t: 'Profiles',
  id: 'createProfile',
  s: 'Create a profile',
  d: 'With `copyFromId` makes a deep copy that stays published like the source. A second and later profile requires `profile.multiple`; 409 `limit_reached` when the plan limit is hit. 422 `invalid` with `/label` when empty or over 30 chars.',
  body: { schema: S('ProfileCreateRequest') },
  feat: 'profile.multiple',
  ok: ok('Created.', S('Profile'), '201'),
  e: [409],
  x: {
    [MANY]:
      'Only enforced when the account already has a profile; the first profile is free on every plan.',
  },
})
op('get', '/connect/profiles/slug-availability', {
  t: 'Profiles',
  t2: 'Privacy',
  id: 'checkSlugAvailability',
  s: 'Check username availability',
  d: 'Called debounced (350 ms) while typing; respond in under 100 ms. Throttled to 30/min per user.',
  params: [
    qp('slug', { type: 'string' }, 'Slug to check.', { required: true }),
    qp('profileId', S('Id'), 'The profile being edited (its own slug is reported as available).'),
  ],
  ok: ok('Availability.', S('SlugAvailability')),
  e: [429],
})
op('get', '/connect/profiles/{id}', {
  t: 'Profiles',
  id: 'getProfile',
  s: 'Get a profile',
  params: [PROFILE],
  ok: ok('The profile.', S('Profile')),
})
op('patch', '/connect/profiles/{id}', {
  t: 'Profiles',
  t2: 'Privacy',
  id: 'updateProfile',
  s: 'Update a profile (any subset)',
  d: 'Also the endpoint for privacy settings: `discoverable`, `isPublished` and `slug`. Errors are one pointer per field (`/fullName`, `/slug`, `/socialLinks/{id}`, ...). `slug` errors: 422 `invalid_slug`, 409 `slug_taken`. Changing a slug frees the old one and keeps it as a redirect for 90 days (30 in the Profiles section; the Sharing section is the more specific one). Image URLs must be uploads the user owns. Gated fields are listed in `x-required-feature-by-field`.',
  params: [PROFILE],
  body: { schema: S('ProfileInput') },
  ok: ok('The updated profile.', S('Profile')),
  e: [409],
  x: {
    'x-required-feature-by-field': {
      branding: 'profile.custom-branding',
      'gallery, videos': 'profile.media',
      files: 'profile.files',
      companyProfile: 'profile.company',
      'leadCapture.enabled': 'connections.lead-capture',
      discoverable: 'connections.discovery',
    },
  },
})
op('delete', '/connect/profiles/{id}', {
  t: 'Profiles',
  id: 'deleteProfile',
  s: 'Delete a profile',
  d: '409 `last_profile` when it is the only profile; deleting the primary promotes another.',
  params: [PROFILE],
  ok: noContent(),
  e: [409],
})
op('post', '/connect/profiles/{id}/primary', {
  t: 'Profiles',
  id: 'makePrimaryProfile',
  s: 'Make a profile primary',
  params: [PROFILE],
  ok: ok('All profiles, primary first.', S('ProfileList')),
})
op('post', '/connect/profiles/{id}/duplicate', {
  t: 'Profiles',
  id: 'duplicateProfile',
  s: 'Duplicate a profile',
  d: 'Deep copy with new ids for links and media, label "{label} copy", `isPrimary: false`, `isPublished: false`, a fresh unique slug.',
  params: [PROFILE],
  body: { schema: S('ProfileDuplicateRequest'), required: false },
  feat: 'profile.multiple',
  ok: ok('Created.', S('Profile'), '201'),
  e: [409],
})

// ======================= Uploads =======================
op('post', '/connect/uploads', {
  t: 'Uploads',
  id: 'uploadFile',
  s: 'Upload an image or file',
  d: 'Per purpose: images PNG/JPEG/WebP/GIF up to 5 MB, re-encoded to WebP and resized (photo 480 px, logo 320 px, cover 1200 px, gallery 1000 px longest side, plus a 2x variant), EXIF stripped. Files up to 10 MB, virus-scanned before the URL is served; executables blocked. `signature` images (photo 160x160, logo max 240 wide, PNG/JPEG) are served from a public cacheable https URL. Uploads not referenced by a profile within 24 h are deleted. Purpose gating is in `x-required-feature-by-purpose`.',
  body: { schema: S('UploadRequest'), mt: 'multipart/form-data' },
  ok: ok('Stored.', S('UploadResult'), '201'),
  e: [413, 429],
  x: {
    'x-required-feature-by-purpose': {
      cover: 'profile.custom-branding',
      logo: 'profile.custom-branding',
      gallery: 'profile.media',
      file: 'profile.files',
      'company-logo': 'profile.company',
      signature: 'sharing.email-signature',
      'card-background': 'sharing.print-card',
    },
  },
})

// ======================= Public =======================
const PUB_ERR = [429]
op('get', '/connect/public/profiles/{slug}', {
  t: 'Public',
  id: 'getPublicProfile',
  s: 'Get a public profile',
  d: 'Never requires login and works for signed-in and signed-out visitors, independent of `discoverable`. 404 when the slug does not exist or the profile is unpublished. Throttled per IP. Cache briefly.',
  auth: 'none',
  params: [SLUG],
  ok: ok('Public subset of the profile.', S('PublicProfile')),
  e: PUB_ERR,
})
op('post', '/connect/public/profiles/{slug}/events', {
  t: 'Public',
  id: 'recordProfileEvent',
  s: 'Record a profile event',
  d: 'Sent by the public page; not sent when the owner views their own profile. Dedupe views per visitor per profile (30 minutes), throttle per IP, ignore bots, drop unknown `linkId`. Stored events also get country (IPinfo, from the trusted client IP), device/OS/browser families (from the User-Agent) and the cleaned UTM/referrer values; the IP and raw User-Agent are never stored. Superseded by `POST /connect/public/events` per the Connections section; both are kept.',
  auth: 'none',
  params: [SLUG],
  body: { schema: S('PublicEventRequest') },
  ok: [['202', 'Accepted.']],
  e: PUB_ERR,
})
op('post', '/connect/public/events', {
  t: 'Public',
  id: 'recordPublicEvent',
  s: 'Record a public event (slug in body)',
  d: 'Same behaviour as the per-profile events endpoint; the more specific Connections section proposes this form. Unknown slug or unpublished profile returns 404.',
  auth: 'none',
  body: { schema: S('PublicEventWithSlugRequest') },
  ok: [['202', 'Accepted.']],
  e: [404, 429],
})
op('post', '/connect/public/profiles/{slug}/leads', {
  t: 'Public',
  id: 'submitLead',
  s: 'Submit details from a profile',
  d: 'Only when the profile `leadCapture.enabled` (409 `disabled` otherwise). Rejects fields the owner did not enable. Throttled per IP and per profile with a spam check. Notifies the owner.',
  auth: 'none',
  params: [SLUG],
  body: { schema: S('LeadSubmission') },
  feat: 'connections.lead-capture',
  ok: [['201', 'Received.']],
  e: [409, 429],
})
op('get', '/connect/public/profiles/{slug}/team', {
  t: 'Public',
  id: 'getPublicTeam',
  s: 'Public team directory of a profile',
  d: 'Only when the profile has `showTeam: true` and the owner belongs to a team; only active members; never emails, roles or stats. 404 otherwise. Cache 60 s.',
  auth: 'none',
  params: [SLUG],
  ok: ok('Team name and active members.', S('PublicTeam')),
  e: PUB_ERR,
})
op('get', '/connect/public/profiles/{slug}/files/{fileId}', {
  t: 'Public',
  id: 'downloadProfileFile',
  s: 'Download a profile file',
  d: 'Counted and revocable download. Responds with the bytes (`Content-Disposition: attachment; filename="..."`) or a 302 to a short-lived signed URL.',
  auth: 'none',
  params: [SLUG, ID('fileId', 'File id on the profile.')],
  ok: [
    [
      '200',
      'The file.',
      { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } },
      {
        'Content-Disposition': {
          schema: { type: 'string' },
          description: 'attachment; filename="..."',
        },
      },
    ],
    [
      '302',
      'Redirect to a signed URL.',
      undefined,
      { Location: { schema: { type: 'string', format: 'uri' } } },
    ],
  ],
  e: PUB_ERR,
})

// ======================= Contacts =======================
const contactFilterParams = [
  Q,
  qp('tagIds', { type: 'array', items: S('Id') }, 'Only contacts with any of these tags.', {
    style: 'form',
    explode: false,
  }),
  qp('source', S('ContactSource'), 'Contact source.'),
  qp('favourites', { type: 'boolean' }, 'Only favourites.'),
  qp(
    'sort',
    { type: 'string', enum: ['recent', 'name', 'company'], default: 'recent' },
    'Sort order.',
  ),
]
op('get', '/connect/contacts', {
  t: 'Contacts',
  id: 'listContacts',
  s: 'List contacts',
  d: 'Owner-scoped. 403 `limit_reached` is never returned here; the contact limit applies on create.',
  params: [...contactFilterParams, ...pageParams],
  ok: ok('Page of contacts.', S('ContactPage')),
})
op('post', '/connect/contacts', {
  t: 'Contacts',
  id: 'createContact',
  s: 'Create a contact',
  d: '409 `limit_reached` when the plan contact limit is hit. `fullName` >= 2 chars, email format, website https://.',
  body: { schema: S('ContactCreateRequest') },
  ok: ok('Created.', S('Contact'), '201'),
  e: [409],
})
op('get', '/connect/contacts/export.csv', {
  t: 'Contacts',
  id: 'exportContactsCsv',
  s: 'Export contacts as CSV',
  d: 'Same filters and sort as the list. Columns: Name, Email, Phone, Company, Job title, Website, Location, Tags (joined with "; "), Source, Favourite (yes/no), Created (ISO 8601). UTF-8 with BOM, RFC 4180 quoting, formula-injection guard (cells starting with `=`, `@`, or `+`/`-` followed by a non-digit are prefixed with an apostrophe). Up to 5,000 rows; larger returns 409 `export_too_large` pointing to the async job. Team contacts use the team export endpoint.',
  params: contactFilterParams,
  feat: 'connections.import-export',
  ok: [
    [
      '200',
      'CSV stream.',
      { 'text/csv': { schema: { type: 'string' } } },
      {
        'Content-Disposition': {
          schema: { type: 'string' },
          description: 'attachment; filename="contacts.csv"',
        },
      },
    ],
  ],
  e: [409, 429],
})
op('post', '/connect/contacts/exports', {
  t: 'Contacts',
  id: 'startContactsExport',
  s: 'Start a large contacts export',
  d: 'Queued job writes the CSV to private storage and emails a signed link that expires (proposed 24 h).',
  body: { schema: S('ContactExportFilters'), required: false },
  feat: 'connections.import-export',
  ok: ok('Queued.', S('ContactExportJob'), '202'),
  e: [429],
})
op('get', '/connect/contacts/exports/{id}', {
  t: 'Contacts',
  id: 'getContactsExport',
  s: 'Get an export job',
  params: [ID('id', 'Export job id.')],
  feat: 'connections.import-export',
  ok: ok('Job status.', S('ContactExportJob')),
})
op('post', '/connect/contacts/import/preview', {
  t: 'Contacts',
  id: 'previewContactsImport',
  s: 'Preview a CSV import',
  d: 'Parses, maps headers (name/full name, email/e-mail, phone/mobile, company/organisation/organization, job title/title/position, website/url, location/city, tags/labels), validates each row and flags duplicates by email. Writes nothing. 422 `file_too_large` (2 MB), `too_many_rows` (1,000), `not_csv`.',
  body: { schema: S('ContactImportPreviewRequest'), mt: 'multipart/form-data' },
  feat: 'connections.import-export',
  ok: ok('Preview.', S('ContactImportPreview')),
  e: [413],
})
op('post', '/connect/contacts/import', {
  t: 'Contacts',
  id: 'importContacts',
  s: 'Import contacts',
  d: 'Re-validates and creates contacts (source `import`) and missing tags in one transaction; duplicates by email and rows with errors are skipped. Throttled (10 imports/hour/user). Audited as one entry.',
  body: { schema: S('ContactImportRequest') },
  feat: 'connections.import-export',
  ok: ok('Result.', S('ContactImportResult')),
  e: [409, 429],
})
op('post', '/connect/contacts/bulk-tags', {
  t: 'Contacts',
  id: 'bulkTagContacts',
  s: 'Add and remove tags on many contacts',
  d: 'Max 500 ids (422 `too_many_ids`); unknown tag ids 422. Ids the user does not own are silently ignored; `updated` is what actually changed.',
  body: { schema: S('BulkTagsRequest') },
  feat: 'connections.tags-notes',
  ok: ok('Result.', S('BulkTagsResult')),
})
op('post', '/connect/contacts/bulk-delete', {
  t: 'Contacts',
  id: 'bulkDeleteContacts',
  s: 'Delete many contacts',
  d: 'Max 500 ids (422 `too_many_ids`). Deletes their notes too. Ids the user does not own are silently ignored.',
  body: { schema: S('BulkDeleteRequest') },
  ok: ok('Result.', S('BulkDeleteResult')),
})
op('get', '/connect/contacts/{id}', {
  t: 'Contacts',
  id: 'getContact',
  s: 'Get a contact',
  params: [ID('id', 'Contact id.')],
  ok: ok('The contact.', S('Contact')),
})
op('patch', '/connect/contacts/{id}', {
  t: 'Contacts',
  id: 'updateContact',
  s: 'Update a contact',
  params: [ID('id', 'Contact id.')],
  body: { schema: S('ContactInput') },
  ok: ok('The updated contact.', S('Contact')),
})
op('delete', '/connect/contacts/{id}', {
  t: 'Contacts',
  id: 'deleteContact',
  s: 'Delete a contact',
  params: [ID('id', 'Contact id.')],
  ok: noContent(),
})
op('post', '/connect/contacts/{id}/notes', {
  t: 'Contacts',
  id: 'addContactNote',
  s: 'Add a private note',
  d: 'Notes are private to the owner (never exposed to team members unless shared explicitly).',
  params: [ID('id', 'Contact id.')],
  body: { schema: S('ContactNoteInput') },
  feat: 'connections.tags-notes',
  ok: ok('The contact with the note.', S('Contact'), '201'),
})
op('delete', '/connect/contacts/{id}/notes/{noteId}', {
  t: 'Contacts',
  id: 'deleteContactNote',
  s: 'Delete a note',
  params: [ID('id', 'Contact id.'), ID('noteId', 'Note id.')],
  feat: 'connections.tags-notes',
  ok: ok('The contact without the note.', S('Contact')),
})

// ======================= Tags =======================
op('get', '/connect/tags', {
  t: 'Tags',
  id: 'listTags',
  s: 'List tags',
  params: [
    qp(
      'withCounts',
      { type: 'boolean', default: false },
      'Include `contactCount` (one grouped query).',
    ),
  ],
  feat: 'connections.tags-notes',
  ok: ok('Tags.', S('TagList')),
})
op('post', '/connect/tags', {
  t: 'Tags',
  id: 'createTag',
  s: 'Create a tag',
  d: '409 `duplicate` when the name exists.',
  body: { schema: S('TagInput') },
  feat: 'connections.tags-notes',
  ok: ok('Created.', S('Tag'), '201'),
  e: [409],
})
op('patch', '/connect/tags/{id}', {
  t: 'Tags',
  id: 'updateTag',
  s: 'Update a tag',
  d: '409 `duplicate` when the name exists.',
  params: [ID('id', 'Tag id.')],
  body: { schema: S('TagUpdate') },
  feat: 'connections.tags-notes',
  ok: ok('The updated tag.', S('Tag')),
  e: [409],
})
op('delete', '/connect/tags/{id}', {
  t: 'Tags',
  id: 'deleteTag',
  s: 'Delete a tag',
  d: 'Removed from all contacts.',
  params: [ID('id', 'Tag id.')],
  feat: 'connections.tags-notes',
  ok: noContent(),
})

// ======================= Leads =======================
const leadFilters = [
  Q,
  qp('status', S('LeadStatus'), 'Lead status.'),
  qp('profileId', S('Id'), 'Only leads from this profile.'),
]
op('get', '/connect/leads', {
  t: 'Leads',
  id: 'listLeads',
  s: 'List leads',
  params: [...leadFilters, ...pageParams],
  feat: 'connections.lead-capture',
  ok: ok('Page of leads.', S('LeadPage')),
})
op('get', '/connect/leads/counts', {
  t: 'Leads',
  id: 'getLeadCounts',
  s: 'Lead counts by status',
  d: 'Same `q` and `profileId` filter as the list (no `status`).',
  params: [Q, qp('profileId', S('Id'), 'Only leads from this profile.')],
  feat: 'connections.lead-capture',
  ok: ok('Counts.', S('LeadCounts')),
})
op('get', '/connect/leads/{id}', {
  t: 'Leads',
  id: 'getLead',
  s: 'Get a lead',
  params: [ID('id', 'Lead id.')],
  feat: 'connections.lead-capture',
  ok: ok('The lead.', S('Lead')),
})
op('patch', '/connect/leads/{id}', {
  t: 'Leads',
  id: 'updateLeadStatus',
  s: 'Update lead status',
  params: [ID('id', 'Lead id.')],
  body: { schema: S('LeadStatusUpdate') },
  feat: 'connections.lead-capture',
  ok: ok('The updated lead.', S('Lead')),
})
op('delete', '/connect/leads/{id}', {
  t: 'Leads',
  id: 'deleteLead',
  s: 'Delete a lead',
  params: [ID('id', 'Lead id.')],
  feat: 'connections.lead-capture',
  ok: noContent(),
})
op('post', '/connect/leads/{id}/convert', {
  t: 'Leads',
  id: 'convertLead',
  s: 'Save a lead to contacts',
  d: 'Creates a contact (source `lead-form`) and sets `contactId` and status `converted`.',
  params: [ID('id', 'Lead id.')],
  feat: 'connections.lead-capture',
  ok: ok('The lead with `contactId`.', S('Lead')),
  e: [409],
})

// ======================= Discovery & Privacy =======================
const DISC = 'connections.discovery'
const dirFilters = [
  qp('industry', { type: 'string' }, 'Exact industry.'),
  qp('location', { type: 'string' }, 'Country (matches the end of the location).'),
  qp('company', { type: 'string' }, 'Exact company.'),
]
op('get', '/connect/directory/search', {
  t: 'Discovery',
  id: 'searchPeople',
  s: 'Search people',
  d: "Only profiles that are published AND discoverable, filtered in the query. `q` 1-80 chars across name, job title, company, industry, location (accent-insensitive partial matching). Ranking: name 6, job title or company 4, industry or location 2, +1 at word start; ties alphabetical; the caller's own profiles last. Max page depth 20 (422 `too_deep`). Throttled: 60/min and 1,000/day per user, 120/min per IP.",
  params: [
    qp('q', { type: 'string', minLength: 1, maxLength: 80 }, 'Search text.'),
    ...dirFilters,
    qp('limit', { type: 'integer', minimum: 1, maximum: 50, default: 24 }, 'Page size (1-50).'),
    CURSOR,
  ],
  feat: DISC,
  ok: ok('Results.', S('DirectoryPage')),
  e: [429],
})
op('get', '/connect/directory/facets', {
  t: 'Discovery',
  id: 'getDirectoryFacets',
  s: 'Filter options and popular industries',
  d: 'Built from searchable profiles only; values with fewer than 2 people are hidden when the directory is large. With `counts=industries` returns `{ industries: [{ industry, count }] }` (popular industries) instead of the plain facet lists. Cached 5 minutes.',
  params: [
    qp('counts', { type: 'string', enum: ['industries'] }, 'Return industry counts.'),
    qp('limit', { type: 'integer', minimum: 1, maximum: 50 }, 'Max popular industries (e.g. 6).'),
  ],
  feat: DISC,
  ok: ok('Facets.', { oneOf: [S('DirectoryFacets'), S('PopularIndustries')] }),
  e: [429],
})
op('get', '/connect/directory/suggestions', {
  t: 'Discovery',
  id: 'getDirectorySuggestions',
  s: 'Suggested people',
  d: "Searchable profiles sharing the caller's primary-profile industry (+2) or city (+1), then alphabetical. Excludes the caller, existing contacts and blocked profiles. Empty list when the caller has no industry or city. 30/min per user.",
  params: [qp('limit', { type: 'integer', minimum: 1, maximum: 20, default: 6 }, 'Max results.')],
  feat: DISC,
  ok: ok('Suggestions.', S('DirectorySuggestions')),
  e: [429],
})
op('get', '/connect/directory/saved', {
  t: 'Discovery',
  id: 'listSavedPeople',
  s: 'Which slugs are already contacts',
  params: [
    qp('slugs', { type: 'array', items: { type: 'string' } }, 'Comma-separated slugs.', {
      required: true,
      style: 'form',
      explode: false,
    }),
  ],
  feat: DISC,
  ok: ok('Saved slugs.', S('DirectorySaved')),
})
op('post', '/connect/directory/{slug}/save', {
  t: 'Discovery',
  id: 'savePersonToContacts',
  s: 'Save a discovered person to contacts',
  d: 'Copies public card fields into a new contact (source `manual`). 409 `already_saved`; 422 `own_profile`. The saved person is not notified. 100/day per user.',
  params: [SLUG],
  body: { schema: S('DirectorySaveRequest'), required: false },
  feat: DISC,
  ok: ok('Created.', S('Contact'), '201'),
  e: [409, 429],
})

// ======================= Analytics =======================
op('get', '/connect/analytics', {
  t: 'Analytics',
  id: 'getAnalytics',
  s: 'Networking analytics',
  d: "Reads rollups (plus today's raw events). `7d` needs `analytics.basic`; `30d`, `90d`, `12m`, link engagement and sources need `analytics.advanced`. Buckets: 7d/30d daily, 90d weekly (13), 12m monthly (12); empty buckets return 0. `profileId` omitted = all of the user's profiles.",
  params: [
    qp('range', S('AnalyticsRange'), 'Time range.', { required: true }),
    qp('profileId', S('Id'), 'One profile.'),
  ],
  feat: 'analytics.basic',
  x: {
    'x-required-feature-by-range': {
      '7d': 'analytics.basic',
      '30d, 90d, 12m': 'analytics.advanced',
    },
  },
  ok: ok('Analytics.', S('NetworkingAnalytics')),
})
op('post', '/connect/attribution', {
  t: 'Analytics',
  id: 'recordSignupAttribution',
  s: 'Record how a new account found Kedak Connect',
  d: 'Sent once right after a successful sign-up (email or Google) with the first-touch values the site kept in localStorage. First write wins (idempotent); accounts created more than 24 hours ago are ignored (`recorded: false`), so a Google sign-in of an existing account changes nothing. Throttled per user (10/hour). Aggregate use only (ops Audience page, account detail).',
  body: { schema: S('AttributionRequest') },
  ok: ok('Accepted.', S('AttributionResult')),
  e: [401, 422, 429],
})

// ======================= Integrations =======================
const INT = 'connections.integrations'
const intId = pp('id', 'Integration id.', S('IntegrationId'))
op('get', '/connect/integrations', {
  t: 'Integrations',
  id: 'listIntegrations',
  s: 'List integrations',
  d: "Catalogue merged with the user's connection state. Secrets are never returned.",
  feat: INT,
  ok: ok('Integrations.', S('IntegrationList')),
})
op('post', '/connect/api-keys', {
  t: 'Integrations',
  id: 'createApiKey',
  s: 'Create or rotate an API key',
  d: 'For Zapier. Stores only the hash; rotating revokes the old key. The key is shown once.',
  body: { schema: S('ApiKeyRequest') },
  feat: INT,
  ok: ok('Created.', S('ApiKeyCreated'), '201'),
})
op('patch', '/connect/integrations/webhooks', {
  t: 'Integrations',
  id: 'configureWebhooks',
  s: 'Configure the webhook integration',
  d: '`url` must be https and must not resolve to a private, loopback or link-local address (checked at save and every delivery). The first save generates the signing secret.',
  body: { schema: S('WebhookConfigRequest') },
  feat: INT,
  ok: ok('The integration.', S('Integration')),
})
op('post', '/connect/integrations/webhooks/secret', {
  t: 'Integrations',
  id: 'rotateWebhookSecret',
  s: 'Rotate the webhook signing secret',
  d: 'The new secret replaces the old one and is shown once.',
  feat: INT,
  ok: ok('New secret.', S('WebhookSecret')),
})
op('get', '/connect/integrations/webhooks/deliveries', {
  t: 'Integrations',
  id: 'listWebhookDeliveries',
  s: 'Webhook delivery log',
  d: 'Last 30 days.',
  params: pageParams,
  feat: INT,
  ok: ok('Deliveries.', S('WebhookDeliveryPage')),
})
op('post', '/connect/integrations/webhooks/test', {
  t: 'Integrations',
  id: 'testWebhook',
  s: 'Send a ping to the webhook',
  d: 'Sends a `ping` event (see the `ping` webhook). Throttled.',
  feat: INT,
  ok: ok('Result.', S('IntegrationTestResult')),
  e: [429],
})
op('get', '/connect/integrations/{id}', {
  t: 'Integrations',
  id: 'getIntegration',
  s: 'Get an integration',
  d: 'Includes `lastError` when `status` is `error`.',
  params: [intId],
  feat: INT,
  ok: ok('The integration.', S('Integration')),
})
op('patch', '/connect/integrations/{id}', {
  t: 'Integrations',
  id: 'saveIntegrationConfig',
  s: 'Save integration config',
  d: 'Validates per-provider config keys; 422 with field pointers (e.g. Salesforce `instanceUrl` must be https).',
  params: [intId],
  body: { schema: S('IntegrationConfigRequest') },
  feat: INT,
  ok: ok('The integration.', S('Integration')),
})
op('post', '/connect/integrations/{id}/connect', {
  t: 'Integrations',
  id: 'connectIntegration',
  s: 'Connect an integration',
  d: 'OAuth providers return `authorizeUrl` (signed single-use `state` + PKCE); scopes: HubSpot crm.objects.contacts.read/write; Salesforce api, refresh_token; Google contacts; Microsoft Contacts.ReadWrite, offline_access. 409 `planned` for planned integrations (Zapier).',
  params: [intId],
  feat: INT,
  ok: ok('Authorize URL or the integration.', S('IntegrationConnectResult')),
  e: [409],
})
op('get', '/connect/integrations/{id}/callback', {
  t: 'Integrations',
  id: 'integrationOAuthCallback',
  s: 'OAuth callback',
  d: 'Verifies `state`/PKCE, exchanges the code and stores tokens encrypted. Redirects to `/app/integrations/{id}`; errors redirect with `?error=`.',
  params: [
    intId,
    qp('code', { type: 'string' }, 'Authorization code.'),
    qp('state', { type: 'string' }, 'Signed state.', { required: true }),
    qp('error', { type: 'string' }, 'Provider error.'),
  ],
  feat: INT,
  ok: [['302', 'Redirect to the app.', undefined, { Location: { schema: { type: 'string' } } }]],
  e: [400],
})
op('post', '/connect/integrations/{id}/test', {
  t: 'Integrations',
  id: 'testIntegration',
  s: 'Test an integration',
  d: 'Calls a cheap provider endpoint (or sends a webhook ping). Throttled.',
  params: [intId],
  feat: INT,
  ok: ok('Result.', S('IntegrationTestResult')),
  e: [429],
})
op('delete', '/connect/integrations/{id}/connection', {
  t: 'Integrations',
  id: 'disconnectIntegration',
  s: 'Disconnect an integration',
  d: 'Revokes and deletes tokens, stops sync; config is kept.',
  params: [intId],
  feat: INT,
  ok: ok('Integration with status `not-connected`.', S('Integration')),
})
const Z = { t: 'Integrations', auth: 'apikey', feat: INT }
op('get', '/connect/zapier/me', {
  ...Z,
  id: 'zapierMe',
  s: 'Zapier auth test',
  ok: ok('Account.', S('ZapierMe')),
})
op('post', '/connect/zapier/hooks', {
  ...Z,
  id: 'zapierSubscribeHook',
  s: 'Zapier: subscribe a REST hook',
  d: 'Same SSRF guard as webhooks.',
  body: { schema: S('ZapierHookRequest') },
  ok: ok('Created.', S('ZapierHook'), '201'),
})
op('delete', '/connect/zapier/hooks/{id}', {
  ...Z,
  id: 'zapierUnsubscribeHook',
  s: 'Zapier: unsubscribe a REST hook',
  params: [ID('id', 'Hook id.')],
  ok: noContent(),
})
op('get', '/connect/zapier/poll/leads', {
  ...Z,
  id: 'zapierPollLeads',
  s: 'Zapier: poll leads',
  d: 'Newest first; ids used by Zapier for dedupe.',
  ok: ok('Leads.', arr(S('Lead'))),
})
op('get', '/connect/zapier/poll/contacts', {
  ...Z,
  id: 'zapierPollContacts',
  s: 'Zapier: poll contacts',
  d: 'Newest first.',
  ok: ok('Contacts.', arr(S('Contact'))),
})
op('post', '/connect/zapier/actions/contacts', {
  ...Z,
  id: 'zapierCreateContact',
  s: 'Zapier action: create contact',
  d: 'Same validation and dedupe-by-email as contacts; source `manual`.',
  body: { schema: S('ContactCreateRequest') },
  ok: ok('Created.', S('Contact'), '201'),
  e: [409],
})

// ======================= Sharing =======================
op('get', '/connect/profiles/{id}/share-settings', {
  t: 'Sharing',
  id: 'getShareSettings',
  s: 'Get share settings',
  d: 'QR style, email signature and virtual background in one round trip, defaults filled in.',
  params: [PROFILE],
  ok: ok('Settings.', S('ShareSettings')),
})
op('patch', '/connect/profiles/{id}/share-settings', {
  t: 'Sharing',
  id: 'updateShareSettings',
  s: 'Save share settings (any subset)',
  d: 'The service TODO mentions PUT; the Sharing requirements section specifies PATCH with any of `qr`, `signature`, `background`, so PATCH is used. QR: `customColour` #rrggbb, `size` in 512/1024/2048, `showMark` forces `errorCorrection: H`. Signature: name >= 2 chars, email format, accent #rrggbb, button text when the profile link is on. 422 pointers such as `/qr/customColour`, `/signature/fields/fullName`.',
  params: [PROFILE],
  body: { schema: S('ShareSettingsUpdate') },
  ok: ok('Updated settings.', S('ShareSettings')),
  x: {
    'x-required-feature-by-field': {
      qr: 'sharing.qr-styling',
      signature: 'sharing.email-signature',
      background: 'sharing.backgrounds',
    },
  },
})
op('get', '/connect/profiles/{id}/qr', {
  t: 'Sharing',
  id: 'renderProfileQr',
  s: 'Render the profile QR code (optional)',
  d: 'Server-side rendering for print shops and team bulk export. Encodes `https://{connect-domain}/@{slug}?src=qr`, quiet zone 4, optional Kedak mark.',
  params: [
    PROFILE,
    qp('format', { type: 'string', enum: ['png', 'svg'], default: 'png' }, 'Image format.'),
    qp('src', S('ShareSource'), 'Source tag in the encoded URL (default qr).'),
    qp('size', { type: 'integer', enum: [512, 1024, 2048] }, 'PNG size in pixels.'),
  ],
  feat: 'sharing.qr-styling',
  ok: [
    [
      '200',
      'The QR image.',
      {
        'image/png': { schema: { type: 'string', format: 'binary' } },
        'image/svg+xml': { schema: { type: 'string' } },
      },
    ],
  ],
})
op('post', '/connect/profiles/{id}/backgrounds/render', {
  t: 'Sharing',
  id: 'renderBackground',
  s: 'Render a virtual background (optional)',
  d: '1920x1080 PNG using the same templates as the browser; for team bulk downloads. Images must be CORS-enabled so browser canvas export is not tainted.',
  params: [PROFILE],
  body: { schema: S('BackgroundSettings') },
  feat: 'sharing.backgrounds',
  ok: [['200', 'The PNG.', { 'image/png': { schema: { type: 'string', format: 'binary' } } }]],
})

// Business card designer (Pro and Team). The PDF/PNG is generated in the browser.
const PC = 'sharing.print-card'
op('get', '/connect/profiles/{id}/print-card', {
  t: 'Sharing',
  id: 'getPrintCard',
  s: 'Get the business card design',
  d: "The profile's print card design (null until first saved) and this month's download quota. Owner only (404 for anyone else).",
  params: [PROFILE],
  feat: PC,
  ok: ok('Design and quota.', S('PrintCard')),
  e: [429],
})
op('put', '/connect/profiles/{id}/print-card', {
  t: 'Sharing',
  id: 'savePrintCard',
  s: 'Save the business card design',
  d: "Autosaved by the designer (debounced 1 s). Validated completely: unknown keys, enums, #rrggbb colours, QR contrast (dark darker than light, at least 3:1), overrides up to 120 chars on one line, background `uploadId`s that are the caller's own `card-background` uploads, at most 16 KB. 422 pointers such as `/design/front/qr/dark`. Not audited (autosave).",
  params: [PROFILE],
  body: { schema: S('PrintCardSave') },
  feat: PC,
  ok: ok('Saved design.', S('PrintCardSaved')),
  e: [429],
})
op('post', '/connect/profiles/{id}/print-card/downloads', {
  t: 'Sharing',
  id: 'recordPrintCardDownload',
  s: 'Count one print-ready download',
  d: 'Call before generating the file. Counts against `printCardDownloads` for the current calendar month (UTC): Free 0, Pro 30, Team 30 per member. The user row is locked while counting so parallel clicks cannot exceed the limit. 409 `limit_reached` with `limit: printCardDownloads`, `limitValue` and `requiredPlan` (null when no plan raises it). One download covers either format.',
  params: [PROFILE],
  body: { schema: S('PrintCardDownloadRequest') },
  feat: PC,
  ok: ok('Quota after this download.', S('PrintCardQuota'), '201'),
  e: [409, 429],
})
op('get', '/connect/print-card/quota', {
  t: 'Sharing',
  id: 'getPrintCardQuota',
  s: 'Business card download quota',
  d: 'Downloads used and left this calendar month (UTC).',
  feat: PC,
  ok: ok('Quota.', S('PrintCardQuota')),
  e: [429],
})

// ======================= Wallet =======================
op('post', '/connect/profiles/{id}/wallet/apple', {
  t: 'Wallet',
  id: 'createApplePass',
  s: 'Build an Apple Wallet pass',
  d: 'Generic-style signed `.pkpass` (QR barcode with `?src=wallet`). Throttled per user. Never returns a fake pass.',
  params: [PROFILE],
  feat: 'sharing.wallet',
  ok: [
    [
      '200',
      'The pass.',
      { 'application/vnd.apple.pkpass': { schema: { type: 'string', format: 'binary' } } },
      {
        'Content-Disposition': {
          schema: { type: 'string' },
          description: 'attachment; filename=kedak-{slug}.pkpass',
        },
      },
    ],
  ],
  e: [429],
})
op('post', '/connect/profiles/{id}/wallet/google', {
  t: 'Wallet',
  id: 'createGoogleWalletPass',
  s: 'Create a Google Wallet pass',
  d: 'Ensures the Generic class and object exist and returns a signed save link.',
  params: [PROFILE],
  feat: 'sharing.wallet',
  ok: ok('Save link.', S('GoogleWalletPass')),
  e: [429],
})
const AW = '/connect/wallet/apple/v1'
const dev = pp('deviceId', 'Device library identifier.')
const ptid = pp('passTypeId', 'Pass type identifier.')
const ser = pp('serial', 'Pass serial number (profile id).')
const awOpts = {
  t: 'Wallet',
  auth: 'applepass',
  d: 'Apple pass web service. Authenticated with `Authorization: ApplePass {authenticationToken}`. Optional for v1: passes work without updates.',
}
op('post', `${AW}/devices/{deviceId}/registrations/{passTypeId}/{serial}`, {
  ...awOpts,
  id: 'registerApplePassDevice',
  s: 'Register a device for pass updates',
  params: [dev, ptid, ser],
  body: { schema: S('ApplePassRegistration') },
  ok: [
    ['201', 'Registered.'],
    ['200', 'Already registered.'],
  ],
})
op('delete', `${AW}/devices/{deviceId}/registrations/{passTypeId}/{serial}`, {
  ...awOpts,
  id: 'unregisterApplePassDevice',
  s: 'Unregister a device',
  params: [dev, ptid, ser],
  ok: [['200', 'Unregistered.']],
})
op('get', `${AW}/devices/{deviceId}/registrations/{passTypeId}`, {
  ...awOpts,
  id: 'listApplePassSerials',
  s: 'Passes updated since a tag',
  params: [dev, ptid, qp('passesUpdatedSince', { type: 'string' }, 'Previous `lastUpdated` tag.')],
  ok: [
    ['200', 'Serial numbers.', json(S('ApplePassSerials'))],
    ['204', 'No matching passes.'],
  ],
})
op('get', `${AW}/passes/{passTypeId}/{serial}`, {
  ...awOpts,
  id: 'getLatestApplePass',
  s: 'Get the latest version of a pass',
  params: [ptid, ser],
  ok: [
    [
      '200',
      'The pass.',
      { 'application/vnd.apple.pkpass': { schema: { type: 'string', format: 'binary' } } },
    ],
    ['304', 'Not modified.'],
  ],
})
op('post', `${AW}/log`, {
  ...awOpts,
  id: 'logApplePassErrors',
  s: 'Receive Apple pass log messages',
  body: { schema: S('ApplePassLog') },
  ok: [['200', 'Logged.']],
})

// ======================= Cards =======================
const CARD = pp('id', 'Card id.', S('Id'))
const SHARE = 'sharing.nfc-cards'
op('get', '/connect/cards', {
  t: 'Cards',
  id: 'listCards',
  s: 'List my cards',
  d: 'Cards owned by the account (and team cards for callers with `cards.manage`).',
  params: [qp('status', S('CardStatus'), 'Status filter.'), ...pageParams],
  feat: SHARE,
  ok: ok('Page of cards.', S('NfcCardPage')),
})
op('post', '/connect/cards', {
  t: 'Cards',
  id: 'registerCard',
  s: 'Claim a card (activation code or tap)',
  d: 'Send exactly one proof of possession: `activationCode` (printed on the packaging; case, spaces and dashes ignored) or `tapToken` (from the card URL /c/{token}, after tapping it while signed in). Only unclaimed cards (no owner, not lost/deactivated) can be claimed; a success clears the single-use activation code either way. The serial is never accepted. Unknown, used and not-claimable values all give the same 422 `card_not_ready` ("This code doesn\'t match a card ready to register." / pointer `/activationCode` or `/tapToken`). Failed attempts: 10 per hour per user and 30 per IP, then 429. Audit `card.claimed` (method tap|code).',
  body: { schema: S('CardRegisterRequest') },
  feat: SHARE,
  ok: ok('Claimed.', S('NfcCard'), '201'),
  e: [429],
})
op('post', '/connect/cards/activation', {
  t: 'Cards',
  id: 'checkCardActivation',
  s: 'Can I add this tapped card?',
  d: 'For the SPA page /c/{token} when the card isn\'t active and the visitor is signed in. `ready`: unclaimed, show "Add this card to your account". `yours`: already in this account. Anything else: 404 `card_not_ready` (no reason given; counts as a failed attempt). Never cached.',
  body: { schema: S('CardActivationRequest') },
  feat: SHARE,
  ok: ok('Activation state.', S('CardActivation')),
  e: [404, 429],
})
op('get', '/connect/cards/{id}', {
  t: 'Cards',
  id: 'getCard',
  s: 'Get a card',
  params: [CARD],
  feat: SHARE,
  ok: ok('The card.', S('NfcCard')),
})
op('patch', '/connect/cards/{id}', {
  t: 'Cards',
  id: 'updateCard',
  s: 'Update a card',
  d: '`profileId` must belong to the account; `memberId` to the team (needs `cards.manage`).',
  params: [CARD],
  body: { schema: S('CardUpdateRequest') },
  feat: SHARE,
  ok: ok('The card.', S('NfcCard')),
})
op('delete', '/connect/cards/{id}', {
  t: 'Cards',
  id: 'removeCard',
  s: 'Remove a card',
  d: 'Unlinks it from the account; whoever holds the card can then claim it again by tapping it.',
  params: [CARD],
  feat: SHARE,
  ok: noContent(),
})
op('post', '/connect/cards/{id}/status', {
  t: 'Cards',
  id: 'changeCardStatus',
  s: 'Lose, deactivate or reactivate a card',
  d: 'active/unassigned -> lose or deactivate; lost/deactivated -> reactivate (active if assigned, else unassigned). 409 `invalid_transition`. Audited.',
  params: [CARD],
  body: { schema: S('CardStatusRequest') },
  feat: SHARE,
  ok: ok('The card.', S('NfcCard')),
  e: [409],
})
paths['/c/{token}'] = {
  servers: [
    {
      url: 'https://{host}',
      description: 'Connect domain root (not under /api/v1).',
      variables: { host: { default: 'connect.kedak.site' } },
    },
  ],
}
op('get', '/c/{token}', {
  t: 'Cards',
  id: 'tapCard',
  s: 'NFC card tap redirect',
  auth: 'none',
  d: 'Each chip is encoded once with this URL (NDEF). The token is 22 random base62 characters (~128 bits) made by the server; only an HMAC digest is stored, so the URL can\'t be recovered or guessed. Reassigning never needs an NFC write. Active card: counts the tap (`taps`, `lastTapAt`, analytics event `source: nfc`; same IP within 10 s is ignored) and 302s to `https://{connect-domain}/@{slug}?src=nfc` (the assigned profile or the member\'s). Every other case (unknown token, unclaimed, no profile, lost, deactivated, suspended member or owner) gets the SAME 200 HTML page "This card isn\'t active yet" with a "Sign in to activate" link (`/login?redirect=/c/{token}`), so strangers learn nothing about the card. A serial never resolves. 120 requests/min per IP. No edge caching. The Netlify site lets the SPA answer /c/{token} (same rules through `GET /connect/public/cards/{token}`). Future: NTAG 424 DNA SUN/SDM for per-tap cryptographic verification (dearer chips).',
  params: [pp('token', 'Tap token from the chip, 22 letters and digits.')],
  ok: [
    [
      '302',
      'Redirect to the public profile.',
      undefined,
      {
        Location: {
          schema: { type: 'string', format: 'uri' },
          description: 'https://{connect-domain}/@{slug}?src=nfc',
        },
      },
    ],
    [
      '200',
      'The generic "not active yet" page for every other card or token.',
      { 'text/html': { schema: { type: 'string' } } },
    ],
  ],
  e: [429],
})
delete paths['/c/{token}'].get.responses['429']
paths['/c/{token}'].get.responses['429'] = R('TooManyRequests')
op('get', '/connect/public/cards/{token}', {
  t: 'Cards',
  id: 'resolveCard',
  s: 'Resolve a tapped card (SPA)',
  auth: 'none',
  d: 'Same rules as /c/{token}, as JSON: `{kind: "profile", slug}` (tap counted) or `{kind: "unavailable"}` with no reason. 120/min per IP. Never cached.',
  params: [pp('token', 'Tap token from the chip.')],
  ok: ok('Where the card goes.', S('CardRedirect')),
  e: [429],
})

// ======================= Billing & entitlements =======================
op('get', '/connect/plans', {
  t: 'Billing',
  id: 'listPlans',
  s: 'Plan catalogue',
  auth: 'none',
  ok: ok('Plans.', S('PlanList')),
  e: [429],
})
op('get', '/connect/subscription', {
  t: 'Billing',
  id: 'getSubscription',
  s: 'Get the subscription',
  d: 'For team members the subscription belongs to the team.',
  ok: ok('Subscription.', S('Subscription')),
})
op('post', '/connect/subscription/checkout', {
  t: 'Billing',
  id: 'startCheckout',
  s: 'Start or change a plan',
  d: 'Returns a hosted checkout URL. The subscription only changes from verified billing webhooks, never from the client.',
  body: { schema: S('CheckoutRequest') },
  ok: ok('Checkout URL.', S('CheckoutResult')),
  e: [409],
})
op('post', '/connect/subscription/portal', {
  t: 'Billing',
  id: 'openBillingPortal',
  s: 'Open the billing portal',
  body: { schema: S('PortalRequest') },
  ok: ok('Portal URL.', S('PortalResult')),
  e: [409],
})
op('post', '/connect/subscription/cancel', {
  t: 'Billing',
  id: 'cancelSubscription',
  s: 'Cancel at period end',
  ok: ok('Subscription.', S('Subscription')),
  e: [409],
})
op('post', '/connect/billing/webhooks/{provider}', {
  t: 'Billing',
  id: 'receiveBillingWebhook',
  s: 'Billing provider webhook',
  auth: 'none',
  d: 'Verified with the provider signature (`Stripe-Signature` or `X-Paystack-Signature`); unverified requests get 400. The only way subscription state changes. Idempotent by provider event id.',
  params: [
    pp('provider', 'Billing provider.', { type: 'string', enum: ['stripe', 'paystack'] }),
    hp('Stripe-Signature', 'Stripe signature (provider=stripe).', false),
    hp('X-Paystack-Signature', 'Paystack HMAC-SHA512 signature (provider=paystack).', false),
  ],
  body: { schema: S('BillingWebhookPayload') },
  ok: [['200', 'Event processed (or ignored).']],
  e: [400],
})
op('get', '/connect/entitlements', {
  t: 'Entitlements',
  id: 'getEntitlements',
  s: 'Current access',
  d: 'Source of truth for access. `allowed = flag on AND (override = grant OR (plan includes AND override != revoke))`. Gated endpoints return 403 `feature_not_in_plan`, `feature_disabled` or `feature_revoked` (problem with `feature` and `requiredPlan`); create endpoints return 409 `limit_reached` past plan limits. Downgrades keep data but lock creation beyond limits.',
  ok: ok('Entitlements.', S('Entitlements')),
})

// ======================= Admin =======================
const feat = pp('feature', 'Feature key.', S('FeatureKey'))
const STAFF =
  'Requires a signed-in Kedak staff user (support role); customers get 403. Audited (who, why, expiry).'
op('put', '/connect/admin/accounts/{accountId}/entitlements/{feature}', {
  t: 'Admin',
  id: 'setEntitlementOverride',
  s: 'Grant or revoke a feature for one account',
  d: STAFF,
  auth: 'staff',
  params: [ID('accountId', 'Account id.'), feat],
  body: { schema: S('EntitlementOverrideRequest') },
  ok: ok('The account entitlements.', S('Entitlements')),
})
op('delete', '/connect/admin/accounts/{accountId}/entitlements/{feature}', {
  t: 'Admin',
  id: 'clearEntitlementOverride',
  s: 'Clear an account override',
  d: STAFF,
  auth: 'staff',
  params: [ID('accountId', 'Account id.'), feat],
  ok: noContent(),
})
op('put', '/connect/admin/flags/{feature}', {
  t: 'Admin',
  id: 'setGlobalFlag',
  s: 'Turn a feature on or off for everyone',
  d: STAFF + ' The server flags win over build-time defaults.',
  auth: 'staff',
  params: [feat],
  body: { schema: S('FlagRequest') },
  ok: ok('The flag.', S('Flag')),
})

// ======================= Team =======================
const TM = 'team.management'
const NOTEAM =
  'A caller with no team gets 404 `no_team`; a failed permission check gets 403 `forbidden`.'
op('get', '/connect/team', {
  t: 'Team',
  id: 'getTeam',
  s: 'Get my team',
  d: NOTEAM,
  ok: ok('The team.', S('Team')),
})
op('post', '/connect/team', {
  t: 'Team',
  id: 'createTeam',
  s: 'Create a team',
  d: 'The caller becomes the active Owner; new teams start on tier `starter` with 5 seats. 409 `conflict` if they already have a team. Not gated by `team.management` because the caller has no team yet (the doc does not say which plan may create one).',
  body: { schema: S('TeamCreateRequest') },
  ok: ok('Created.', S('Team'), '201'),
  e: [409],
})
op('patch', '/connect/team', {
  t: 'Team',
  id: 'updateTeam',
  s: 'Update the team',
  d: NOTEAM,
  body: { schema: S('TeamUpdateRequest') },
  feat: TM,
  perm: 'team.manage',
  ok: ok('The team.', S('Team')),
})
op('delete', '/connect/team', {
  t: 'Team',
  id: 'deleteTeam',
  s: 'Delete the team',
  d: NOTEAM + ' Requires typing the team name.',
  body: { schema: S('TeamDeleteRequest') },
  feat: TM,
  perm: 'team.manage',
  ok: noContent(),
  e: [404],
})
op('get', '/connect/team/me', {
  t: 'Team',
  id: 'getTeamContext',
  s: 'My membership and permissions',
  d: NOTEAM,
  ok: ok('Context.', S('TeamContext')),
  e: [404],
})
op('post', '/connect/team/plan', {
  t: 'Team',
  id: 'changeTeamPlan',
  s: 'Change team plan and seats',
  d: 'Seats cannot drop below the current member count (409 `seats_in_use`). Returns `{ checkoutUrl }` when payment is needed, else the Team.',
  body: { schema: S('TeamPlanRequest') },
  feat: TM,
  perm: 'team.manage',
  ok: ok('Checkout URL or updated team.', S('TeamPlanResult')),
  e: [404, 409],
})
op('get', '/connect/team/activity', {
  t: 'Team',
  id: 'listTeamActivity',
  s: 'Team activity feed',
  d: 'Any active member. Activity of removed members is hidden.',
  params: [qp('memberId', S('Id'), 'Only this member.'), ...pageParams],
  feat: TM,
  ok: ok('Activity.', S('TeamActivityPage')),
  e: [404],
})

const memberId = ID('id', 'Member id.')
op('get', '/connect/team/members', {
  t: 'Members',
  id: 'listTeamMembers',
  s: 'List members',
  d: 'Any active member.',
  params: [
    Q,
    qp('role', S('TeamRoleKey'), 'Role.'),
    qp('status', S('MemberStatus'), 'Status.'),
    qp(
      'sort',
      { type: 'string', enum: ['role', 'name', 'recent', 'activity'], default: 'role' },
      'Sort order.',
    ),
    ...pageParams,
  ],
  feat: TM,
  ok: ok('Page of members.', S('TeamMemberPage')),
  e: [404],
})
op('post', '/connect/team/members/bulk-role', {
  t: 'Members',
  id: 'bulkChangeMemberRoles',
  s: 'Change the role of several members',
  d: 'Applies what is allowed and reports each skipped member with the reason.',
  body: { schema: S('BulkRoleRequest') },
  feat: TM,
  perm: 'roles.assign',
  ok: ok('Result.', S('BulkRoleResult')),
  e: [404],
})
op('get', '/connect/team/members/{id}', {
  t: 'Members',
  id: 'getTeamMember',
  s: 'Get a member',
  d: 'Any active member.',
  params: [memberId],
  feat: TM,
  ok: ok('The member.', S('TeamMember')),
})
op('patch', '/connect/team/members/{id}', {
  t: 'Members',
  id: 'updateTeamMember',
  s: 'Change a member role or status',
  d: 'Nobody changes their own role or suspends or removes themselves (403). Only owners grant or remove the Owner role, and only active members can become owners. A team always has an active owner (409 `last_owner`). Owners can only be suspended by another owner. Invited members cannot be reactivated. Suspended members cannot use the team workspace.',
  params: [memberId],
  body: { schema: S('MemberUpdateRequest') },
  feat: TM,
  perm: 'roles.assign',
  x: { 'x-required-permission-by-field': { role: 'roles.assign', status: 'members.remove' } },
  ok: ok('The member.', S('TeamMember')),
  e: [409],
})
op('delete', '/connect/team/members/{id}', {
  t: 'Members',
  id: 'removeTeamMember',
  s: 'Remove a member',
  d: 'Unassigns their cards and transfers their team contacts to the remover (or `transferTo`). 409 `last_owner`.',
  params: [memberId, qp('transferTo', S('Id'), 'Member who receives the contacts.')],
  feat: TM,
  perm: 'members.remove',
  ok: noContent(),
  e: [409],
})
op('post', '/connect/team/invitations', {
  t: 'Members',
  id: 'inviteMember',
  s: 'Invite a member',
  d: 'Sends the invitation email (token: 32 random bytes, hashed, single use, 7 days). 409 `duplicate` (field `email`), `in_other_team`, `seats_full`. Never `owner` by invitation; callers without `roles.assign` may only invite as `member`. Rate-limited per team (50/day) and per recipient (429 `throttled` with `retryAfter`).',
  body: { schema: S('InviteRequest') },
  feat: TM,
  perm: 'members.invite',
  ok: ok('Invited member.', S('TeamMember'), '201'),
  e: [409, 429],
})
op('post', '/connect/team/invitations/accept', {
  t: 'Members',
  id: 'acceptInvitation',
  s: 'Accept an invitation',
  d: "The signed-in user's email must match the invitation. 410 `expired`.",
  body: { schema: S('InvitationAcceptRequest') },
  ok: ok('Active member.', S('TeamMember')),
  e: [409, 410, 404],
})
const inv = pp(
  'invitationKey',
  'Invitation token (for the invitee lookup) or the invited member id (for revoke).',
)
op('get', '/connect/team/invitations/{invitationKey}', {
  t: 'Members',
  id: 'lookupInvitation',
  s: 'Look up an invitation (invitee)',
  d: 'The path value is the invitation token. No sign-in needed. 410 `expired` when the token has expired or been replaced. Throttled.',
  auth: 'none',
  params: [inv],
  ok: ok('Invitation.', S('InvitationLookup')),
  e: [410, 429],
})
op('delete', '/connect/team/invitations/{invitationKey}', {
  t: 'Members',
  id: 'revokeInvitation',
  s: 'Revoke an invitation',
  d: 'The path value is the invited member id. Frees the seat.',
  params: [inv],
  feat: TM,
  perm: 'members.invite',
  ok: noContent(),
})
op('post', '/connect/team/invitations/{invitationKey}/resend', {
  t: 'Members',
  id: 'resendInvitation',
  s: 'Resend an invitation',
  d: 'The path value is the invited member id. Issues a new token and invalidates the old one. At most once per 10 minutes and 5/day per recipient (429 `throttled`).',
  params: [inv],
  feat: TM,
  perm: 'members.invite',
  ok: [['202', 'Accepted.']],
  e: [429],
})

op('get', '/connect/team/roles', {
  t: 'Roles',
  id: 'listRoles',
  s: 'List roles',
  d: 'Any active member. Four fixed role keys; no custom roles in v1.',
  feat: 'team.roles',
  ok: ok('Roles.', S('TeamRoleList')),
  e: [404],
})
op('put', '/connect/team/roles', {
  t: 'Roles',
  id: 'saveRoles',
  s: 'Save the permission matrix',
  d: 'The Owner role is locked (edits ignored); `team.manage` cannot be granted to other roles. Description 3-140 chars. Cached per team and busted on save.',
  body: { schema: S('RolesSaveRequest') },
  feat: 'team.roles',
  perm: 'roles.assign',
  ok: ok('Roles.', S('TeamRoleList')),
})
op('post', '/connect/team/roles/reset', {
  t: 'Roles',
  id: 'resetRoles',
  s: 'Reset roles to defaults',
  feat: 'team.roles',
  perm: 'roles.assign',
  ok: ok('Roles.', S('TeamRoleList')),
})

const tcFilters = [
  Q,
  qp('ownerId', S('Id'), 'Owning member.'),
  qp('source', S('ContactSource'), 'Contact source.'),
]
op('get', '/connect/team/contacts', {
  t: 'TeamContacts',
  id: 'listTeamContacts',
  s: 'List team contacts',
  d: "Without `contacts.view-all`, returns only the caller's own contacts plus shared ones. Uses page numbers (the mock pager).",
  params: [
    ...tcFilters,
    qp('page', { type: 'integer', minimum: 1, default: 1 }, 'Page number.'),
    qp('pageSize', { type: 'integer', enum: [10, 20, 50], default: 10 }, 'Page size.'),
  ],
  feat: 'team.contacts',
  ok: ok('Page.', S('TeamContactPage')),
  e: [404],
})
op('get', '/connect/team/contacts/export.csv', {
  t: 'TeamContacts',
  id: 'exportTeamContactsCsv',
  s: 'Export team contacts as CSV',
  d: 'All matching rows. Same format and formula-injection escaping as the personal export. Every export is audited; 10/hour per team.',
  params: tcFilters,
  feat: 'team.contacts',
  perm: 'contacts.export',
  ok: [
    [
      '200',
      'CSV.',
      { 'text/csv': { schema: { type: 'string' } } },
      {
        'Content-Disposition': {
          schema: { type: 'string' },
          description: 'attachment; filename="team-contacts.csv"',
        },
      },
    ],
  ],
  e: [429],
})
op('patch', '/connect/team/contacts/{id}', {
  t: 'TeamContacts',
  id: 'updateTeamContact',
  s: 'Reassign or share a team contact',
  d: 'Reassigning (`ownerId`) needs `contacts.view-all` and an active member (422 `invalid` on `/ownerId`). Sharing (`shared`) needs the contact owner or `contacts.view-all`.',
  params: [ID('id', 'Contact id.')],
  body: { schema: S('TeamContactUpdateRequest') },
  feat: 'team.contacts',
  perm: 'contacts.view-all',
  x: {
    'x-required-permission-by-field': {
      ownerId: 'contacts.view-all',
      shared: 'contacts.view-all, or being the contact owner',
    },
  },
  ok: ok('The contact.', S('TeamContact')),
})
op('get', '/connect/team/analytics', {
  t: 'TeamAnalytics',
  id: 'getTeamAnalytics',
  s: 'Team analytics',
  d: 'Answers from daily rollups bucketed by the team time zone. `activeMembers` excludes invited and includes suspended members.',
  params: [qp('range', S('AnalyticsRange'), 'Time range.', { required: true })],
  feat: 'team.analytics',
  perm: 'analytics.view-team',
  ok: ok('Analytics.', S('TeamAnalytics')),
  e: [404],
})
op('get', '/connect/team/cards', {
  t: 'Cards',
  id: 'listTeamCards',
  s: 'List team cards',
  d: 'Any active member.',
  params: [Q, qp('status', S('CardStatus'), 'Status filter.')],
  feat: 'team.cards',
  ok: ok('Cards.', S('NfcCardList')),
  e: [404],
})
op('patch', '/connect/team/cards/{id}', {
  t: 'Cards',
  id: 'updateTeamCard',
  s: 'Assign a team card or change its status',
  d: 'Same resource as `PATCH /connect/cards/{id}` plus the permission check. Only active members can be assigned (422 `invalid`). Assigning activates an unassigned card; unassigning a card with no profile makes it `unassigned`. Lost/deactivated cards stop redirecting. Logged to team activity (`card-assigned`) and the audit log.',
  params: [CARD],
  body: { schema: S('TeamCardUpdateRequest') },
  feat: 'team.cards',
  perm: 'cards.manage',
  ok: ok('The card.', S('NfcCard')),
})

// ======================= Demo access (request-and-approve, read-only) =======================
const DEMO =
  'Read-only demo of a shared sample workspace (docs/networking-api-requirements.md#demo-access). In a demo session every unsafe request in every API (Connect and shop) answers 403 `demo_read_only`, except logout and token refresh; refresh keeps the demo claim and never extends past the end. Revoked or ended demos answer 401 `demo_ended`.'
op('post', '/connect/demo-requests', {
  t: 'Demo',
  id: 'requestConnectDemo',
  s: 'Request a demo',
  d:
    DEMO +
    ' Anonymous. Always 201 for a valid request: a duplicate open request for the same email, an email over its daily quota and a filled honeypot get the same answer and create nothing (never reveals whether an email already asked). No email to the requester; Kedak staff get one notification per new request. Throttled per IP (3/min, 10/day).',
  auth: 'none',
  body: { schema: S('DemoRequestInput') },
  ok: ok('Received.', S('DemoRequestReceived'), '201'),
  e: [429],
})
op('post', '/connect/demo/sessions', {
  t: 'Demo',
  id: 'startConnectDemoSession',
  s: 'Open the demo with the one-time link',
  d:
    DEMO +
    ' Exchanges the single-use token (72 h unused) for a 7-day read-only session (normal JWT cookies). Needs the CSRF token. 404 `demo_link_invalid`; 410 `demo_link_used`, `demo_link_expired`, `demo_access_revoked`; 409 `demo_workspace_missing`. Throttled 10/min per IP.',
  auth: 'none',
  body: { schema: S('DemoSessionInput') },
  ok: ok('Demo session started.', S('DemoSession')),
  e: [403, 404, 409, 410, 429],
})

module.exports = { paths, R, P, json, S, hp, pp, qp }
