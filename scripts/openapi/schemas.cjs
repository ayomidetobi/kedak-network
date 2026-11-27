// Component schemas for the Kedak Connect contract.
const ref = (n) => ({ $ref: `#/components/schemas/${n}` })
const str = (description, extra = {}) => ({
  type: 'string',
  ...(description ? { description } : {}),
  ...extra,
})
const nstr = (description, extra = {}) => ({
  type: ['string', 'null'],
  ...(description ? { description } : {}),
  ...extra,
})
const int = (description, extra = {}) => ({
  type: 'integer',
  ...(description ? { description } : {}),
  ...extra,
})
const bool = (description) => ({ type: 'boolean', ...(description ? { description } : {}) })
const arr = (items, extra = {}) => ({ type: 'array', items, ...extra })
const en = (values, description) => ({
  type: 'string',
  enum: values,
  ...(description ? { description } : {}),
})
const obj = (properties, required, description, extra = {}) => ({
  type: 'object',
  ...(description ? { description } : {}),
  ...(required ? { required } : {}),
  properties,
  ...extra,
})
const dt = () => ref('DateTime')
const ndt = () => ({ oneOf: [ref('DateTime'), { type: 'null' }] })
const id = () => ref('Id')
const nid = () => ({ oneOf: [ref('Id'), { type: 'null' }] })
const page = (itemName, description, extraProps = {}, extraReq = []) =>
  obj(
    {
      data: arr(ref(itemName)),
      nextCursor: nstr('Opaque cursor for the next page, or null on the last page.'),
      ...extraProps,
    },
    ['data', 'nextCursor', ...extraReq],
    description,
  )

const FEATURES = [
  'profile.multiple',
  'profile.custom-branding',
  'profile.media',
  'profile.files',
  'profile.remove-kedak-badge',
  'profile.company',
  'connections.lead-capture',
  'connections.tags-notes',
  'connections.import-export',
  'connections.integrations',
  'connections.discovery',
  'analytics.basic',
  'analytics.advanced',
  'sharing.qr-styling',
  'sharing.wallet',
  'sharing.email-signature',
  'sharing.backgrounds',
  'sharing.print-card',
  'sharing.nfc-cards',
  'team.management',
  'team.roles',
  'team.contacts',
  'team.analytics',
  'team.cards',
]
const PERMISSIONS = [
  'team.manage',
  'members.invite',
  'members.remove',
  'roles.assign',
  'contacts.view-all',
  'contacts.export',
  'analytics.view-team',
  'cards.manage',
  'profiles.edit-team',
]
const PLATFORMS = [
  'linkedin',
  'instagram',
  'x',
  'facebook',
  'tiktok',
  'youtube',
  'whatsapp',
  'github',
  'telegram',
  'snapchat',
]

const profileProps = {
  id: id(),
  slug: str(
    'Unique, URL-safe username; the public profile lives at /@{slug}. 3-40 chars, `^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$`, no `--`, not reserved.',
    { pattern: '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$', minLength: 3, maxLength: 40 },
  ),
  label: str('Label shown only to the owner ("Work", "Freelance"...). 1-30 chars.', {
    minLength: 1,
    maxLength: 30,
  }),
  isPrimary: bool(
    'Exactly one profile per user is primary. Change it with `makePrimaryProfile`; ignored in PATCH bodies.',
  ),
  isPublished: bool(
    'The public page (/@{slug}) loads for anyone with the link. Unpublished returns 404 and removes the profile from the directory. Independent of `discoverable`.',
  ),
  discoverable: bool(
    'Search visibility ONLY (search, facets, suggestions). Defaults to false. Never blocks the direct profile link.',
  ),
  fullName: str('2-80 chars.', { minLength: 2, maxLength: 80 }),
  jobTitle: str(),
  company: str(),
  bio: str('Up to 500 chars.', { maxLength: 500 }),
  photoUrl: nstr('Upload URL (purpose `photo`).'),
  email: str('Profile email (public). Email format or empty.'),
  phone: str('`^\\+?[0-9 ()-]{6,20}$` or empty.'),
  website: str('http(s) URL with a dotted host; stored normalised (https:// added).'),
  location: str(),
  industry: str('Used by directory filters.'),
  branding: ref('ProfileBranding'),
  socialLinks: arr(ref('SocialLink'), { maxItems: 20 }),
  customLinks: arr(ref('CustomLink'), { maxItems: 20 }),
  gallery: arr(ref('GalleryImage'), { maxItems: 12 }),
  videos: arr(ref('EmbeddedVideo'), { maxItems: 6 }),
  files: arr(ref('ProfileFile'), { maxItems: 10 }),
  leadCapture: ref('LeadCaptureSettings'),
  companyProfile: ref('CompanyProfile'),
  showTeam: bool("Show the owner's team on the public profile."),
  createdAt: dt(),
  updatedAt: dt(),
}
const allProfile = Object.keys(profileProps)
const inputProps = Object.fromEntries(
  Object.entries(profileProps).filter(([k]) => !['id', 'createdAt', 'updatedAt'].includes(k)),
)

const publicProfileKeys = [
  'slug',
  'fullName',
  'jobTitle',
  'company',
  'bio',
  'photoUrl',
  'email',
  'phone',
  'website',
  'location',
  'industry',
  'branding',
  'socialLinks',
  'customLinks',
  'gallery',
  'videos',
  'files',
  'leadCapture',
  'companyProfile',
  'showTeam',
]

const contactProps = {
  id: id(),
  fullName: str('At least 2 chars.', { minLength: 2 }),
  email: str('Email format or empty.'),
  phone: str(),
  company: str(),
  jobTitle: str(),
  website: str('https:// URL or empty.'),
  location: str(),
  photoUrl: nstr(),
  source: ref('ContactSource'),
  profileId: { ...nid(), description: "Which of the owner's profiles the contact came through." },
  tagIds: arr(id()),
  notes: arr(ref('ContactNote')),
  favourite: bool(),
  ownerId: { ...nid(), description: 'Team member who owns the contact (team contacts).' },
  createdAt: dt(),
  updatedAt: dt(),
}

const filtersProps = {
  q: str(),
  tagIds: arr(id()),
  source: ref('ContactSource'),
  favourites: bool(),
  sort: en(['recent', 'name', 'company']),
}

const ProfileSubset = (keys) => Object.fromEntries(keys.map((k) => [k, profileProps[k]]))

const schemas = {
  // ---- primitives
  Id: str('Opaque identifier.', { examples: ['prf_8Hk2x9'] }),
  DateTime: str('ISO 8601 / RFC 3339 date-time (UTC).', {
    format: 'date-time',
    examples: ['2026-11-24T09:30:00Z'],
  }),
  Money: obj(
    {
      amount: int('Amount in minor units (cents).', { minimum: 0, examples: [800] }),
      currency: str('ISO 4217 code.', { minLength: 3, maxLength: 3, examples: ['EUR'] }),
    },
    ['amount', 'currency'],
    'Amount in minor units with an ISO 4217 currency.',
  ),
  FieldError: obj(
    {
      pointer: str(
        'JSON Pointer into the request body (or `/query/{name}` for query parameters).',
        { examples: ['/slug'] },
      ),
      code: str('Stable machine-readable code, e.g. `invalid`, `invalid_slug`, `required`.'),
      message: str('Customer-safe message shown under the field.'),
    },
    ['pointer', 'code', 'message'],
  ),
  Problem: obj(
    {
      type: str('URI identifying the problem type.', { format: 'uri' }),
      title: str(),
      status: int(),
      code: str(
        'Stable machine-readable error code (e.g. `slug_taken`, `limit_reached`, `feature_not_in_plan`).',
      ),
      detail: str('Customer-safe explanation.'),
      instance: str(null, { format: 'uri-reference' }),
      errors: arr(ref('FieldError'), {
        description: 'Present on 422 validation failures; one entry per field.',
      }),
      feature: {
        ...ref('FeatureKey'),
        description: 'Set on `feature_not_in_plan`, `feature_disabled` and `feature_revoked`.',
      },
      requiredPlan: {
        ...ref('PlanKey'),
        description: 'Cheapest plan that includes `feature` (null when not purchasable).',
      },
      limit: { ...ref('LimitKey'), description: 'Set on `limit_reached`: which limit was hit.' },
      limitValue: int('Set on `limit_reached`: the plan limit.'),
      retryAfter: int('Set on 429: seconds to wait (also sent as `Retry-After`).'),
    },
    ['type', 'title', 'status', 'code'],
    'RFC 9457 problem details (`application/problem+json`).',
    { additionalProperties: true },
  ),
  PlanKey: en(['free', 'pro', 'team']),
  FeatureKey: en(FEATURES, 'Feature catalog key (src/features/catalog.ts).'),
  LimitKey: en(['profiles', 'contacts', 'galleryImages', 'teamSeats', 'printCardDownloads']),
  ShareSource: en(['link', 'qr', 'nfc', 'wallet', 'email-signature']),
  NoContent: { description: 'Unused placeholder.', type: 'null' },

  // ---- auth
  AuthProvider: en(['email', 'google']),
  User: obj(
    {
      id: id(),
      name: str(),
      email: str(null, { format: 'email' }),
      provider: ref('AuthProvider'),
      demo: obj(
        { endsAt: dt() },
        ['endsAt'],
        'Only on a read-only demo session (see Demo): when it ends.',
      ),
    },
    ['id', 'name', 'email', 'provider'],
  ),
  Session: obj(
    { user: ref('User'), expiresAt: dt() },
    ['user', 'expiresAt'],
    'Returned after sign-in. The tokens themselves are set as HTTP-only cookies; a shop-style `accessToken` field may also be present but clients must not rely on it.',
    { additionalProperties: true },
  ),
  LoginRequest: obj(
    {
      email: str(null, { format: 'email' }),
      password: str(null, { minLength: 1, writeOnly: true }),
    },
    ['email', 'password'],
  ),
  SignupRequest: obj(
    {
      fullName: str(null, { minLength: 2 }),
      email: str(null, { format: 'email' }),
      password: str('At least 8 characters, including a letter and a number.', {
        minLength: 8,
        writeOnly: true,
      }),
      acceptTerms: { type: 'boolean', const: true },
    },
    ['fullName', 'email', 'password', 'acceptTerms'],
  ),
  GoogleSignInRequest: obj({ idToken: str('Google Identity Services ID token.') }, ['idToken']),
  PasswordResetRequest: obj({ email: str(null, { format: 'email' }) }, ['email']),

  // ---- profiles
  SocialPlatform: en(PLATFORMS),
  SocialLink: obj(
    {
      id: id(),
      platform: ref('SocialPlatform'),
      value: str(
        'Handle `^@?[A-Za-z0-9._-]{1,60}$` or http(s) URL; WhatsApp also takes a phone number.',
      ),
    },
    ['id', 'platform', 'value'],
  ),
  CustomLink: obj(
    {
      id: id(),
      title: str('1-60 chars.', { minLength: 1, maxLength: 60 }),
      url: str('http(s) URL.'),
      icon: str("PrimeIcons class, e.g. 'pi pi-globe'."),
    },
    ['id', 'title', 'url', 'icon'],
  ),
  GalleryImage: obj(
    {
      id: id(),
      url: str('URL of an upload the user owns.'),
      caption: str('Up to 120 chars.', { maxLength: 120 }),
    },
    ['id', 'url', 'caption'],
  ),
  EmbeddedVideo: obj(
    {
      id: id(),
      title: str(),
      url: str('The page URL the owner pasted (YouTube or Vimeo).'),
      provider: { ...en(['youtube', 'vimeo']), readOnly: true },
      embedId: { ...str(), readOnly: true },
      thumbnailUrl: { ...nstr(), readOnly: true },
    },
    ['id', 'title', 'url'],
    'Server may add the read-only `provider`, `embedId` and `thumbnailUrl` after re-parsing `url`.',
  ),
  ProfileFile: obj(
    {
      id: id(),
      name: str('1-120 chars.', { minLength: 1, maxLength: 120 }),
      size: int('Bytes.'),
      type: str('MIME type.'),
      url: str('URL of an upload the user owns (signed URL for private files).'),
    },
    ['id', 'name', 'size', 'type', 'url'],
  ),
  ProfileBranding: obj(
    {
      accent: str('Hex colour; stored as lower-case #rrggbb.', {
        pattern: '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$',
      }),
      cardTone: {
        ...en(
          ['dark', 'light'],
          'Colour of the profile card and the company card on the public page. New profiles: dark. Free on every plan.',
        ),
        default: 'dark',
      },
      cardStyle: {
        ...en(
          ['default', 'clay', 'neu'],
          'Card design: default (flat card with soft accent shapes), clay (claymorphism: puffy, inner light and shade), neu (neumorphism: raised from the surface, pressed inner tiles). Free on every plan. Profiles saved with the old `theme` read as cardTone light (theme light) or dark (ink, copper) and cardStyle default; a sent `theme` is ignored.',
        ),
        default: 'default',
      },
      coverUrl: nstr(),
      logoUrl: nstr(),
    },
    ['accent', 'cardTone', 'cardStyle', 'coverUrl', 'logoUrl'],
  ),
  LeadCaptureSettings: obj(
    {
      enabled: bool(),
      headline: str('Up to 80 chars.', { maxLength: 80 }),
      fields: obj(
        { phone: bool(), company: bool(), jobTitle: bool(), message: bool() },
        ['phone', 'company', 'jobTitle', 'message'],
        'Optional fields visitors are asked for (name and email are always asked).',
      ),
      autoPrompt: bool(
        'Show the form automatically ~2 s after the profile opens (client behaviour only).',
      ),
    },
    ['enabled', 'headline', 'fields', 'autoPrompt'],
  ),
  CompanyProfile: obj(
    {
      name: str(),
      description: str('Up to 600 chars.', { maxLength: 600 }),
      website: str(),
      industry: str('Free string today; the editor offers fixed choices.'),
      size: str('Free string today; the editor offers fixed choices.'),
      address: str('Up to 160 chars.', { maxLength: 160 }),
      logoUrl: nstr(),
    },
    ['name', 'description', 'website', 'industry', 'size', 'address', 'logoUrl'],
  ),
  Profile: obj(
    profileProps,
    allProfile,
    'A digital profile. A user owns one or more; exactly one is primary.',
  ),
  ProfileInput: obj(
    inputProps,
    null,
    'Any subset of the editable profile fields (PATCH). List fields are replaced wholesale and keep the array order sent. The editor does not send `isPublished`, `isPrimary` or `discoverable` together with the other fields.',
  ),
  ProfileCreateRequest: obj(
    {
      label: str('1-30 chars.', { minLength: 1, maxLength: 30 }),
      fullName: str('2-80 chars.'),
      copyFromId: {
        ...id(),
        description: 'Deep-copies this profile (stays published like the source).',
      },
    },
    ['label'],
  ),
  ProfileDuplicateRequest: obj({
    label: str('Defaults to "{label} copy".', { minLength: 1, maxLength: 30 }),
  }),
  ProfileList: obj(
    { data: arr(ref('Profile')) },
    ['data'],
    'Primary first, then createdAt ascending.',
  ),
  SlugAvailability: obj(
    {
      slug: str(),
      available: bool(),
      problem: nstr('Why the slug is not usable (invalid, reserved, taken), or null.'),
    },
    ['slug', 'available', 'problem'],
  ),
  PublicProfile: obj(
    {
      ...ProfileSubset(publicProfileKeys),
      showKedakBadge: bool('False when the owner has `profile.remove-kedak-badge`.'),
    },
    [...publicProfileKeys, 'showKedakBadge'],
    'Public subset of Profile. Never includes account id, account email, settings (`discoverable`, `isPrimary`, `label`) or anything the owner has not put on the profile. `leadCapture` is meaningful only when enabled.',
  ),
  PublicEventRequest: obj(
    {
      kind: en(['view', 'click', 'save-contact']),
      linkId: str(
        'Link/file id, or `phone`, `email`, `website`, `company-website`. Dropped if not on the profile.',
      ),
      source: ref('ShareSource'),
      utmSource: str(
        'utm_source of the public page URL. Stored trimmed and lowercase (max 100); unusable values are dropped.',
        { maxLength: 300 },
      ),
      utmMedium: str('utm_medium (same rules).', { maxLength: 300 }),
      utmCampaign: str('utm_campaign (same rules).', { maxLength: 300 }),
      referrerDomain: str(
        'Referring site host (from document.referrer). Our own site, IPs and junk are dropped.',
        { maxLength: 2048 },
      ),
    },
    ['kind'],
  ),
  PublicEventWithSlugRequest: obj(
    {
      slug: str(),
      kind: en(['view', 'click', 'save-contact']),
      linkId: str(),
      source: ref('ShareSource'),
      utmSource: str(
        'utm_source of the public page URL. Stored trimmed and lowercase (max 100); unusable values are dropped.',
        { maxLength: 300 },
      ),
      utmMedium: str('utm_medium (same rules).', { maxLength: 300 }),
      utmCampaign: str('utm_campaign (same rules).', { maxLength: 300 }),
      referrerDomain: str(
        'Referring site host (from document.referrer). Our own site, IPs and junk are dropped.',
        { maxLength: 2048 },
      ),
    },
    ['slug', 'kind'],
  ),
  AttributionRequest: obj(
    {
      utmSource: str('First visit utm_source (cleaned like event values).', { maxLength: 300 }),
      utmMedium: str(undefined, { maxLength: 300 }),
      utmCampaign: str(undefined, { maxLength: 300 }),
      referrerDomain: str('First visit referring site host.', { maxLength: 2048 }),
      landingPath: str(
        'First page path; the query string and secrets after /invite, /reset-password are dropped.',
        { maxLength: 2048 },
      ),
      firstSeenAt: {
        type: ['string', 'null'],
        format: 'date-time',
        description: 'Ignored when in the future or older than 400 days.',
      },
    },
    [],
    'First touch kept by the Connect site in localStorage (no cookie) since the first visit.',
  ),
  AttributionResult: obj(
    {
      recorded: bool(
        'False when a first touch already exists or the account is older than 24 hours.',
      ),
    },
    ['recorded'],
  ),
  PublicTeamMember: obj({ id: id(), fullName: str(), jobTitle: str(), photoUrl: nstr() }, [
    'id',
    'fullName',
    'jobTitle',
    'photoUrl',
  ]),
  PublicTeam: obj({ name: str(), members: arr(ref('PublicTeamMember')) }, ['name', 'members']),
  UploadPurpose: en([
    'photo',
    'cover',
    'logo',
    'company-logo',
    'gallery',
    'file',
    'signature',
    'card-background',
  ]),
  UploadRequest: obj(
    {
      file: str(
        'Image (PNG/JPEG/WebP/GIF, up to 5 MB) or file (up to 10 MB, virus-scanned, executables blocked).',
        { contentMediaType: 'application/octet-stream', format: 'binary' },
      ),
      purpose: ref('UploadPurpose'),
    },
    ['file', 'purpose'],
  ),
  UploadResult: obj(
    {
      id: id(),
      url: str('Stored file URL (signed for private files).'),
      name: str(),
      size: int('Bytes.'),
      type: str('MIME type.'),
      width: int(),
      height: int(),
    },
    ['id', 'url', 'name', 'size', 'type'],
  ),

  // ---- contacts
  ContactSource: en(['exchange', 'lead-form', 'manual', 'scan', 'import']),
  TagColour: en(['copper', 'ink', 'blue', 'green', 'purple', 'red']),
  Tag: obj(
    {
      id: id(),
      name: str('1-24 chars.', { minLength: 1, maxLength: 24 }),
      colour: ref('TagColour'),
    },
    ['id', 'name', 'colour'],
  ),
  TagInput: obj({ name: str(null, { minLength: 1, maxLength: 24 }), colour: ref('TagColour') }, [
    'name',
    'colour',
  ]),
  TagUpdate: obj(
    { name: str(null, { minLength: 1, maxLength: 24 }), colour: ref('TagColour') },
    null,
    'Any subset.',
  ),
  TagWithCount: { allOf: [ref('Tag'), obj({ contactCount: int() }, ['contactCount'])] },
  TagList: obj(
    { data: arr({ oneOf: [ref('Tag'), ref('TagWithCount')] }) },
    ['data'],
    'Tags, or Tags with `contactCount` when `withCounts=true`.',
  ),
  ContactNote: obj(
    { id: id(), body: str('Up to 2000 chars.', { maxLength: 2000 }), createdAt: dt() },
    ['id', 'body', 'createdAt'],
  ),
  ContactNoteInput: obj({ body: str(null, { minLength: 1, maxLength: 2000 }) }, ['body']),
  Contact: obj(
    contactProps,
    Object.keys(contactProps),
    'A saved contact. Notes are private to the owner.',
  ),
  ContactInput: obj(
    Object.fromEntries(
      Object.entries(contactProps).filter(
        ([k]) => !['id', 'createdAt', 'updatedAt', 'notes'].includes(k),
      ),
    ),
    null,
    'Any subset on update; `fullName` is required on create.',
  ),
  ContactCreateRequest: {
    allOf: [ref('ContactInput'), { type: 'object', required: ['fullName'] }],
  },
  ContactPage: page('Contact', 'Page of contacts.'),
  BulkTagsRequest: obj(
    { contactIds: arr(id(), { minItems: 1, maxItems: 500 }), add: arr(id()), remove: arr(id()) },
    ['contactIds', 'add', 'remove'],
  ),
  BulkTagsResult: obj({ updated: int('Contacts actually changed.') }, ['updated']),
  BulkDeleteRequest: obj({ ids: arr(id(), { minItems: 1, maxItems: 500 }) }, ['ids']),
  BulkDeleteResult: obj({ deleted: int() }, ['deleted']),
  ContactExportFilters: obj(filtersProps, null, 'Same filters as the contact list.'),
  ContactExportJob: obj(
    {
      id: id(),
      status: en(['queued', 'running', 'done', 'failed']),
      rowCount: int(),
      downloadUrl: { ...str('Signed, expires (proposed 24 h).'), readOnly: true },
    },
    ['id', 'status'],
  ),
  ContactImportRow: obj(
    {
      fullName: str(),
      email: str(),
      phone: str(),
      company: str(),
      jobTitle: str(),
      website: str(),
      location: str(),
      tags: arr(str(), { description: 'Tag names; unknown ones are created.' }),
    },
    ['fullName'],
  ),
  ContactImportPreviewRow: obj(
    {
      line: int('CSV line number.'),
      input: ref('ContactImportRow'),
      errors: arr(ref('FieldError')),
      duplicate: bool('Email already exists (or appears earlier in the file).'),
    },
    ['line', 'input', 'errors', 'duplicate'],
  ),
  ContactImportPreview: obj(
    {
      rows: arr(ref('ContactImportPreviewRow')),
      missingColumns: arr(str()),
      unknownColumns: arr(str()),
      previewToken: str('Pass to `importContacts` to confirm without resending rows.'),
    },
    ['rows', 'missingColumns', 'unknownColumns', 'previewToken'],
  ),
  ContactImportPreviewRequest: obj(
    {
      file: str('CSV, up to 2 MB and 1,000 rows.', {
        format: 'binary',
        contentMediaType: 'text/csv',
      }),
    },
    ['file'],
  ),
  ContactImportRequest: {
    oneOf: [
      obj({ rows: arr(ref('ContactImportRow'), { maxItems: 1000 }) }, ['rows']),
      obj({ previewToken: str() }, ['previewToken']),
    ],
    description: 'Either explicit rows or the token from the preview.',
  },
  ContactImportResult: obj({ created: int(), skipped: int(), tagsCreated: int() }, [
    'created',
    'skipped',
    'tagsCreated',
  ]),

  // ---- leads
  LeadStatus: en(['new', 'contacted', 'qualified', 'converted', 'archived']),
  Lead: obj(
    {
      id: id(),
      profileId: id(),
      fullName: str(),
      email: str(),
      phone: str(),
      company: str(),
      jobTitle: str(),
      message: str(),
      status: ref('LeadStatus'),
      contactId: { ...nid(), description: 'Set once the lead is saved to contacts.' },
      createdAt: dt(),
    },
    [
      'id',
      'profileId',
      'fullName',
      'email',
      'phone',
      'company',
      'jobTitle',
      'message',
      'status',
      'contactId',
      'createdAt',
    ],
  ),
  LeadSubmission: obj(
    {
      fullName: str(null, { minLength: 2 }),
      email: str(null, { format: 'email' }),
      phone: str(),
      company: str(),
      jobTitle: str(),
      message: str(),
      captchaToken: str(
        'Turnstile/reCAPTCHA token or honeypot value (the requirements leave the spam check method open).',
      ),
    },
    ['fullName', 'email'],
    'Only fields the owner enabled in `leadCapture.fields` are accepted; others are rejected with 422.',
  ),
  LeadStatusUpdate: obj({ status: ref('LeadStatus') }, ['status']),
  LeadPage: page('Lead', 'Page of leads.'),
  LeadCounts: obj(
    {
      all: int(),
      new: int(),
      contacted: int(),
      qualified: int(),
      converted: int(),
      archived: int(),
    },
    ['all', 'new', 'contacted', 'qualified', 'converted', 'archived'],
  ),

  // ---- discovery
  DirectoryPerson: obj(
    {
      slug: str(),
      fullName: str(),
      jobTitle: str(),
      company: str(),
      industry: str(),
      location: str(),
      bio: str('May be truncated to 280 chars.'),
      photoUrl: nstr(),
      accent: str(),
      website: str("Only if the owner put it on the profile ('' when none)."),
      isYou: bool("True for the caller's own profiles (listed last)."),
    },
    [
      'slug',
      'fullName',
      'jobTitle',
      'company',
      'industry',
      'location',
      'bio',
      'photoUrl',
      'accent',
      'website',
      'isYou',
    ],
    'Public card fields only. Never includes account id, email, phone, social links, contacts, notes, leads, analytics or team data.',
  ),
  DirectoryPage: page(
    'DirectoryPerson',
    'Search results.',
    { total: int('May be capped ("1,000+").') },
    ['total'],
  ),
  DirectoryFacets: obj({ industries: arr(str()), locations: arr(str()), companies: arr(str()) }, [
    'industries',
    'locations',
    'companies',
  ]),
  IndustryCount: obj({ industry: str(), count: int() }, ['industry', 'count']),
  PopularIndustries: obj({ industries: arr(ref('IndustryCount')) }, ['industries']),
  DirectorySuggestions: obj({ data: arr(ref('DirectoryPerson')) }, ['data']),
  DirectorySaveRequest: obj({
    profileId: { ...id(), description: "Caller's profile to save through (default: primary)." },
  }),
  DirectorySaved: obj(
    { data: arr(str(), { description: 'Slugs already in the caller contacts.' }) },
    ['data'],
  ),

  // ---- analytics
  AnalyticsRange: en(['7d', '30d', '90d', '12m']),
  DailyPoint: obj(
    {
      date: str('Bucket start, YYYY-MM-DD, in the account time zone.', { format: 'date' }),
      value: int(),
    },
    ['date', 'value'],
  ),
  LinkEngagement: obj(
    { linkId: id(), label: str(), kind: en(['social', 'custom', 'file', 'video']), clicks: int() },
    ['linkId', 'label', 'kind', 'clicks'],
  ),
  NetworkingAnalytics: obj(
    {
      range: ref('AnalyticsRange'),
      totals: obj(
        { views: int(), uniqueVisitors: int(), linkClicks: int(), exchanges: int(), leads: int() },
        ['views', 'uniqueVisitors', 'linkClicks', 'exchanges', 'leads'],
      ),
      previous: obj(
        { views: int(), linkClicks: int(), exchanges: int(), leads: int() },
        ['views', 'linkClicks', 'exchanges', 'leads'],
        'Same totals for the period immediately before.',
      ),
      views: arr(ref('DailyPoint')),
      exchanges: arr(ref('DailyPoint')),
      leads: arr(ref('DailyPoint')),
      links: arr(ref('LinkEngagement')),
      sources: arr(obj({ source: ref('ShareSource'), count: int() }, ['source', 'count'])),
    },
    ['range', 'totals', 'previous', 'views', 'exchanges', 'leads', 'links', 'sources'],
  ),

  // ---- integrations
  IntegrationId: en([
    'zapier',
    'hubspot',
    'salesforce',
    'google-contacts',
    'microsoft-outlook',
    'webhooks',
    'csv-export',
  ]),
  IntegrationStatus: en(['connected', 'not-connected', 'planned', 'error']),
  IntegrationConfig: {
    type: 'object',
    description:
      'Per-provider config. HubSpot: {syncContacts, syncLeads, ownerEmail}. Salesforce: {instanceUrl (https), leadSource, syncContacts, syncLeads}. Google Contacts: {labelName, syncContacts}. Microsoft Outlook: {folderName, syncContacts}. Webhooks: {url (https), events}. Secrets are never returned.',
    additionalProperties: { oneOf: [{ type: 'string' }, { type: 'boolean' }] },
  },
  Integration: obj(
    {
      id: ref('IntegrationId'),
      name: str(),
      description: str(),
      icon: str(),
      status: ref('IntegrationStatus'),
      plannedNote: str('Roadmap note shown instead of a connect button.'),
      lastError: str('Present when status is `error`.'),
      config: ref('IntegrationConfig'),
      connectedAt: ndt(),
    },
    ['id', 'name', 'description', 'icon', 'status', 'config', 'connectedAt'],
  ),
  IntegrationList: obj({ data: arr(ref('Integration')) }, ['data']),
  IntegrationConfigRequest: obj({ config: ref('IntegrationConfig') }, ['config']),
  IntegrationConnectResult: {
    oneOf: [
      obj({ authorizeUrl: str(null, { format: 'uri' }) }, ['authorizeUrl']),
      ref('Integration'),
    ],
    description:
      'OAuth providers return `authorizeUrl` (state + PKCE); others return the Integration.',
  },
  IntegrationTestResult: obj({ ok: bool(), message: str() }, ['ok', 'message']),
  ApiKeyRequest: obj({ label: str(null, { minLength: 1 }) }, ['label']),
  ApiKeyCreated: obj({ id: id(), key: str('Shown once; only a hash is stored.') }, ['id', 'key']),
  ZapierMe: obj({ accountId: id(), name: str(), email: str() }, ['accountId', 'name', 'email']),
  ZapierHookRequest: obj(
    {
      event: en(['lead.created', 'contact.created']),
      targetUrl: str('https only; SSRF-guarded.', { format: 'uri' }),
    },
    ['event', 'targetUrl'],
  ),
  ZapierHook: obj({ id: id() }, ['id']),
  WebhookEvent: en(['lead.created', 'contact.created', 'contact.updated']),
  WebhookConfigRequest: obj(
    {
      config: obj(
        {
          url: str('https only; resolved IPs must not be private, loopback or link-local.', {
            format: 'uri',
          }),
          events: arr(ref('WebhookEvent'), { minItems: 1 }),
        },
        ['url', 'events'],
      ),
    },
    ['config'],
  ),
  WebhookSecret: obj({ secret: str('Signing secret, shown once.') }, ['secret']),
  WebhookDelivery: obj(
    {
      id: id(),
      event: str('A WebhookEvent or `ping`.'),
      status: str('Delivery outcome, e.g. delivered, failed, pending.'),
      attempts: int(),
      responseCode: { type: ['integer', 'null'] },
      createdAt: dt(),
    },
    ['id', 'event', 'status', 'attempts', 'responseCode', 'createdAt'],
  ),
  WebhookDeliveryPage: page('WebhookDelivery', 'Deliveries from the last 30 days.'),
  WebhookEnvelope: obj(
    { id: id(), type: str(), createdAt: dt(), data: { type: 'object' } },
    ['id', 'type', 'createdAt', 'data'],
    'Payload sent to customer webhooks.',
  ),
  LeadCreatedEvent: {
    allOf: [
      ref('WebhookEnvelope'),
      obj({ type: { type: 'string', const: 'lead.created' }, data: ref('Lead') }, ['type', 'data']),
    ],
  },
  ContactCreatedEvent: {
    allOf: [
      ref('WebhookEnvelope'),
      obj({ type: { type: 'string', const: 'contact.created' }, data: ref('Contact') }, [
        'type',
        'data',
      ]),
    ],
  },
  ContactUpdatedEvent: {
    allOf: [
      ref('WebhookEnvelope'),
      obj({ type: { type: 'string', const: 'contact.updated' }, data: ref('Contact') }, [
        'type',
        'data',
      ]),
    ],
  },
  PingEvent: {
    allOf: [
      ref('WebhookEnvelope'),
      obj({ type: { type: 'string', const: 'ping' }, data: { type: 'object' } }, ['type']),
    ],
  },

  // ---- sharing
  QrStyle: obj(
    {
      foreground: en(['ink', 'copper', 'custom']),
      customColour: str('Used when foreground is `custom` (#rrggbb).', {
        pattern: '^#[0-9a-fA-F]{6}$',
      }),
      background: en(['white', 'transparent']),
      errorCorrection: en(['L', 'M', 'Q', 'H']),
      showMark: bool('Kedak mark in the centre (forces error correction H).'),
      size: {
        type: 'integer',
        enum: [512, 1024, 2048],
        description: 'PNG download size in pixels.',
      },
    },
    ['foreground', 'customColour', 'background', 'errorCorrection', 'showMark', 'size'],
  ),
  SignatureSocial: obj(
    { id: id(), platform: ref('SocialPlatform'), value: str(), enabled: bool() },
    ['id', 'platform', 'value', 'enabled'],
  ),
  SignatureFields: obj(
    {
      fullName: str('At least 2 chars.'),
      jobTitle: str(),
      company: str(),
      photoUrl: nstr(),
      logoUrl: nstr(),
      phone: str(),
      email: str('Email format.'),
      website: str(),
      socials: arr(ref('SignatureSocial')),
      showProfileLink: bool(),
      buttonText: str('Required when showProfileLink is true.'),
    },
    [
      'fullName',
      'jobTitle',
      'company',
      'photoUrl',
      'logoUrl',
      'phone',
      'email',
      'website',
      'socials',
      'showProfileLink',
      'buttonText',
    ],
  ),
  SignatureSettings: obj(
    {
      template: en(['classic', 'compact', 'centered', 'banner']),
      accent: str(null, { pattern: '^#[0-9a-fA-F]{6}$' }),
      font: en(['arial', 'helvetica', 'georgia']),
      fields: ref('SignatureFields'),
      updatedAt: dt(),
    },
    ['template', 'accent', 'font', 'fields', 'updatedAt'],
  ),
  SignatureSettingsInput: obj(
    {
      template: en(['classic', 'compact', 'centered', 'banner']),
      accent: str(null, { pattern: '^#[0-9a-fA-F]{6}$' }),
      font: en(['arial', 'helvetica', 'georgia']),
      fields: ref('SignatureFields'),
    },
    ['template', 'accent', 'font', 'fields'],
  ),
  BackgroundSettings: obj(
    {
      template: en(['ink', 'copper', 'light', 'metal', 'office', 'night']),
      showQr: bool(),
      position: en(['left', 'right']),
      showPhoto: bool(),
      showLogo: bool(),
    },
    ['template', 'showQr', 'position', 'showPhoto', 'showLogo'],
  ),
  ShareSettings: obj(
    {
      qr: ref('QrStyle'),
      signature: {
        oneOf: [ref('SignatureSettings'), { type: 'null' }],
        description: 'Null until the user saves a signature.',
      },
      background: ref('BackgroundSettings'),
    },
    ['qr', 'signature', 'background'],
    'One document per profile with the three sharing tools; defaults filled in.',
  ),
  ShareSettingsUpdate: obj(
    {
      qr: ref('QrStyle'),
      signature: ref('SignatureSettingsInput'),
      background: ref('BackgroundSettings'),
    },
    null,
    'Any subset of the three groups.',
  ),
  // ---- business card designer
  PrintCardQr: obj(
    {
      show: bool(),
      position: en(['left', 'center', 'right']),
      size: en(['s', 'm', 'l']),
      dark: str('#rrggbb.', { pattern: '^#[0-9a-fA-F]{6}$' }),
      light: str('#rrggbb.', { pattern: '^#[0-9a-fA-F]{6}$' }),
    },
    ['show', 'position', 'size', 'dark', 'light'],
    '`dark` must be darker than `light` with at least 3:1 contrast (422 on `/design/<side>/qr/dark`).',
    { additionalProperties: false },
  ),
  PrintCardImage: obj(
    {
      uploadId: str('A `card-background` upload owned by the caller.'),
      url: str('Set by the server from `uploadId`; ignored on input.'),
      fit: en(['cover', 'contain']),
      position: en(['center', 'top', 'bottom', 'left', 'right']),
      overlay: en(['none', 'darken', 'lighten']),
    },
    ['uploadId', 'fit', 'position', 'overlay'],
    null,
    { additionalProperties: false },
  ),
  PrintCardSide: obj(
    {
      fields: arr(
        en(['fullName', 'jobTitle', 'company', 'phone', 'email', 'website', 'location', 'logo']),
        { uniqueItems: true, maxItems: 8 },
      ),
      align: en(['left', 'center', 'right']),
      valign: en(['top', 'middle', 'bottom']),
      scale: en(['s', 'm', 'l']),
      font: en(['sans', 'serif', 'mono']),
      qr: ref('PrintCardQr'),
      image: { oneOf: [ref('PrintCardImage'), { type: 'null' }] },
    },
    ['fields', 'align', 'valign', 'scale', 'font', 'qr', 'image'],
    null,
    { additionalProperties: false },
  ),
  PrintCardDesign: obj(
    {
      version: { type: 'integer', enum: [1] },
      size: en(['eu', 'us'], 'eu = 85 x 55 mm, us = 3.5 x 2 in.'),
      showGuides: bool(),
      template: en(['ink', 'paper', 'copper', 'minimal', 'bold', 'waves']),
      pattern: en(['none', 'glow', 'rule', 'band', 'waves']),
      colors: obj(
        {
          background: str('#rrggbb.', { pattern: '^#[0-9a-fA-F]{6}$' }),
          background2: str('#rrggbb.', { pattern: '^#[0-9a-fA-F]{6}$' }),
          gradient: bool(),
          text: str('#rrggbb.', { pattern: '^#[0-9a-fA-F]{6}$' }),
          accent: str('#rrggbb.', { pattern: '^#[0-9a-fA-F]{6}$' }),
        },
        ['background', 'background2', 'gradient', 'text', 'accent'],
        null,
        { additionalProperties: false },
      ),
      overrides: obj(
        Object.fromEntries(
          ['fullName', 'jobTitle', 'company', 'phone', 'email', 'website', 'location'].map((k) => [
            k,
            str(null, { maxLength: 120 }),
          ]),
        ),
        null,
        'Card-only text replacing the profile value (single line, at most 120 characters).',
        { additionalProperties: false },
      ),
      front: ref('PrintCardSide'),
      back: ref('PrintCardSide'),
    },
    [
      'version',
      'size',
      'showGuides',
      'template',
      'pattern',
      'colors',
      'overrides',
      'front',
      'back',
    ],
    'Business card design (every key whitelisted; at most 16 KB as JSON).',
    { additionalProperties: false },
  ),
  PrintCardQuota: obj(
    {
      limit: {
        type: ['integer', 'null'],
        description: 'Downloads per calendar month (UTC); null = unlimited.',
      },
      used: int(),
      remaining: { type: ['integer', 'null'] },
      resetsAt: dt(),
    },
    ['limit', 'used', 'remaining', 'resetsAt'],
  ),
  PrintCard: obj(
    {
      profileId: id(),
      design: {
        oneOf: [ref('PrintCardDesign'), { type: 'null' }],
        description: 'Null until first saved; the designer starts from its defaults.',
      },
      updatedAt: ndt(),
      quota: ref('PrintCardQuota'),
    },
    ['profileId', 'design', 'updatedAt', 'quota'],
  ),
  PrintCardSaved: obj({ profileId: id(), design: ref('PrintCardDesign'), updatedAt: dt() }, [
    'profileId',
    'design',
    'updatedAt',
  ]),
  PrintCardSave: obj({ design: ref('PrintCardDesign') }, ['design']),
  PrintCardDownloadRequest: obj({ format: en(['pdf', 'png']), size: en(['eu', 'us']) }, [
    'format',
    'size',
  ]),
  GoogleWalletPass: obj(
    { saveUrl: str('https://pay.google.com/gp/v/save/{jwt}', { format: 'uri' }) },
    ['saveUrl'],
  ),
  ApplePassRegistration: obj({ pushToken: str('APNs push token for the device.') }, ['pushToken']),
  ApplePassSerials: obj({ serialNumbers: arr(str()), lastUpdated: str() }, [
    'serialNumbers',
    'lastUpdated',
  ]),
  ApplePassLog: obj({ logs: arr(str()) }, ['logs']),

  // ---- cards
  CardStatus: en(['active', 'unassigned', 'lost', 'deactivated']),
  NfcCard: obj(
    {
      id: id(),
      serial: str(
        'Random support id printed on the card, e.g. KD-4F2A-9C7X (last character is a check). Not a secret, never a credential.',
      ),
      label: str('1-40 chars.'),
      finish: en(['Black', 'Silver', 'Gold', 'Signature']),
      status: ref('CardStatus'),
      profileId: nid(),
      memberId: { ...nid(), description: 'Team member the card is assigned to (team cards).' },
      taps: int(),
      lastTapAt: ndt(),
      registeredAt: dt(),
    },
    [
      'id',
      'serial',
      'label',
      'finish',
      'status',
      'profileId',
      'memberId',
      'taps',
      'lastTapAt',
      'registeredAt',
    ],
  ),
  NfcCardPage: page('NfcCard', 'Page of cards.'),
  NfcCardList: obj({ data: arr(ref('NfcCard')) }, ['data']),
  CardRegisterRequest: obj({
    activationCode: str(
      'Single-use code from the packaging, e.g. ABCD-EFGH-JKMN (case, spaces and dashes ignored). Send this or tapToken.',
    ),
    tapToken: str('Token from the tapped card URL /c/{token}. Send this or activationCode.'),
    label: str(null, { minLength: 1, maxLength: 40 }),
    profileId: id(),
  }),
  CardActivationRequest: obj({ tapToken: str('Token from the card URL /c/{token}.') }, [
    'tapToken',
  ]),
  CardActivation: obj(
    {
      state: str('ready (unclaimed) | yours (already in this account)'),
      serial: str(),
      finish: str('ready only.'),
      cardId: str('yours only.'),
    },
    ['state', 'serial'],
  ),
  CardRedirect: obj(
    { kind: str('profile | unavailable (no reason is ever given)'), slug: str('profile only.') },
    ['kind'],
  ),
  CardUpdateRequest: obj(
    { label: str(null, { minLength: 1, maxLength: 40 }), profileId: nid(), memberId: nid() },
    null,
    'Any subset. Assigning a profile/member to an unassigned card makes it active; clearing both makes it unassigned.',
  ),
  CardStatusRequest: obj({ action: en(['lose', 'deactivate', 'reactivate']) }, ['action']),

  // ---- billing
  SubscriptionStatus: en(['active', 'trialing', 'past_due', 'canceled']),
  Subscription: obj(
    {
      plan: ref('PlanKey'),
      status: ref('SubscriptionStatus'),
      seats: int('Team plan: seats bought.'),
      currentPeriodEnd: ndt(),
      cancelAtPeriodEnd: bool(),
    },
    ['plan', 'status', 'seats', 'currentPeriodEnd', 'cancelAtPeriodEnd'],
  ),
  PlanLimits: obj(
    {
      profiles: { type: ['integer', 'null'] },
      contacts: { type: ['integer', 'null'] },
      galleryImages: { type: ['integer', 'null'] },
      teamSeats: { type: ['integer', 'null'] },
      printCardDownloads: {
        type: ['integer', 'null'],
        description:
          'Business card designer downloads per calendar month (UTC), per member on Team.',
      },
    },
    ['profiles', 'contacts', 'galleryImages', 'teamSeats', 'printCardDownloads'],
    '`null` = unlimited.',
  ),
  Plan: obj(
    {
      key: ref('PlanKey'),
      name: str(),
      audience: en(['individual', 'team']),
      prices: obj(
        { month: ref('Money'), year: ref('Money') },
        ['month', 'year'],
        'Price per month (per member for Team) for each billing interval; year = charged per year.',
      ),
      yearlyDiscountPercent: int('Percentage saved with yearly billing (e.g. 20).', {
        minimum: 0,
        maximum: 100,
      }),
      perMember: bool(),
      features: arr(ref('FeatureKey')),
      limits: ref('PlanLimits'),
    },
    [
      'key',
      'name',
      'audience',
      'prices',
      'yearlyDiscountPercent',
      'perMember',
      'features',
      'limits',
    ],
  ),
  PlanList: obj({ data: arr(ref('Plan')) }, ['data']),
  OverrideMode: en(['grant', 'revoke']),
  FeatureAccess: obj(
    {
      allowed: bool(),
      reason: { oneOf: [en(['flag-off', 'not-in-plan', 'revoked']), { type: 'null' }] },
      source: { oneOf: [en(['plan', 'grant']), { type: 'null' }] },
    },
    ['allowed', 'reason', 'source'],
  ),
  Entitlements: obj(
    {
      plan: ref('PlanKey'),
      overrides: {
        type: 'object',
        propertyNames: ref('FeatureKey'),
        additionalProperties: ref('OverrideMode'),
        description: 'Per-account exceptions set by Kedak support.',
      },
      flags: {
        type: 'object',
        propertyNames: ref('FeatureKey'),
        additionalProperties: { type: 'boolean' },
        description: 'Global flag overrides (rollouts); missing keys use the catalog default.',
      },
      limits: ref('PlanLimits'),
      features: {
        type: 'object',
        propertyNames: ref('FeatureKey'),
        additionalProperties: ref('FeatureAccess'),
        description:
          'Computed result per feature: `allowed = flag on AND (override = grant OR (plan includes AND override != revoke))`.',
      },
    },
    ['plan', 'overrides', 'flags', 'limits', 'features'],
  ),
  CheckoutRequest: obj(
    {
      plan: ref('PlanKey'),
      interval: en(['month', 'year']),
      seats: int(null, { minimum: 1 }),
      provider: en(['stripe', 'paystack']),
      successUrl: str(null, { format: 'uri' }),
      cancelUrl: str(null, { format: 'uri' }),
    },
    ['plan', 'interval', 'provider', 'successUrl', 'cancelUrl'],
  ),
  CheckoutResult: obj({ checkoutUrl: str('Hosted checkout URL.', { format: 'uri' }) }, [
    'checkoutUrl',
  ]),
  PortalRequest: obj({ returnUrl: str(null, { format: 'uri' }) }, ['returnUrl']),
  PortalResult: obj({ portalUrl: str(null, { format: 'uri' }) }, ['portalUrl']),
  BillingWebhookPayload: {
    type: 'object',
    description:
      'Provider-specific event payload (Stripe event / Paystack event). Verified with the provider signature header.',
    additionalProperties: true,
  },
  EntitlementOverrideRequest: obj(
    { mode: ref('OverrideMode'), reason: str(null, { minLength: 1 }), expiresAt: ndt() },
    ['mode', 'reason'],
  ),
  FlagRequest: obj({ enabled: bool() }, ['enabled']),
  Flag: obj({ feature: ref('FeatureKey'), enabled: bool() }, ['feature', 'enabled']),

  // ---- team
  TeamRoleKey: en(['owner', 'admin', 'manager', 'member']),
  TeamPermission: en(PERMISSIONS),
  TeamRole: obj(
    {
      key: ref('TeamRoleKey'),
      name: str(),
      description: str(),
      permissions: arr(ref('TeamPermission')),
      locked: bool('Owner cannot be edited.'),
    },
    ['key', 'name', 'description', 'permissions', 'locked'],
  ),
  TeamRoleList: obj({ data: arr(ref('TeamRole')) }, ['data']),
  RoleEdit: obj(
    {
      key: ref('TeamRoleKey'),
      description: str(null, { minLength: 3, maxLength: 140 }),
      permissions: arr(ref('TeamPermission')),
    },
    ['key', 'description', 'permissions'],
  ),
  RolesSaveRequest: obj({ roles: arr(ref('RoleEdit')) }, ['roles']),
  MemberStatus: en(['active', 'invited', 'suspended']),
  TeamMember: obj(
    {
      id: id(),
      fullName: str(),
      email: str(),
      jobTitle: str(),
      photoUrl: nstr(),
      role: ref('TeamRoleKey'),
      status: ref('MemberStatus'),
      profileId: nid(),
      joinedAt: ndt(),
      invitedAt: dt(),
      stats: obj({ views: int(), exchanges: int(), leads: int() }, ['views', 'exchanges', 'leads']),
      lastActiveAt: ndt(),
    },
    [
      'id',
      'fullName',
      'email',
      'jobTitle',
      'photoUrl',
      'role',
      'status',
      'profileId',
      'joinedAt',
      'invitedAt',
      'stats',
      'lastActiveAt',
    ],
  ),
  TeamMemberPage: page('TeamMember', 'Page of members.'),
  Team: obj(
    {
      id: id(),
      name: str('2-60 chars.', { minLength: 2, maxLength: 60 }),
      logoUrl: nstr(),
      plan: {
        ...en(['starter', 'business', 'enterprise']),
        description:
          'Team plan tier. Billing plan is `team` (see Subscription); the tier names come from the frontend Team type.',
      },
      seats: int(),
    },
    ['id', 'name', 'logoUrl', 'plan', 'seats'],
  ),
  TeamCreateRequest: obj(
    {
      name: str(null, { minLength: 2, maxLength: 60 }),
      logo: { ...id(), description: 'Upload id.' },
    },
    ['name'],
  ),
  TeamUpdateRequest: obj(
    { name: str(null, { minLength: 2, maxLength: 60 }), logoUrl: nstr() },
    null,
    'Any subset.',
  ),
  TeamPlanRequest: obj({ plan: ref('Team/properties/plan'), seats: int(null, { minimum: 1 }) }, [
    'plan',
    'seats',
  ]),
  TeamPlanResult: {
    oneOf: [ref('CheckoutResult'), ref('Team')],
    description: '`{ checkoutUrl }` when payment is needed, else the updated Team.',
  },
  TeamDeleteRequest: obj({ confirmName: str('Must equal the team name.') }, ['confirmName']),
  TeamContext: obj(
    {
      team: ref('Team'),
      me: ref('TeamMember'),
      role: ref('TeamRole'),
      permissions: arr(ref('TeamPermission')),
    },
    ['team', 'me', 'role', 'permissions'],
  ),
  TeamActivity: obj(
    {
      id: id(),
      memberId: id(),
      kind: en(['joined', 'lead', 'exchange', 'card-assigned', 'profile-updated', 'invited']),
      summary: str(),
      createdAt: dt(),
    },
    ['id', 'memberId', 'kind', 'summary', 'createdAt'],
  ),
  TeamActivityPage: page('TeamActivity', 'Page of team activity.'),
  MemberUpdateRequest: obj(
    { role: ref('TeamRoleKey'), status: en(['suspended', 'active']) },
    null,
    'Send `role` (needs roles.assign) or `status` (needs members.remove); not both.',
  ),
  BulkRoleRequest: obj({ ids: arr(id(), { minItems: 1 }), role: ref('TeamRoleKey') }, [
    'ids',
    'role',
  ]),
  BulkRoleResult: obj(
    {
      updated: arr(ref('TeamMember')),
      skipped: arr(obj({ id: id(), fullName: str(), reason: str() }, ['id', 'fullName', 'reason'])),
    },
    ['updated', 'skipped'],
  ),
  InviteRequest: obj(
    {
      fullName: str(null, { minLength: 2 }),
      email: str(null, { format: 'email' }),
      role: { ...ref('TeamRoleKey'), description: 'Never `owner` by invitation.' },
    },
    ['fullName', 'email', 'role'],
  ),
  InvitationLookup: obj(
    {
      teamName: str(),
      inviterName: str(),
      email: str(),
      role: ref('TeamRoleKey'),
      expiresAt: dt(),
    },
    ['teamName', 'inviterName', 'email', 'role', 'expiresAt'],
  ),
  InvitationAcceptRequest: obj({ token: str() }, ['token']),
  TeamContact: {
    allOf: [
      ref('Contact'),
      obj(
        {
          shared: bool(
            'Visible to the whole team, or only to the owner and `contacts.view-all` roles.',
          ),
        },
        ['shared'],
      ),
    ],
  },
  TeamContactPage: obj(
    { data: arr(ref('TeamContact')), total: int(), page: int(), pageSize: int() },
    ['data', 'total', 'page', 'pageSize'],
    'Page-number pagination (cursor pagination is an acceptable future change).',
  ),
  TeamContactUpdateRequest: obj(
    { ownerId: { ...id(), description: 'Active member id.' }, shared: bool() },
    null,
    'Any subset: `ownerId` needs contacts.view-all; `shared` needs contact owner or contacts.view-all.',
  ),
  TeamCardUpdateRequest: obj(
    {
      memberId: { ...nid(), description: 'Active member id, or null to unassign.' },
      status: en(['active', 'lost', 'deactivated']),
    },
    null,
    'Send `memberId` or `status`.',
  ),
  MemberMetrics: obj({ views: int(), exchanges: int(), leads: int() }, [
    'views',
    'exchanges',
    'leads',
  ]),
  TeamAnalytics: obj(
    {
      range: ref('AnalyticsRange'),
      totals: obj({ views: int(), exchanges: int(), leads: int(), activeMembers: int() }, [
        'views',
        'exchanges',
        'leads',
        'activeMembers',
      ]),
      previous: obj({ views: int(), exchanges: int(), leads: int(), activeMembers: int() }, [
        'views',
        'exchanges',
        'leads',
        'activeMembers',
      ]),
      members: arr({
        allOf: [
          ref('MemberMetrics'),
          obj(
            {
              memberId: id(),
              fullName: str(),
              jobTitle: str(),
              photoUrl: nstr(),
              role: ref('TeamRoleKey'),
              status: ref('MemberStatus'),
              previous: ref('MemberMetrics'),
            },
            ['memberId', 'fullName', 'jobTitle', 'photoUrl', 'role', 'status', 'previous'],
          ),
        ],
      }),
    },
    ['range', 'totals', 'previous', 'members'],
  ),

  // --- Demo access (request-and-approve, read-only) ---
  DemoTeamSize: en(['1-10', '11-50', '51-200', '201-1000', '1000+'], 'Team size band.'),
  DemoRequestInput: obj(
    {
      name: str('2-120 characters.', { minLength: 2, maxLength: 120 }),
      email: str(
        'Work email; lowercased. Reserved and known throwaway domains are refused (422 `disposable` / `invalid`).',
        { format: 'email', maxLength: 254 },
      ),
      company: str(null, { minLength: 1, maxLength: 120 }),
      teamSize: ref('DemoTeamSize'),
      message: str('Optional.', { maxLength: 1000 }),
      source: str('Page that linked to the form: demo, teams, pricing, landing.', {
        maxLength: 30,
      }),
      website: str(
        'Honeypot: leave empty. A filled value gets the same 201 and nothing is stored.',
      ),
    },
    ['name', 'email', 'company', 'teamSize'],
  ),
  DemoRequestReceived: obj(
    { status: en(['received']) },
    ['status'],
    'The same answer for a new, duplicate or honeypot request.',
  ),
  DemoSessionInput: obj(
    { token: str('The one-time token from the approval email link (/demo/{token}).') },
    ['token'],
  ),
  DemoSession: obj(
    { user: ref('User'), expiresAt: dt(), demo: obj({ endsAt: dt() }, ['endsAt']) },
    ['user', 'expiresAt', 'demo'],
    'A read-only demo session of the shared demo workspace (HTTP-only JWT cookies set).',
  ),
}

module.exports = {
  schemas,
  ref,
  str,
  obj,
  arr,
  int,
  bool,
  en,
  nstr,
  FEATURES,
  PERMISSIONS,
  filtersProps,
}
