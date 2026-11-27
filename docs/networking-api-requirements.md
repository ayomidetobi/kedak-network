# Kedak Connect: API requirements

Kedak Connect (the networking app, served on its own subdomain) is **frontend-only** for now.
Every screen works against mock services in `src/services/*.ts` that store data in the
browser (`localStorage`). This document lists the API each service needs, so the backend can be
built in a separate phase and each mock swapped for HTTP calls without touching views.

> **None of these endpoints exist yet.** They are proposals, not assumptions.

## How to swap a mock for the real API

1. Each service function (e.g. `listContacts` in `src/services/contacts.ts`) has the same
   signature the HTTP version should have, and a `TODO(api)` naming its endpoints below.
2. Replace the body with an HTTP call (add an axios client like the shop's
   `kedak-bank-card/src/services/api/client.ts`) and map problem responses to `ServiceError`
   (`code`, `message`, `fields`).
3. Features that need the server for side effects (wallet passes, Zapier, invites, emails)
   currently throw `PendingIntegrationError`; the UI shows a "coming with the API" panel. Remove
   the throw when the endpoint exists.
4. Delete `src/services/mock/` when nothing imports it.

## Conventions (match the existing Kedak API)

- Base path: `/api/v1/connect/...` on the Kedak Django API (same service as the shop), proxied
  by Netlify so auth cookies stay first-party.
- Auth: the shop's HTTP-only JWT cookies (`/auth/*`). "Session" below means a signed-in user.
- JSON fields are camelCase; dates are ISO 8601; ids are opaque strings.
- Errors: RFC 9457 problem JSON with `code`, `detail` and `errors[{pointer, code, message}]`
  (422 for validation, 404 not found, 403 forbidden, 409 conflict, 429 throttled).
- Lists: cursor pagination `{ data: [...], nextCursor }` with `limit` (1–100), `q`, `sort` and
  filters as query parameters.
- Uploads: `multipart/form-data`; responses return stored file URLs (signed where private).
- Every write is audited (`record_audit`), like the shop.

The TypeScript shapes referenced below are in `src/types/network.ts`.

---

## Authentication

Kedak Connect should share accounts with the Kedak shop: one login for both.

| Feature        | Endpoint (proposed / existing)          | Method | Auth    |
| -------------- | --------------------------------------- | ------ | ------- |
| Sign up        | `/auth/signup` (exists in the shop API) | POST   | none    |
| Log in         | `/auth/login` (exists)                  | POST   | none    |
| Log out        | `/auth/logout` (exists)                 | POST   | session |
| Current user   | `/auth/me` (exists)                     | GET    | session |
| Google sign-in | `/auth/google` (exists)                 | POST   | none    |
| Password reset | `/auth/password/reset` (exists)         | POST   | none    |

Backend work: add the Connect subdomain to `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS` and
`FRONTEND_URL`-style settings (reset links must point at the right site), and add it to the
Google OAuth client's authorised JavaScript origins. Mock: `src/services/auth.ts`.

---

## Profiles

A user owns one or more profiles (`Profile`), exactly one primary. Mock:
`src/services/profiles.ts`.

| Feature               | Endpoint                                               | Method           | Request                                                         | Response                        |
| --------------------- | ------------------------------------------------------ | ---------------- | --------------------------------------------------------------- | ------------------------------- |
| List my profiles      | `/connect/profiles`                                    | GET              | –                                                               | `{ data: Profile[] }`           |
| Create profile        | `/connect/profiles`                                    | POST             | `{ label, fullName?, copyFromId? }`                             | `Profile` (201)                 |
| Get profile           | `/connect/profiles/{id}`                               | GET              | –                                                               | `Profile`                       |
| Update profile        | `/connect/profiles/{id}`                               | PATCH            | `ProfileInput` (any subset)                                     | `Profile`                       |
| Delete profile        | `/connect/profiles/{id}`                               | DELETE           | –                                                               | 204; 409 `last_profile`         |
| Make primary          | `/connect/profiles/{id}/primary`                       | POST             | –                                                               | `{ data: Profile[] }`           |
| Username availability | `/connect/profiles/slug-availability?slug=&profileId=` | GET              | –                                                               | `{ slug, available, problem }`  |
| Upload image/file     | `/connect/uploads`                                     | POST (multipart) | `file`, `purpose` (`photo`, `cover`, `logo`, `gallery`, `file`) | `{ id, url, name, size, type }` |

Rules: `slug` is unique across all users, 3–40 chars `[a-z0-9-]`, not starting/ending with `-`
(422 `invalid_slug`, 409 `slug_taken`). Ordering of `socialLinks`, `customLinks`, `gallery`,
`videos`, `files` is the array order sent in PATCH. Size limits: images 5 MB (PNG/JPEG/WebP),
files 10 MB; virus-scan files before serving. Session required; users only see their own
profiles (team admins with `profiles.edit-team`, see Team).

### Public profile (`/@{slug}`)

| Feature        | Endpoint                                 | Method | Auth     | Response                   |
| -------------- | ---------------------------------------- | ------ | -------- | -------------------------- |
| Public profile | `/connect/public/profiles/{slug}`        | GET    | **none** | public subset of `Profile` |
| Record event   | `/connect/public/profiles/{slug}/events` | POST   | none     | 202                        |

- Must work for **signed-in and signed-out visitors alike**. Never require login.
- Returns only public fields: no account id, account email or settings the owner hasn't put on
  the profile. 404 when the slug doesn't exist or the profile is unpublished.
- **Independent of discoverability**: a non-discoverable profile still loads here.
- Events body: `{ kind: 'view' | 'click' | 'save-contact', linkId?, source?: 'nfc'|'qr'|'link'|'wallet'|'email-signature' }`.
  Throttle per IP; deduplicate views per visitor per day. Feeds Analytics.
- vCard download can stay client-side (`toVCard` in `src/services/contacts.ts`).

---

## Contacts, notes and tags

Mock: `src/services/contacts.ts`. Session required; owner-scoped (team rules below).

| Feature           | Endpoint                                                                              | Method        | Request                                         | Response                          |
| ----------------- | ------------------------------------------------------------------------------------- | ------------- | ----------------------------------------------- | --------------------------------- |
| List contacts     | `/connect/contacts?q=&tagIds=&source=&favourites=&sort=recent\|name\|company&cursor=` | GET           | –                                               | `{ data: Contact[], nextCursor }` |
| Create contact    | `/connect/contacts`                                                                   | POST          | `ContactInput`                                  | `Contact` (201)                   |
| Get contact       | `/connect/contacts/{id}`                                                              | GET           | –                                               | `Contact`                         |
| Update contact    | `/connect/contacts/{id}`                                                              | PATCH         | `ContactInput`                                  | `Contact`                         |
| Delete contact(s) | `/connect/contacts/{id}` / `/connect/contacts/bulk-delete`                            | DELETE / POST | `{ ids }`                                       | 204                               |
| Bulk tag          | `/connect/contacts/bulk-tags`                                                         | POST          | `{ contactIds, add: tagId[], remove: tagId[] }` | 204                               |
| Add note          | `/connect/contacts/{id}/notes`                                                        | POST          | `{ body }` (≤ 2000 chars)                       | `Contact`                         |
| Delete note       | `/connect/contacts/{id}/notes/{noteId}`                                               | DELETE        | –                                               | `Contact`                         |
| List tags         | `/connect/tags`                                                                       | GET           | –                                               | `{ data: Tag[] }`                 |
| Create/update tag | `/connect/tags`, `/connect/tags/{id}`                                                 | POST / PATCH  | `{ name (1–24), colour }`                       | `Tag`; 409 `duplicate`            |
| Delete tag        | `/connect/tags/{id}`                                                                  | DELETE        | –                                               | 204 (removed from contacts)       |

Validation: `fullName` required (≥ 2), email format, website `https://`. Notes are private to
the owner (never exposed to team members unless shared explicitly).

## Leads (contact exchange / lead capture)

Mock: `src/services/leads.ts`.

| Feature                       | Endpoint                                       | Method | Auth     | Request          | Response                       |
| ----------------------------- | ---------------------------------------------- | ------ | -------- | ---------------- | ------------------------------ |
| Submit details from a profile | `/connect/public/profiles/{slug}/leads`        | POST   | **none** | `LeadSubmission` | 201                            |
| List leads                    | `/connect/leads?q=&status=&profileId=&cursor=` | GET    | session  | –                | `{ data: Lead[], nextCursor }` |
| Get lead                      | `/connect/leads/{id}`                          | GET    | session  | –                | `Lead`                         |
| Update status                 | `/connect/leads/{id}`                          | PATCH  | session  | `{ status }`     | `Lead`                         |
| Delete lead                   | `/connect/leads/{id}`                          | DELETE | session  | –                | 204                            |
| Save to contacts              | `/connect/leads/{id}/convert`                  | POST   | session  | –                | `Lead` (with `contactId`)      |

Public submission: only when the profile's `leadCapture.enabled`; validate name and email
(and optional fields the owner enabled); throttle per IP and per profile; add a spam check
(honeypot field or Turnstile/reCAPTCHA). Notify the owner (email or push, respecting cost limits).

---

## People discovery

<a id="people-discovery"></a>

Mock: `src/services/discovery.ts`. **Search visibility and profile accessibility are two
independent settings:**

| Setting      | Field                                      | Controls                                     | Doesn't control                                           |
| ------------ | ------------------------------------------ | -------------------------------------------- | --------------------------------------------------------- |
| Discoverable | `Profile.discoverable` (default **false**) | Appearing in search, filters and suggestions | Whether `/@{slug}` loads                                  |
| Published    | `Profile.isPublished`                      | Whether `/@{slug}` loads at all              | Search (unpublished profiles are never searchable either) |

| Feature             | Endpoint                                                            | Method | Auth    | Response                                  |
| ------------------- | ------------------------------------------------------------------- | ------ | ------- | ----------------------------------------- |
| Search people       | `/connect/directory/search?q=&industry=&location=&company=&cursor=` | GET    | session | `{ data: DirectoryPerson[], nextCursor }` |
| Filter options      | `/connect/directory/facets`                                         | GET    | session | `{ industries, locations, companies }`    |
| Suggestions         | `/connect/directory/suggestions?limit=`                             | GET    | session | `{ data: DirectoryPerson[] }`             |
| Set discoverability | `PATCH /connect/profiles/{id}` with `{ discoverable }`              | PATCH  | session | `Profile`                                 |

Backend must:

- Store `discoverable` per profile and **exclude** non-discoverable or unpublished profiles in
  the query itself (never filter client-side), for search, facets and suggestions alike.
- Keep `/connect/public/profiles/{slug}` working regardless of `discoverable`.
- Return only public card fields in results (`slug, fullName, jobTitle, company, industry,
location, bio, photoUrl, accent`), never account email, phone or private notes.
- Search `q` across name, job title, company, industry and location (Postgres full-text or
  trigram index); paginate; throttle to prevent scraping (per user and per IP).
- Suggestions: same industry or city as the user's primary profile; exclude the user and
  people already in their contacts.

---

## Plans and entitlements

<a id="plans-and-entitlements"></a>

Kedak Connect is a subscription: **Free** and **Pro** for individuals, **Team** for teams. What an
account can use is decided by one rule, implemented on the server and mirrored in the UI
(`src/features/access.ts`):

> **allowed = flag on AND (override = grant OR (plan includes feature AND override ≠ revoke))**

- **Feature catalog** (`src/features/catalog.ts`): every feature key, its label and the plans that
  include it. The server owns the same table (a `features` config or table); changing which plans
  include a feature is a one-line change there.
- **Limits** (`src/features/plans.ts`): profiles, contacts, gallery images, team seats and print
  card downloads per plan (`null` = unlimited). The server enforces them on create (409
  `limit_reached` with the limit). `printCardDownloads` is per calendar month (UTC): Free 0,
  Pro 30, Team 30 per member (see [Business card designer](#business-card-designer)).
- **Per-account overrides**: Kedak support grants or revokes one feature for one account
  (trials, special deals, abuse). Stored with who set it, why and an optional expiry.
- **Global flags**: turn a feature off for everyone (rollouts, incidents). Build-time defaults via
  `VITE_FEATURE_FLAGS`; the server's flags win.
- Every gated endpoint checks access server-side and returns 403 `feature_not_in_plan` /
  `feature_disabled` / `feature_revoked` (problem JSON with `feature` and `requiredPlan`).

| Feature                  | Endpoint                                                     | Method | Auth               | Request                                                                                              | Response                                                                                                                                                                                                           |
| ------------------------ | ------------------------------------------------------------ | ------ | ------------------ | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Current access           | `/connect/entitlements`                                      | GET    | session            | –                                                                                                    | `{ plan, overrides: {feature: 'grant'\|'revoke'}, flags: {feature: bool}, limits: {profiles, contacts, galleryImages, teamSeats, printCardDownloads}, features: {feature: {allowed, reason, source}} }`            |
| Subscription             | `/connect/subscription`                                      | GET    | session            | –                                                                                                    | `{ plan, status: active\|trialing\|past_due\|canceled, seats, currentPeriodEnd, cancelAtPeriodEnd }`                                                                                                               |
| Plan catalogue           | `/connect/plans`                                             | GET    | none               | –                                                                                                    | `{ data: [{ key, name, audience, prices: { month: Money, year: Money }, yearlyDiscountPercent, perMember, features: FeatureKey[], limits }] }` (yearly = monthly price less `yearlyDiscountPercent`, currently 20) |
| Start / change plan      | `/connect/subscription/checkout`                             | POST   | session            | `{ plan, interval: 'month'\|'year', seats?, provider: 'stripe'\|'paystack', successUrl, cancelUrl }` | `{ checkoutUrl }` (hosted checkout)                                                                                                                                                                                |
| Manage billing           | `/connect/subscription/portal`                               | POST   | session            | `{ returnUrl }`                                                                                      | `{ portalUrl }`                                                                                                                                                                                                    |
| Cancel at period end     | `/connect/subscription/cancel`                               | POST   | session            | –                                                                                                    | `Subscription`                                                                                                                                                                                                     |
| Billing webhooks         | `/connect/billing/webhooks/{provider}`                       | POST   | provider signature | provider payload                                                                                     | 200                                                                                                                                                                                                                |
| Set override (support)   | `/connect/admin/accounts/{accountId}/entitlements/{feature}` | PUT    | Kedak staff        | `{ mode: 'grant'\|'revoke', reason, expiresAt? }`                                                    | entitlements                                                                                                                                                                                                       |
| Clear override (support) | `/connect/admin/accounts/{accountId}/entitlements/{feature}` | DELETE | Kedak staff        | –                                                                                                    | 204                                                                                                                                                                                                                |
| Set global flag (staff)  | `/connect/admin/flags/{feature}`                             | PUT    | Kedak staff        | `{ enabled }`                                                                                        | `{ feature, enabled }`                                                                                                                                                                                             |

Notes: subscription state changes only from verified billing webhooks (never from the client).
Team plans: the subscription belongs to the team; members inherit the team's plan. Downgrades keep
data but lock creation beyond the new limits (e.g. extra profiles become read-only). Public profile
responses include only public-facing results (e.g. `showKedakBadge`). Audit every override and
flag change. Mock: `src/services/subscription.ts`; preview tools on the Plans page change the
plan and overrides in this browser only.

## Demo access

<a id="demo-access"></a>

Prospects (usually teams) ask for a demo on the public site; Kedak staff approve it in Ops
([ops brief › Demo requests](ops-api-requirements.md#demo-requests)); the approval email holds a
one-time link that opens a **read-only** session of one shared demo workspace (`demo@kedak.site`,
Team plan, fictional `example.com` data). Live in `kedak-bank-api/apps/connect_demo`.

| Endpoint                 | Method | Auth               | Notes                                         |
| ------------------------ | ------ | ------------------ | --------------------------------------------- |
| `/connect/demo-requests` | POST   | none               | Request form. Always 201 `{ status }`.        |
| `/connect/demo/sessions` | POST   | none (CSRF header) | `{ token }` -> demo session (JWT cookies).    |
| `/auth/me`               | GET    | session            | Adds `demo: { endsAt }` on demo sessions only |

**Request** `{ name, email, company, teamSize, message?, source?, website? }`. `teamSize` is
`1-10 | 11-50 | 51-200 | 201-1000 | 1000+`; `message` at most 1000 characters; `source` is the page
that linked to the form (`demo`, `teams`, `pricing`, `landing`). 422 field errors (`/email` code
`invalid` or `disposable`: reserved and known throwaway domains, checked offline). No enumeration:
a duplicate open request (pending, or approved with a live link or session), an email over its
daily quota (3) and a filled honeypot (`website`) all get the same 201 and create nothing. Throttled
3/min and 10/day per IP (the cache key is a hash; no IP is stored). No email to the requester (cost):
the page confirms on screen. Kedak staff get one notification email per new request.

**Sign-in link** `{CONNECT_FRONTEND_URL}/demo/{token}`: 32 random bytes, only the SHA-256 stored,
single use, valid 72 hours unused. The page never consumes the token on load (mail scanners open
links); the visitor presses "Open the demo", which posts it. Errors: 404 `demo_link_invalid`,
410 `demo_link_used` | `demo_link_expired` | `demo_access_revoked`, 409 `demo_workspace_missing`, 429. The session ends 7 days after the first use, or when staff revoke it.

**Read-only, enforced by the server in every API** (Connect and the shop): the JWTs carry a
`demo_access` claim; any request authenticated with it that is not GET/HEAD/OPTIONS answers
**403 `demo_read_only`** ("This is a read-only demo: changes aren't saved."), except
`POST /auth/logout`. Token refresh keeps the claim and caps every token at the demo's end. A
revoked or ended demo answers **401 `demo_ended`** (checked on each request, cached up to 60 s,
cleared on revoke). The demo owner can't sign in with a password or Google. No email (account
mail such as password reset or verification, team invitations, demo emails) is ever sent to a
demo workspace address (owner, seeded team accounts, member and invitation addresses); the
endpoints answer as usual. Staff accounts never get demo sessions.

**Discovery:** a demo session (an unverified prospect) only sees the demo workspace's own people
in search, facets, counts and suggestions, and can't save anyone else (facets are cached per
scope). On production the demo people aren't discoverable, so the demo directory is empty.

**Client:** when `/auth/me` has `demo`, the app shows the demo banner on every workspace page,
refuses unsafe requests itself (no network call; `services/demoStatus.ts`), disables saving
controls page-wide (`services/demoLock.ts`: form submits, uploads, switches, drag-to-reorder;
ActionButton save/delete) with the title "Read-only demo", and shows one toast per burst of
refusals. Navigation, filters, search, tabs, previews and downloads keep working. The business
card designer edits a local, unsaved copy (no autosave, no upload; "Demo: changes aren't saved")
and Download is disabled, since it counts against the monthly allowance.

## Module sections

Each module's detailed requirements, merged from the module builders' notes. Where a
module refines a core section above, the module text is the more specific one (noted inline).

---

<a id="module-profiles"></a>

## Profiles: customisation, media and public page

Extends the **Profiles**, **Public profile** and **Leads** sections of
this document (read that first; endpoints listed there are not repeated
unless the module needs more behaviour). Mock: `src/services/profiles.ts` (plus `team.ts` for the
team directory). Shapes are in `src/types/network.ts`. All paths are under `/api/v1`.

> None of these endpoints exist yet. They are proposals.

### Endpoints the module needs beyond the main doc

| Feature                        | Proposed endpoint                                                                                      | Method         | Request                                                                                   | Response                                                           | Auth               | Backend functionality                                                                                                                                                                                                                                                       | Notes                                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------------------ | -------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Duplicate a profile            | `/connect/profiles/{id}/duplicate`                                                                     | POST           | – (optional `{ label }`)                                                                  | `Profile` (201)                                                    | session (owner)    | Deep-copies the profile with new ids for links and media, label `"{label} copy"`, `isPrimary: false`, `isPublished: false`, a fresh unique slug. Copies stored files (or references them with copy-on-write).                                                               | Mock: `duplicateProfile`. The list page uses it.                                                            |
| Create from a copy             | `/connect/profiles`                                                                                    | POST           | `{ label, fullName?, copyFromId? }`                                                       | `Profile` (201)                                                    | session            | Same deep copy as duplicate when `copyFromId` is set, but stays published like the source. 422 `invalid` with `errors[/label]` when the label is empty or > 30 chars.                                                                                                       | Already in the main doc; validation detail added here.                                                      |
| List order                     | `/connect/profiles`                                                                                    | GET            | –                                                                                         | `{ data: Profile[] }`                                              | session            | Primary first, then `createdAt` ascending.                                                                                                                                                                                                                                  | Mock sorts the same way.                                                                                    |
| Typed uploads                  | `/connect/uploads`                                                                                     | POST multipart | `file`, `purpose` = `photo` \| `cover` \| `logo` \| `company-logo` \| `gallery` \| `file` | `{ id, url, name, size, type, width?, height? }`                   | session            | Per purpose: images PNG/JPEG/WebP/GIF ≤ 5 MB, re-encoded to WebP and resized (photo 480 px, logo 320 px, cover 1200 px, gallery 1000 px longest side, plus a 2× variant); strip EXIF (location!). Files ≤ 10 MB, virus-scanned before the URL is served; block executables. | Mock: `uploadImage(file, purpose)` (canvas resize, 1.5 MB cap) and `uploadFile` (2 MB cap) store data URLs. |
| Delete unused uploads          | (background job)                                                                                       | –              | –                                                                                         | –                                                                  | –                  | Uploads not referenced by any profile 24 h after upload are deleted. Removing an image from a profile in PATCH releases it.                                                                                                                                                 | No endpoint: housekeeping.                                                                                  |
| Public team directory          | `/connect/public/profiles/{slug}/team`                                                                 | GET            | –                                                                                         | `{ name, members: [{ id, fullName, jobTitle, photoUrl }] } \| 404` | **none**           | Only when the profile has `showTeam: true` and the owner belongs to a team; only `active` members; never emails, roles or stats. Cache 60 s.                                                                                                                                | Mock: `getPublicTeam(accountId)` in `team.ts`. Listed in the Team doc too.                                  |
| Owner check on the public page | `/connect/profiles?slug={slug}` (or `isOwner` in the public response when a session cookie is present) | GET            | –                                                                                         | `{ data: Profile[] }`                                              | session (optional) | Lets the public page show "Edit profile" to the owner without exposing account ids to visitors.                                                                                                                                                                             | Mock compares the slug with the signed-in user's own profiles; signed-out visitors never trigger the call.  |

### Profile PATCH: validation the editor relies on

`PATCH /connect/profiles/{id}` takes any subset of `ProfileInput`. The editor sends every field it
owns in one request (not `isPublished`, `isPrimary` or `discoverable`, which other screens own)
and `slug` only when it changed. Errors are RFC 9457 with one pointer per field; the editor maps
the pointer to its tab and shows the message under the field:

| Pointer                               | Rule                                                                                                                                             | Code                                     |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| `/fullName`                           | 2–80 chars                                                                                                                                       | `invalid`                                |
| `/label`                              | 1–30 chars                                                                                                                                       | `invalid`                                |
| `/slug`                               | `^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$`, no `--`, not reserved (`app`, `login`, `signup`, `admin`, `api`, `settings`, `help`, `example`); unique | `invalid_slug` (422), `slug_taken` (409) |
| `/email`                              | email format                                                                                                                                     | `invalid`                                |
| `/phone`                              | `^\+?[0-9 ()-]{6,20}$`                                                                                                                           | `invalid`                                |
| `/website`, `/companyProfile/website` | http(s) URL with a dotted host; the server stores the normalised URL (adds `https://`)                                                           | `invalid`                                |
| `/bio`                                | ≤ 500 chars                                                                                                                                      | `invalid`                                |
| `/branding/accent`                    | `#rgb` or `#rrggbb`, stored as lower-case `#rrggbb`                                                                                              | `invalid`                                |
| `/leadCapture/headline`               | ≤ 80 chars                                                                                                                                       | `invalid`                                |
| `/socialLinks/{id}`                   | handle `^@?[A-Za-z0-9._-]{1,60}$`, or an http(s) URL; WhatsApp also takes a phone number                                                         | `invalid`                                |
| `/customLinks/{id}`                   | title 1–60 chars; http(s) URL                                                                                                                    | `invalid`                                |
| `/videos/{id}`                        | YouTube or Vimeo URL that parses (see below)                                                                                                     | `invalid`                                |
| `/socialLinks`, `/customLinks`        | ≤ 20 each                                                                                                                                        | `invalid`                                |
| `/gallery`                            | ≤ 12 images; each `url` must be an upload the user owns; caption ≤ 120 chars                                                                     | `invalid`                                |
| `/files`                              | ≤ 10; each `url` an upload the user owns; name 1–120 chars                                                                                       | `invalid`                                |
| `/videos`                             | ≤ 6                                                                                                                                              | `invalid`                                |

Ordering of every list is the array order in the request. Ids of new list items are generated by
the client (`soc_…`, `lnk_…`, `img_…`, `vid_…`, `fil_…`); the server may keep or replace them, but
must return the stored ids.

The username check (`GET /connect/profiles/slug-availability?slug=&profileId=`) is called
debounced (350 ms) while typing; respond in < 100 ms and throttle per user (e.g. 30/min).
Changing a slug frees the old one; consider keeping a redirect from old slugs for 30 days so
printed QR codes and written NFC cards keep working (the editor warns that the link changes).

### Media and video handling

- **Images**: upload first (`POST /connect/uploads`), then PATCH the profile with the returned URL
  (`photoUrl`, `branding.coverUrl`, `branding.logoUrl`, `companyProfile.logoUrl`, `gallery[].url`).
  Serve from a CDN with long cache headers; public pages request the 1× or 2× variant.
- **Videos**: stored as the page URL the owner pasted plus a title. Accepted forms:
  `youtube.com/watch?v=ID`, `youtu.be/ID`, `youtube.com/embed/ID`, `youtube.com/shorts/ID`,
  `youtube.com/live/ID` (11-char id), `vimeo.com/ID`, `player.vimeo.com/video/ID` (6–12 digits).
  The server re-parses them (same rules as `parseVideoUrl` in `src/services/profiles.ts`) and may
  return `{ provider, embedId, thumbnailUrl }` alongside, so clients don't parse. The public page
  embeds `https://www.youtube-nocookie.com/embed/{id}` or `https://player.vimeo.com/video/{id}`,
  lazily. CSP must allow those frame sources and `i.ytimg.com` images.
- **Files**: public download URLs should be signed and short-lived, or served through
  `GET /connect/public/profiles/{slug}/files/{fileId}` so downloads can be counted and revoked
  when the owner deletes the file. Set `Content-Disposition: attachment; filename="…"` with the
  owner's file name.

### Branding

`branding = { accent, cardTone: 'dark' | 'light', cardStyle: 'default' | 'clay' | 'neu', coverUrl, logoUrl }`.
The profile card and the company card on the public page share `cardTone` (the card colour; new
profiles **dark**) and `cardStyle` (`default` = flat card with soft accent shapes, `clay` =
claymorphism, `neu` = neumorphism). Tone and style are free on every plan; changing `accent`,
`coverUrl` or `logoUrl` needs `profile.custom-branding` (a downgraded profile shows the default accent
but keeps its tone and style). Older profiles stored `theme`: `light` reads as the light card,
`ink`/`copper` as dark, style `default`; a `theme` sent by an old client is ignored. Unknown tone or
style → 422 (`/branding/cardTone`, `/branding/cardStyle`). The public page computes text contrast
itself, so the server only validates the hex.

### Company profile

`companyProfile = { name, description (≤ 600), website, industry, size, address (≤ 160),
logoUrl }`. The public page shows the section only when `name` or `description` is set. `industry`
and `size` are free strings today; the editor offers fixed choices (see `INDUSTRIES` and
`COMPANY_SIZES` in `src/modules/profiles/utils.ts`), which the API could validate as enums.

### Lead capture settings

Stored on the profile as `leadCapture = { enabled, headline, fields: { phone, company, jobTitle,
message }, autoPrompt }`. The public submission endpoint (main doc) must reject fields the owner
didn't enable, and return `409 disabled` when `enabled` is false. The example profile (`/@example`)
is served by the frontend and never posts.

### Public profile events

`POST /connect/public/profiles/{slug}/events` (main doc) is sent by the page:

| When                                                                   | Body                                                                                                                |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Page opens                                                             | `{ kind: 'view', source }`                                                                                          |
| Quick action, social tile, custom link, file download, company website | `{ kind: 'click', linkId, source }` (`linkId` = the link/file id, `phone`, `email`, `website` or `company-website`) |
| "Save contact" (vCard download)                                        | `{ kind: 'save-contact', source }`                                                                                  |

`source` comes from `?src=` on the profile URL (`nfc` written on cards, `qr` in QR codes, `wallet`,
`email-signature`, default `link`). Events are not sent when the owner views their own profile.
Do not trust the client: dedupe views per visitor per day, throttle per IP, ignore bots.

### Auto-prompt

When `leadCapture.autoPrompt` is on, the page opens the exchange form ~2 s after load, once per
browser session per profile (`sessionStorage`). No backend work; listed so the analytics team
expects a higher form-open rate on those profiles.

---

<a id="module-discovery"></a>

## People discovery and privacy

Detail for the **People discovery** section of this document. Mock:
`src/services/discovery.ts` (search, facets, suggestions, saving a person) and
`src/services/profiles.ts` (privacy fields, slug, public profile). UI: `src/modules/discovery/`
(`/app/discover`, `/app/privacy`).

> **None of these endpoints exist yet.** They are proposals.

### The rule

Search visibility and profile accessibility are **independent**:

| Setting      | Field                                      | Controls                                                                                                                              | Never affects                                      |
| ------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Discoverable | `Profile.discoverable` (default **false**) | Listing in search, facets, suggestions, popular industries and any future directory feature ("nearby", events, team directory search) | Whether `/@{slug}` loads                           |
| Published    | `Profile.isPublished` (default true)       | Whether `/@{slug}` (and card taps, QR codes) load at all                                                                              | — (unpublished profiles are also never searchable) |

A profile is **searchable** only when `isPublished = true AND discoverable = true`. That
condition is part of every directory query on the server, applied before text matching,
filters, ranking or pagination. Never filter client-side.

---

### People discovery

<a id="people-discovery-details"></a>

| Feature            | Endpoint                                                                   | Method | Auth    | Request          | Response                                                             |
| ------------------ | -------------------------------------------------------------------------- | ------ | ------- | ---------------- | -------------------------------------------------------------------- |
| Search people      | `/connect/directory/search?q=&industry=&location=&company=&limit=&cursor=` | GET    | session | –                | `{ data: DirectoryPerson[], nextCursor, total }`                     |
| Filter options     | `/connect/directory/facets`                                                | GET    | session | –                | `{ industries: string[], locations: string[], companies: string[] }` |
| Popular industries | `/connect/directory/facets?counts=industries&limit=6`                      | GET    | session | –                | `{ industries: { industry, count }[] }`                              |
| Suggestions        | `/connect/directory/suggestions?limit=` (1–20, default 6)                  | GET    | session | –                | `{ data: DirectoryPerson[] }`                                        |
| Save to contacts   | `/connect/directory/{slug}/save`                                           | POST   | session | `{ profileId? }` | `Contact` (201); 409 `already_saved`; 422 `own_profile`              |
| Saved state        | `/connect/directory/saved?slugs=a,b,c`                                     | GET    | session | –                | `{ data: string[] }` (slugs already in contacts)                     |

#### `DirectoryPerson` (public card fields only)

| Field                                                            | Notes                                                                                    |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `slug`                                                           | Links to `/@{slug}`                                                                      |
| `fullName`, `jobTitle`, `company`, `industry`, `location`, `bio` | As on the public profile; `bio` may be truncated to 280 chars                            |
| `photoUrl`                                                       | Public image URL or null                                                                 |
| `accent`                                                         | Branding colour for the initials avatar                                                  |
| `website`                                                        | Only if the owner put it on the profile                                                  |
| `isYou`                                                          | True for the caller's own profiles (they appear last, marked "You", with no save action) |

Never include: account id, account/login email, profile email or phone, social links,
lead-capture settings, contacts, notes, leads, analytics, team data.

#### Search

- `q` (trimmed, 1–80 chars) matches name, job title, company, industry and location. Use
  Postgres full-text search plus a trigram index (`pg_trgm`) so partial words and accents
  ("joao" → "João") match.
- Filters are exact for `industry` and `company`. `location` is a country (facet value) and
  matches the end of the location ("Lisbon, Portugal" → `Portugal`); store `country` as its
  own column when the profile editor collects it.
- **Ranking** (the mock does the same): name match 6, job title or company 4, industry or
  location 2; +1 when the match is at the start of a word; best field wins. Ties: alphabetical
  by name. Your own profiles always sort last. Without `q`, order alphabetically (later:
  recently active first).
- Cursor pagination, `limit` 1–50 (default 24). `total` may be capped ("1,000+").

#### Facets

- Built from **searchable profiles only**, so a hidden person's company, country or industry
  never appears as a filter option (that would leak that they exist).
- Hide facet values with fewer than 2 people when the directory is large (k-anonymity).
- Cache per locale for 5 minutes; invalidate on any discoverable/published/industry change.

#### Suggestions ("Suggested for you")

- Searchable profiles sharing the caller's primary profile industry (+2) or city (+1),
  then alphabetical.
- Exclude: the caller's own profiles, people already in the caller's contacts (match by
  linked profile id; the mock matches name + company), and anyone blocked either way.
- Empty list (not an error) when the caller has no industry or city.

#### Saving a discovered person to contacts

- Server copies public card fields into a new `Contact` with `source: 'manual'`
  (`fullName, jobTitle, company, location, website, photoUrl`), `profileId` = the caller's
  profile it was saved through (default primary), and stores the source profile id so the
  saved state survives renames.
- 409 `already_saved` when that person is already a contact; 422 `own_profile` for the
  caller's own profile. The saved person isn't notified (no email or phone is revealed).
- Mock: `savePersonToContacts`, `isPersonSaved`, `listSavedPersonKeys`.

#### Rate limiting and anti-scraping

| Limit                     | Value (proposed)         | Response                           |
| ------------------------- | ------------------------ | ---------------------------------- |
| Search + facets per user  | 60 / minute, 1,000 / day | 429 `throttled` with `Retry-After` |
| Search per IP             | 120 / minute             | 429                                |
| Suggestions per user      | 30 / minute              | 429                                |
| Save to contacts per user | 100 / day                | 429                                |
| Max page depth            | 20 pages per query       | 422 `too_deep` (narrow the search) |

Also: session required (no anonymous directory), no bulk export endpoint, results never include
contact details, log and alert on accounts paging through the whole directory, and allow
blocking/reporting a profile (excluded from the reporter's results).

#### Excluded everywhere

Every feature that lists people who aren't already your contacts goes through the same
`searchable` query scope (e.g. a Django manager `Profile.objects.discoverable()`): search,
facets, popular industries, suggestions, and any future "nearby", event attendee or
"people at this company" list. Turning `discoverable` off removes the profile from all of them
on the next request (invalidate caches synchronously). Public profile pages, card taps and QR
codes do **not** use this scope.

---

### Privacy settings

<a id="privacy-settings"></a>

All three settings are fields on the profile, saved with the existing profile endpoint.

| Feature             | Endpoint                                               | Method | Auth            | Request                     | Response                                                  |
| ------------------- | ------------------------------------------------------ | ------ | --------------- | --------------------------- | --------------------------------------------------------- |
| Search visibility   | `/connect/profiles/{id}`                               | PATCH  | session (owner) | `{ discoverable: boolean }` | `Profile`                                                 |
| Publish / unpublish | `/connect/profiles/{id}`                               | PATCH  | session (owner) | `{ isPublished: boolean }`  | `Profile`                                                 |
| Change username     | `/connect/profiles/{id}`                               | PATCH  | session (owner) | `{ slug }`                  | `Profile`; 422 `invalid_slug`, 409 `slug_taken`           |
| Check username      | `/connect/profiles/slug-availability?slug=&profileId=` | GET    | session         | –                           | `{ slug, available, problem }`                            |
| Public profile      | `/connect/public/profiles/{slug}`                      | GET    | **none**        | –                           | public subset of `Profile`; 404 if unknown or unpublished |

- `discoverable` defaults to **false** for every new profile (privacy first). It only changes
  directory listing; the UI always says the link keeps working.
- `isPublished: false` makes the public endpoint return 404 (the page shows "not available")
  and removes the profile from the directory. The UI confirms before unpublishing.
- Slug rules: 3–40 chars, `^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$`, unique across all
  profiles, reserved words blocked (`app`, `api`, `login`, `admin`, `example`...). Old slugs
  are held for 30 days and could redirect (proposal); the UI warns that old links stop working.
  Throttle availability checks (30 / minute per user).
- Audit every change (`record_audit`: field, old value, new value).

#### Public profile vs private account data

| Returned by `/connect/public/profiles/{slug}` (no auth)                                                                                                                                                                                                            | Never public                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Fields the owner put on the profile: name, photo, job title, company, bio, profile email, phone, website, location, social links, custom links, gallery, videos, files, company profile, team directory (if `showTeam`), lead form settings (if enabled), branding | Account/login email (unless the owner typed it into the profile), password and auth data, account id, contacts and private notes, leads, analytics and events, tags, integrations, team roles and permissions, `discoverable` and other settings |

The privacy page's "What's public" list is computed from the same profile fields (see
`src/modules/discovery/public-fields.ts`).

#### Direct links stay accessible without auth

- `/@{slug}` (frontend route `public-profile`) and `/connect/public/profiles/{slug}` must
  never require login, for signed-in and signed-out visitors alike, whatever `discoverable` is.
- Don't add `noindex` based on `discoverable`; search-engine indexing would be a separate,
  explicit owner setting (proposal: `allowIndexing`, default false → `noindex` meta and
  `X-Robots-Tag`).
- Throttle the public endpoint per IP (views are counted once per visitor per day).

---

<a id="module-connections"></a>

## Connections: contacts, leads, analytics and integrations

This section covers the Connections module **beyond** the basic contact and lead endpoints. The
core CRUD tables are in the main document and are not repeated here:

- [Contacts, notes and tags](../networking-api-requirements.md#contacts-notes-and-tags)
- [Leads](../networking-api-requirements.md#leads-contact-exchange--lead-capture)

> **None of these endpoints exist yet.** They are proposals, not assumptions.

Mocks that implement this module today (each function has a `TODO(api)` naming its endpoint):

| Mock                           | Covers                                                                            |
| ------------------------------ | --------------------------------------------------------------------------------- |
| `src/services/contacts.ts`     | CSV import (client-side parse + preview), CSV export, bulk tag/delete, tag counts |
| `src/services/leads.ts`        | Lead status counts for the Leads tabs                                             |
| `src/services/analytics.ts`    | Networking analytics (demo series blended with recorded events)                   |
| `src/services/integrations.ts` | Integration list, local config, `PendingIntegrationError` for connect/test        |

Conventions are the main document's: base path `/api/v1/connect`, HTTP-only JWT cookie session,
camelCase JSON, RFC 9457 problem errors (`code`, `detail`, `errors[{pointer, code, message}]`),
cursor pagination `{ data, nextCursor }`, every write audited. Shapes are in
`src/types/network.ts`. Paths below omit `/api/v1`.

---

<a id="csv-import-export"></a>

### CSV import and export

| Feature            | Proposed endpoint                                                   | Method           | Request                                              | Response                                                                                       | Auth    | Backend functionality                                                      | Notes                                                                         |
| ------------------ | ------------------------------------------------------------------- | ---------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Export contacts    | `/connect/contacts/export.csv?q=&tagIds=&source=&favourites=&sort=` | GET              | –                                                    | `text/csv` stream (attachment)                                                                 | session | Same filters and sort as the contact list; streams rows                    | ≤ 5,000 rows; larger returns 409 `export_too_large` pointing to the async job |
| Start large export | `/connect/contacts/exports`                                         | POST             | same filters as JSON                                 | `{ id, status: 'queued' }` (202)                                                               | session | Queued job writes the CSV to private storage and emails a signed link      | Link expires (proposed 24 h)                                                  |
| Export job status  | `/connect/contacts/exports/{id}`                                    | GET              | –                                                    | `{ id, status: queued\|running\|done\|failed, rowCount, downloadUrl? }`                        | session | Owner-scoped                                                               | `downloadUrl` is signed                                                       |
| Import preview     | `/connect/contacts/import/preview`                                  | POST (multipart) | `file` (CSV ≤ 2 MB, ≤ 1,000 rows)                    | `{ rows: { line, input, errors, duplicate }[], missingColumns, unknownColumns, previewToken }` | session | Parses, maps headers, validates each row, flags duplicates; writes nothing | 422 `file_too_large` / `too_many_rows` / `not_csv`                            |
| Import contacts    | `/connect/contacts/import`                                          | POST             | `{ rows: ContactImportRow[] }` or `{ previewToken }` | `{ created, skipped, tagsCreated }`                                                            | session | Re-validates, creates contacts and missing tags in one transaction         | Throttled (proposed 10 imports/hour/user)                                     |

#### Export format

- Columns, in order: **Name, Email, Phone, Company, Job title, Website, Location, Tags, Source,
  Favourite, Created**.
  - Tags: tag names separated by `"; "`.
  - Favourite: `yes` / `no`.
  - Created: ISO 8601.
- UTF-8 **with BOM** (so Excel opens it correctly); RFC 4180 quoting (fields with `,`, `"` or
  newlines are quoted, quotes doubled).
- Formula-injection guard: a cell starting with `=` or `@`, or with `+`/`-` followed by a
  non-digit, is prefixed with an apostrophe (`'`). Phone numbers like `+44…` stay untouched.
- Team members need `contacts.export` to export team contacts.
- Mock: the export is built client-side from the filtered list and downloaded as a Blob.

#### Import rules

- Mock: parsing and preview happen client-side; the API should accept the same preview/confirm
  flow so the UI doesn't change.
- Header aliases (case-insensitive, trimmed):

| Field      | Accepted headers                             |
| ---------- | -------------------------------------------- |
| `fullName` | name, full name                              |
| `email`    | email, e-mail                                |
| `phone`    | phone, mobile                                |
| `company`  | company, organisation, organization          |
| `jobTitle` | job title, title, position                   |
| `website`  | website, url                                 |
| `location` | location, city                               |
| tags       | tags, labels (names separated by `;` or `,`) |

- `missingColumns`: required columns not found (Name). `unknownColumns`: headers that map to
  nothing (ignored, reported so the user can fix them).
- Validation is the contact validation: name ≥ 2 chars, email format, website `https://`. A
  website without a scheme gets `https://` added before validation.
- Duplicates by email (case-insensitive) against existing contacts **and earlier rows in the same
  file** are skipped and counted in `skipped`, as are rows with errors.
- Unknown tag names are created; their colour cycles through the tag palette
  (`copper, ink, blue, green, purple, red`). Counted in `tagsCreated`.
- Imported contacts get `source: 'import'`.
- The import is transactional (all valid rows or nothing) and audited as one entry with counts.

---

<a id="bulk-operations"></a>

### Bulk operations and counts

| Feature          | Proposed endpoint                     | Method | Request                                         | Response                                                  | Auth    | Backend functionality                                             | Notes                              |
| ---------------- | ------------------------------------- | ------ | ----------------------------------------------- | --------------------------------------------------------- | ------- | ----------------------------------------------------------------- | ---------------------------------- |
| Bulk tag         | `/connect/contacts/bulk-tags`         | POST   | `{ contactIds, add: tagId[], remove: tagId[] }` | `{ updated }`                                             | session | Adds then removes tags on the owner's contacts in one transaction | Max 500 ids; unknown tag ids → 422 |
| Bulk delete      | `/connect/contacts/bulk-delete`       | POST   | `{ ids }`                                       | `{ deleted }`                                             | session | Deletes the owner's contacts (and their notes)                    | Max 500 ids; confirmed in the UI   |
| Tags with counts | `/connect/tags?withCounts=true`       | GET    | –                                               | `{ data: (Tag & { contactCount })[] }`                    | session | One grouped count query, no N+1                                   | Used by the Tags page              |
| Lead counts      | `/connect/leads/counts?q=&profileId=` | GET    | –                                               | `{ all, new, contacted, qualified, converted, archived }` | session | Counts with the same `q`/`profileId` filter as the list           | Used by the Leads tabs             |

- Owner-scoped: **ids the user doesn't own are silently ignored** (not 404), so the response
  never reveals whether another user's id exists. The returned count is what actually changed.
- More than 500 ids → 422 `too_many_ids`. Empty `ids` → 422.
- This refines the main document, where bulk endpoints return 204: they return counts so the UI
  can say "12 contacts deleted".
- Each bulk call writes one audit entry with the ids affected.

---

<a id="analytics"></a>

### Analytics

| Feature              | Proposed endpoint                                       | Method | Request                                                       | Response              | Auth     | Backend functionality                                                           | Notes                                                             |
| -------------------- | ------------------------------------------------------- | ------ | ------------------------------------------------------------- | --------------------- | -------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Networking analytics | `/connect/analytics?range=7d\|30d\|90d\|12m&profileId=` | GET    | –                                                             | `NetworkingAnalytics` | session  | Reads rollups (plus today's raw events) for the user's profiles, or one profile | `profileId` omitted = all of the user's profiles                  |
| Record event         | `/connect/public/events`                                | POST   | `{ slug, kind: view\|click\|save-contact, linkId?, source? }` | 202                   | **none** | Validates slug, dedupes, filters bots, stores the event                         | Replaces `/connect/public/profiles/{slug}/events` in the main doc |

Both event endpoints also accept optional acquisition values from the public page URL:
`utmSource`, `utmMedium`, `utmCampaign` (max 300 in; stored trimmed, lowercase, max 100;
unusable values dropped) and `referrerDomain` (host of `document.referrer`; our own site ignored).

| Feature             | Endpoint               | Method | Request                                                                                 | Response       | Auth    | Notes                                                                                                                 |
| ------------------- | ---------------------- | ------ | --------------------------------------------------------------------------------------- | -------------- | ------- | --------------------------------------------------------------------------------------------------------------------- |
| Sign-up attribution | `/connect/attribution` | POST   | `{ utmSource?, utmMedium?, utmCampaign?, referrerDomain?, landingPath?, firstSeenAt? }` | `{ recorded }` | session | Sent once after sign-up (email or Google). First write wins; accounts older than 24 h are ignored. Throttled 10/hour. |

<a id="analytics-data"></a>

#### Analytics data (privacy)

- Aggregate use only: owners see their own profile totals; Kedak ops see platform-wide breakdowns
  (`/connect/ops/audience`) and an account's first touch ("Found Kedak via").
- Cookie-free. The site keeps the first visit's UTM values, referring domain, landing path (no
  query string) and time in **localStorage** for up to 90 days, and posts them once after sign-up.
- Stored per event: kind, source, link id, a salted **daily** visitor hash (dedupe and unique
  visitors; it can't be joined across days), country (ISO-2), device type (mobile, tablet,
  desktop), OS and browser **families**, cleaned UTM values and the referring domain.
- Never stored: IP addresses, full User-Agent strings, full referrer URLs or query strings.
- Country: looked up from the client IP (trusted proxy chain only) in the IPinfo Lite database on
  our server. The IPinfo API is only a fallback while the database downloads (the IP is sent to
  IPinfo then; only the country is cached, 24 h, under a hashed key). Bots and repeat views are
  dropped before any lookup.
- Deleting an account's Connect data deletes its events (with the profiles) and its attribution.

Response shape:

```json
{
  "range": "30d",
  "totals": { "views": 412, "uniqueVisitors": 298, "linkClicks": 133, "exchanges": 27, "leads": 9 },
  "previous": { "views": 380, "linkClicks": 120, "exchanges": 22, "leads": 11 },
  "views": [{ "date": "2026-10-26", "value": 14 }],
  "exchanges": [{ "date": "2026-10-26", "value": 1 }],
  "leads": [{ "date": "2026-10-26", "value": 0 }],
  "links": [{ "linkId": "lnk_1", "label": "LinkedIn", "kind": "social", "clicks": 41 }],
  "sources": [
    { "source": "nfc", "count": 160 },
    { "source": "qr", "count": 90 }
  ]
}
```

#### Buckets

| Range | Bucket | Points |
| ----- | ------ | ------ |
| `7d`  | day    | 7      |
| `30d` | day    | 30     |
| `90d` | week   | 13     |
| `12m` | month  | 12     |

- `DailyPoint.date` is the **bucket start** (`YYYY-MM-DD`) in the account's time zone. Empty
  buckets are returned with `value: 0`.
- `previous` holds the same totals for the period immediately before the selected one.

#### Event ingestion

- Public, no auth; works for signed-in and signed-out visitors.
- `source` (`nfc | qr | link | wallet | email-signature`) is inferred by the frontend from a
  `?src=` query parameter on the profile URL: cards encode `src=nfc`, QR codes `src=qr`, wallet
  passes `src=wallet`, email signatures `src=email-signature`; anything else is `link`.
- Views are deduplicated per visitor per profile per **30 minutes**.
- Unique visitors come from a salted **daily** hash of IP + user agent; raw IPs are never stored.
  The salt rotates daily so hashes can't be joined across days.
- Bot filtering by user agent (crawlers, link previewers); throttling per IP and per slug.
- Unknown slug or unpublished profile → 404; a `linkId` not on the profile is dropped.
- Mock: `recordPublicEvent` in `src/services/profiles.ts` stores
  `{ id, at, profileId, kind, linkId?, source? }` in the account's `events` collection (last 2,000).

#### Aggregation

- Raw events are kept **90 days**, rolled up nightly into daily per-profile counters (views,
  uniques, clicks per link, saves, counts by source) kept **25 months**.
- **Exchanges** = contacts created with source `exchange` or `scan` + `save-contact` events.
- **Leads** = leads created in the period.
- Link clicks are attributed to the profile's link ids; a deleted link keeps its last label so
  history still reads correctly.
- Team analytics (`analytics.view-team`) are a separate module and not covered here.

Mock: `src/services/analytics.ts` generates a deterministic demo series (seeded per account +
profile + date) blended with real recorded events, leads and contacts. New accounts start at
zero.

---

<a id="integrations"></a>

### Integrations

| Feature           | Proposed endpoint                                  | Method | Request      | Response                                    | Auth             | Backend functionality                                          | Notes                          |
| ----------------- | -------------------------------------------------- | ------ | ------------ | ------------------------------------------- | ---------------- | -------------------------------------------------------------- | ------------------------------ |
| List integrations | `/connect/integrations`                            | GET    | –            | `{ data: Integration[] }`                   | session          | Catalogue merged with the user's connection state              | Secrets never returned         |
| Get integration   | `/connect/integrations/{id}`                       | GET    | –            | `Integration`                               | session          | Includes `lastError` when `status: 'error'`                    |                                |
| Save config       | `/connect/integrations/{id}`                       | PATCH  | `{ config }` | `Integration`                               | session          | Validates per-provider config keys                             | 422 with field pointers        |
| Connect           | `/connect/integrations/{id}/connect`               | POST   | –            | `{ authorizeUrl }` (OAuth) or `Integration` | session          | Builds the provider URL with `state` + PKCE                    | 409 `planned` for planned ones |
| OAuth callback    | `/connect/integrations/{id}/callback?code=&state=` | GET    | –            | 302 to `/app/integrations/{id}`             | session (cookie) | Verifies `state`/PKCE, exchanges code, stores tokens encrypted | Errors redirect with `?error=` |
| Test              | `/connect/integrations/{id}/test`                  | POST   | –            | `{ ok, message }`                           | session          | Calls a cheap provider endpoint (or sends a webhook `ping`)    | Throttled                      |
| Disconnect        | `/connect/integrations/{id}/connection`            | DELETE | –            | `Integration` (`not-connected`)             | session          | Revokes tokens at the provider, deletes them, stops sync       | Config is kept                 |

Ids: `zapier`, `hubspot`, `salesforce`, `google-contacts`, `microsoft-outlook`, `webhooks`,
`csv-export`. Status: `connected | not-connected | planned | error`; `error` carries a
`lastError` message for the UI.

Backend functionality shared by all integrations:

- Access and refresh tokens **encrypted at rest**; refresh before expiry and on 401; a failed
  refresh sets `status: 'error'` with `lastError` and emails the owner.
- OAuth uses a signed, single-use `state` parameter plus **PKCE**.
- Scopes per provider:

| Provider          | Scopes                                                    |
| ----------------- | --------------------------------------------------------- |
| HubSpot           | `crm.objects.contacts.write`, `crm.objects.contacts.read` |
| Salesforce        | `api`, `refresh_token`                                    |
| Google Contacts   | `https://www.googleapis.com/auth/contacts`                |
| Microsoft Outlook | `Contacts.ReadWrite`, `offline_access`                    |

- Sync runs as queued jobs (Cloud Tasks or Celery) triggered by contact/lead events, with
  **idempotency keys** (integration + record id + version) so retries never duplicate.
- Field mapping Contact → provider fields (name split into first/last where needed, email,
  phone, company, job title, website, location, tags as a label/list where supported).
- Conflict rule: Kedak **creates or updates by email** and **never deletes** in the CRM.
- Every connect, config change, test and disconnect is audited.

Mock behaviour: configuration is saved locally; **Connect** and **Test** throw
`PendingIntegrationError`, so the UI shows "coming with the API" and never a fake "Connected".

<a id="integrations-zapier"></a>

#### Zapier

Status: `planned`. A Zapier app with API-key auth.

| Feature                | Proposed endpoint                  | Method | Request                                               | Response                     | Auth    | Backend functionality                                               | Notes                         |
| ---------------------- | ---------------------------------- | ------ | ----------------------------------------------------- | ---------------------------- | ------- | ------------------------------------------------------------------- | ----------------------------- |
| Create/rotate API key  | `/connect/api-keys`                | POST   | `{ label }`                                           | `{ id, key }` (201)          | session | Generates a key, stores only its hash; rotating revokes the old one | Key shown **once**            |
| Test key               | `/connect/zapier/me`               | GET    | –                                                     | `{ accountId, name, email }` | API key | Zapier's auth test                                                  | 401 on bad key                |
| Subscribe hook         | `/connect/zapier/hooks`            | POST   | `{ event: lead.created\|contact.created, targetUrl }` | `{ id }` (201)               | API key | REST hook subscription (triggers "New lead", "New contact")         | Same SSRF guard as webhooks   |
| Unsubscribe hook       | `/connect/zapier/hooks/{id}`       | DELETE | –                                                     | 204                          | API key | Removes subscription                                                | Zapier calls this on Zap off  |
| Poll leads             | `/connect/zapier/poll/leads`       | GET    | –                                                     | `Lead[]` newest first        | API key | Polling fallback                                                    | Ids used by Zapier for dedupe |
| Poll contacts          | `/connect/zapier/poll/contacts`    | GET    | –                                                     | `Contact[]` newest first     | API key | Polling fallback                                                    | Same                          |
| Action: create contact | `/connect/zapier/actions/contacts` | POST   | `ContactInput`                                        | `Contact` (201)              | API key | Same validation and dedupe-by-email as contacts                     | Source `manual`               |

<a id="integrations-hubspot"></a>

#### HubSpot

OAuth (scopes above). Config: `{ syncContacts: boolean, syncLeads: boolean, ownerEmail }`.
`ownerEmail` (optional, email format) assigns the HubSpot contact owner. Leads sync as contacts
with lifecycle stage `lead`.

<a id="integrations-salesforce"></a>

#### Salesforce

OAuth (scopes above). Config: `{ instanceUrl, leadSource, syncContacts: boolean, syncLeads: boolean }`.
`instanceUrl` must be `https://` (422 otherwise); `leadSource` is free text written to the
Lead Source field. Leads sync as Salesforce Leads, contacts as Contacts.

<a id="integrations-google-contacts"></a>

#### Google Contacts

OAuth (scope above). Config: `{ labelName, syncContacts: boolean }`. Synced contacts are added to
a contact label named `labelName` (created if missing).

<a id="integrations-microsoft-outlook"></a>

#### Microsoft Outlook

OAuth via Microsoft identity platform (scopes above). Config: `{ folderName, syncContacts: boolean }`.
Contacts are written to the contact folder `folderName` (created if missing).

<a id="integrations-webhooks"></a>

#### Webhooks

| Feature       | Proposed endpoint                                   | Method | Request                       | Response                                                                           | Auth    | Backend functionality               | Notes                           |
| ------------- | --------------------------------------------------- | ------ | ----------------------------- | ---------------------------------------------------------------------------------- | ------- | ----------------------------------- | ------------------------------- |
| Configure     | `/connect/integrations/webhooks`                    | PATCH  | `{ config: { url, events } }` | `Integration`                                                                      | session | Validates URL and events            | First save generates the secret |
| Rotate secret | `/connect/integrations/webhooks/secret`             | POST   | –                             | `{ secret }`                                                                       | session | New signing secret replaces the old | Shown **once**                  |
| Delivery log  | `/connect/integrations/webhooks/deliveries?cursor=` | GET    | –                             | `{ data: { id, event, status, attempts, responseCode, createdAt }[], nextCursor }` | session | Last 30 days of deliveries          |                                 |
| Test          | `/connect/integrations/webhooks/test`               | POST   | –                             | `{ ok, message }`                                                                  | session | Sends a `ping` event                |                                 |

- Config: `url` (**https only**; resolved IPs must not be private, loopback or link-local, checked
  at save and at every delivery: SSRF guard) and `events` from `lead.created`,
  `contact.created`, `contact.updated`.
- The signing secret is generated by the server, never chosen by the user.
- Headers:
  - `Kedak-Signature: t=<unix>,v1=<hex HMAC-SHA256 of "t.body">`
  - `Kedak-Event: <type>`
  - `Kedak-Delivery: <delivery id>`
- Payload envelope: `{ id, type, createdAt, data }` (`data` is the `Lead` or `Contact`).
- Delivery: 10 s timeout; any 2xx is success. Retries with exponential backoff at 1 min, 5 min,
  30 min, 2 h, 12 h (6 attempts in total).
- After 3 days of continuous failures the webhook is auto-disabled (`status: 'error'`) and the
  owner is emailed.

<a id="integrations-csv-export"></a>

#### CSV export

Works now, client-side, with no connection needed. With the API it uses
[`GET /connect/contacts/export.csv`](#csv-import-export) (and the async export job above 5,000
rows). It has no config, connect or disconnect.

---

<a id="module-sharing"></a>

## Sharing: QR, wallet, cards, signatures and backgrounds

Proposed endpoints for the sharing module (QR code and links, wallet passes, smart NFC cards,
email signatures, virtual backgrounds). None of these exist yet. Conventions (base path
`/api/v1/connect`, camelCase JSON, RFC 9457 problem errors, cursor lists, cookie auth) follow
this document.

Mocks: `src/services/sharing.ts` (settings and wallet), `src/services/cards.ts` (cards).
Hooks: `src/queries/sharing.ts`. Types: `NfcCard` in `src/types/network.ts`; `QrStyle`,
`SignatureSettings`, `BackgroundSettings` in `src/services/sharing.ts`.

Visit sources: every shared link carries `?src=` so the public profile event
(`POST /connect/public/profiles/{slug}/events`, `source`) can tell channels apart:
`qr` (QR codes, table card), `nfc` (card taps and third-party NFC tags), `link` (plain shares,
virtual backgrounds), `wallet` (wallet pass barcode), `email-signature` (signature button).

---

<a id="qr-and-links"></a>

### QR and links

| Feature                       | Proposed endpoint                                                                              | Method | Request           | Response                                                                                | Auth                   | Backend functionality                                                                                                        | Dependencies                              | Notes                                                            |
| ----------------------------- | ---------------------------------------------------------------------------------------------- | ------ | ----------------- | --------------------------------------------------------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------- |
| Get share settings            | `/connect/profiles/{id}/share-settings`                                                        | GET    | –                 | `{ qr: QrStyle, signature: SignatureSettings \| null, background: BackgroundSettings }` | session, profile owner | Returns stored settings with defaults filled in                                                                              | –                                         | One document per profile keeps the three tools in one round trip |
| Save QR style                 | `/connect/profiles/{id}/share-settings`                                                        | PATCH  | `{ qr: QrStyle }` | same as GET                                                                             | session, owner         | Validate: `customColour` `#rrggbb`, `size` in 512/1024/2048, `showMark` forces `errorCorrection: 'H'`                        | –                                         | 422 `invalid` with `errors[].pointer = /qr/customColour`         |
| Server-rendered QR (optional) | `/connect/profiles/{id}/qr?format=png\|svg&src=qr&size=`                                       | GET    | –                 | image                                                                                   | session, owner         | Same rendering as the client (`qrcode`, quiet zone 4, optional Kedak mark) for print shops and the team module's bulk export | QR library (`segno` / `qrcode` in Python) | The browser renders today; only needed for bulk/print            |
| Change username               | existing `PATCH /connect/profiles/{id}` (`slug`) and `GET /connect/profiles/slug-availability` | –      | –                 | –                                                                                       | session                | See Profiles. Keep the old slug as a **redirect for 90 days** so printed QR codes don't break immediately                    | –                                         | The UI warns that printed codes use the old username             |

Rules: QR codes encode the profile URL `https://{connect-domain}/@{slug}?src=qr`. NFC cards
never encode the slug (see below), so username changes don't affect them.

---

<a id="wallet-passes"></a>

### Wallet passes

| Feature                | Proposed endpoint                                                                                                                                                                                                      | Method         | Request | Response                                                                                                | Auth                                     | Backend functionality                                                                                                                                                                                                                                                                                                                                                                                                                                          | Dependencies                                                                                                                                                  | Notes                                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Apple Wallet pass      | `/connect/profiles/{id}/wallet/apple`                                                                                                                                                                                  | POST           | –       | `application/vnd.apple.pkpass` binary (`Content-Disposition: attachment; filename=kedak-{slug}.pkpass`) | session, owner                           | Build `pass.json` (generic style: primary = name, secondary = title/company, header = profile label, barcode `PKBarcodeFormatQR` with `?src=wallet` URL, `serialNumber` = profile id, `authenticationToken`, `webServiceURL`), add icon/logo/thumbnail images (@1x/@2x/@3x, photo or initials), write `manifest.json` (SHA-1 of every file), sign the manifest (PKCS#7 detached) with the Pass Type ID certificate + Apple WWDR intermediate, zip as `.pkpass` | Apple Developer Program account, Pass Type ID (`pass.site.kedak.connect`), its signing certificate + private key in Secret Manager, Apple WWDR G4 certificate | Throttle per user. Never expose the key to the client                  |
| Apple pass web service | `/connect/wallet/apple/v1/devices/{deviceId}/registrations/{passTypeId}/{serial}` (POST/DELETE), `/v1/devices/{deviceId}/registrations/{passTypeId}` (GET), `/v1/passes/{passTypeId}/{serial}` (GET), `/v1/log` (POST) | per Apple spec | Apple's | Apple's                                                                                                 | `ApplePass {authenticationToken}` header | Register devices, return updated passes; on profile save send an APNs push (pass type topic) so Wallet fetches the new pass                                                                                                                                                                                                                                                                                                                                    | APNs with the pass certificate                                                                                                                                | Optional for v1: passes still work without updates                     |
| Google Wallet pass     | `/connect/profiles/{id}/wallet/google`                                                                                                                                                                                 | POST           | –       | `{ saveUrl: "https://pay.google.com/gp/v/save/{jwt}" }`                                                 | session, owner                           | Ensure a Generic **class** exists (`{issuerId}.kedak_connect_profile`), create/patch the Generic **object** `{issuerId}.{profileId}` (cardTitle, header = name, subheader = title, textModules, heroImage/logo, barcode QR `?src=wallet`), sign a JWT (`typ: savetowallet`, `aud: google`, `origins` = connect domain) with the service account key                                                                                                            | Google Wallet API issuer account (approved for production), Google Cloud service account with the Wallet Object Issuer role, key in Secret Manager            | Updating the object on profile save updates saved passes automatically |

Current UI: both buttons call `addToWallet()`, which throws `PendingIntegrationError`; the page
shows the `PendingIntegration` panel. Never return a fake pass.

---

<a id="nfc-cards"></a>

### NFC cards

| Feature                  | Proposed endpoint                            | Method | Request                                              | Response                                                                     | Auth                            | Backend functionality                                                                                                                                                                                                                                                                                                                                                                                       | Dependencies                                                                    | Notes                                                                                                                                                                                         |
| ------------------------ | -------------------------------------------- | ------ | ---------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| List my cards            | `/connect/cards?status=`                     | GET    | –                                                    | `{ data: NfcCard[], nextCursor }`                                            | session                         | Cards owned by the account (and team cards for `cards.manage`)                                                                                                                                                                                                                                                                                                                                              | –                                                                               | Status filter: `active`, `unassigned`, `lost`, `deactivated`                                                                                                                                  |
| Get card                 | `/connect/cards/{id}`                        | GET    | –                                                    | `NfcCard`                                                                    | session, owner                  | –                                                                                                                                                                                                                                                                                                                                                                                                           | –                                                                               | 404 if not the caller's                                                                                                                                                                       |
| Claim card (code or tap) | `/connect/cards`                             | POST   | `{ activationCode \| tapToken, label?, profileId? }` | `NfcCard` (201)                                                              | session                         | Exactly one proof of possession: the single-use activation code printed on the packaging (case, spaces, dashes ignored) or the token of the card the user just tapped. Looked up by HMAC digest; only unclaimed cards (no owner, not lost/deactivated). Success clears the activation code either way. The serial is never accepted. Audit `card.claimed` (method `tap`/`code`)                             | `apps/connect_cards/card_ids.py`                                                | One generic 422 `card_not_ready` for unknown, used and not-claimable values ("This code doesn't match a card ready to register."); failed attempts 10/hour per user, 30/hour per IP, then 429 |
| Check a tapped card      | `/connect/cards/activation`                  | POST   | `{ tapToken }`                                       | `{ state: 'ready', serial, finish }` or `{ state: 'yours', serial, cardId }` | session                         | For the SPA page `/c/{token}` when the card isn't active and the visitor is signed in: `ready` shows "Add this card to your account"                                                                                                                                                                                                                                                                        | –                                                                               | 404 `card_not_ready` otherwise (no reason given); same failure limits; `no-store`                                                                                                             |
| Update card              | `/connect/cards/{id}`                        | PATCH  | `{ label?, profileId?, memberId? }`                  | `NfcCard`                                                                    | session, owner / `cards.manage` | Label 1–40 chars; assigning a profile/member to an unassigned card makes it `active`, clearing both makes it `unassigned`; lost/deactivated keep their status                                                                                                                                                                                                                                               | –                                                                               | `profileId` must belong to the account; `memberId` to the team                                                                                                                                |
| Change status            | `/connect/cards/{id}/status`                 | POST   | `{ action: 'lose' \| 'deactivate' \| 'reactivate' }` | `NfcCard`                                                                    | session, owner                  | Allowed: active/unassigned → lose or deactivate; lost/deactivated → reactivate (→ active if assigned, else unassigned)                                                                                                                                                                                                                                                                                      | –                                                                               | 409 `invalid_transition`. Audit every change                                                                                                                                                  |
| Remove card              | `/connect/cards/{id}`                        | DELETE | –                                                    | 204                                                                          | session, owner                  | Unlink from the account; whoever holds the card can claim it again by tapping it                                                                                                                                                                                                                                                                                                                            | –                                                                               | Confirmed in the UI                                                                                                                                                                           |
| Tap redirect             | `/c/{token}` (public, on the connect domain) | GET    | –                                                    | 302 → `https://{connect-domain}/@{slug}?src=nfc`                             | none                            | Look up the card by the token's digest; active → redirect to the assigned profile (or the member's) and count the tap (`taps += 1`, `lastTapAt`, analytics event `source: nfc`). Unknown token, unclaimed, no profile, lost, deactivated and suspended all get the **same** 200 page "This card isn't active yet" with a "Sign in to activate" link (`/login?redirect=/c/{token}`). A serial never resolves | Edge caching off; bot/duplicate filtering (same IP within 10 s); 120/min per IP | Each chip is encoded **once** with this URL (NDEF URI record), so reassigning never needs an NFC write                                                                                        |
| Resolve tap (SPA)        | `/connect/public/cards/{token}`              | GET    | –                                                    | `{ kind: 'profile', slug }` or `{ kind: 'unavailable' }`                     | none                            | Same rules as `/c/{token}` as JSON for the SPA page `/c/:token` (the Netlify site serves the SPA there). No reason is ever given for `unavailable`                                                                                                                                                                                                                                                          | –                                                                               | 120/min per IP; `no-store`                                                                                                                                                                    |

**Card identifiers** (2026-11-27). Ops generates every card on the server (`POST /connect/ops/cards/batches`,
see ops-api-requirements.md#cards); each card gets three values from a CSPRNG:

- **Tap token**: 22 base62 characters (~128 bits), encoded on the chip as `https://{connect-domain}/c/{token}`.
  Only an HMAC-SHA256 digest is stored (key `CONNECT_CARD_KEY`, default `SECRET_KEY`), so a database leak
  reveals no working URL. Shown once in the factory CSV.
- **Serial** `KD-XXXX-XXXX`: random, from `23456789ABCDEFGHJKMNPQRSTUVWXYZ`, last character a weighted mod-31
  check. Printed for support; not a secret and never a credential (not on the tap path, not in Register).
- **Activation code** `XXXX-XXXX-XXXX` (12 characters, ~59 bits): printed on the packaging, stored as an HMAC
  digest, single use (cleared when the card is claimed by code or by tap).

Claiming: tap the card while signed in (the SPA shows "Add this card to your account", sends the token),
or type the activation code in "Register a card". Signed-out visitors tapping an inactive card see the
generic page with "Sign in to activate" and come back to `/c/{token}` after signing in (the token stays in
the route; it is never stored). Future option: NTAG 424 DNA chips with SUN/SDM for a cryptographic
per-tap check (dearer chips; not now).

---

<a id="email-signature"></a>

### Email signature

| Feature                 | Proposed endpoint                                      | Method           | Request                                             | Response       | Auth           | Backend functionality                                                                                                                                   | Dependencies                                        | Notes                                                                                      |
| ----------------------- | ------------------------------------------------------ | ---------------- | --------------------------------------------------- | -------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Save signature settings | `/connect/profiles/{id}/share-settings`                | PATCH            | `{ signature: { template, accent, font, fields } }` | share settings | session, owner | Validate: name ≥ 2 chars, email format, accent `#rrggbb`, button text when the profile link is on                                                       | –                                                   | 422 with pointers `/signature/fields/fullName` etc.                                        |
| Hosted signature images | `/connect/uploads`                                     | POST (multipart) | `file`, `purpose: 'signature'`                      | `{ id, url }`  | session        | Store, resize (photo 160×160, logo max 240 wide, PNG/JPEG), serve from a **public, cacheable https URL** (no signed/expiring URLs: emails live forever) | Object storage + CDN (e.g. Cloudinary / GCS bucket) | Until this exists the mock keeps data URLs and the UI warns that some email apps hide them |
| Click tracking          | public profile events with `source: 'email-signature'` | –                | –                                                   | –              | none           | Already covered by the `?src=email-signature` link                                                                                                      | –                                                   | No tracking pixels in signatures                                                           |

The HTML itself is generated client-side by `buildSignatureHtml()` (tables, inline styles, no
classes or scripts, absolute https links, escaped values) and needs no endpoint.

---

<a id="virtual-backgrounds"></a>

### Virtual backgrounds

| Feature                     | Proposed endpoint                           | Method | Request                                                               | Response              | Auth           | Backend functionality                                                                                                  | Dependencies                  | Notes                                                                                                                               |
| --------------------------- | ------------------------------------------- | ------ | --------------------------------------------------------------------- | --------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Save background settings    | `/connect/profiles/{id}/share-settings`     | PATCH  | `{ background: { template, showQr, position, showPhoto, showLogo } }` | share settings        | session, owner | Validate template key and booleans                                                                                     | –                             | –                                                                                                                                   |
| Server rendering (optional) | `/connect/profiles/{id}/backgrounds/render` | POST   | `BackgroundSettings`                                                  | `image/png` 1920×1080 | session, owner | Same templates rendered server-side (e.g. Pillow / headless canvas) for team bulk downloads with each member's details | Fonts licensed for server use | The browser renders on `<canvas>` today; images must be CORS-enabled (`Access-Control-Allow-Origin`) so canvas export isn't tainted |

QR codes on backgrounds encode `?src=link`.

---

<a id="business-card-designer"></a>

### Business card designer

Pro and Team only (feature `sharing.print-card`; Free gets 403 `feature_not_in_plan` with
`requiredPlan: pro` on every endpoint below, including the `card-background` upload purpose).
Page: `/app/share/print-card`. The browser renders both sides on `<canvas>` and builds the print
files itself (PDF: two pages at trim + 3 mm bleed, crop marks in the bleed corners, artwork at
600 dpi; PNG: front and back at 600 dpi with bleed). The API stores the design and counts downloads.

| Feature          | Endpoint                                       | Method | Request                              | Response                                          | Auth                 | Notes                                                                                                                                                                                                                                                                            |
| ---------------- | ---------------------------------------------- | ------ | ------------------------------------ | ------------------------------------------------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Design and quota | `/connect/profiles/{id}/print-card`            | GET    | –                                    | `{ profileId, design \| null, updatedAt, quota }` | session, owner (404) | `design` is null until first saved; the designer starts from its defaults                                                                                                                                                                                                        |
| Save design      | `/connect/profiles/{id}/print-card`            | PUT    | `{ design: PrintCardDesign }`        | `{ profileId, design, updatedAt }`                | session, owner (404) | Autosave (1 s debounce, retried). Whitelisted keys, enums, #rrggbb colours, QR dark darker than light with at least 3:1, overrides up to 120 chars on one line, background `uploadId`s must be the caller's `card-background` uploads, at most 16 KB. 422 pointers `/design/...` |
| Count a download | `/connect/profiles/{id}/print-card/downloads`  | POST   | `{ format: pdf\|png, size: eu\|us }` | 201 `{ limit, used, remaining, resetsAt }`        | session, owner (404) | Called before the file is saved. One download covers either format. User row locked while counting. 409 `limit_reached` (`limit: printCardDownloads`, `limitValue`, `requiredPlan`)                                                                                              |
| Quota            | `/connect/print-card/quota`                    | GET    | –                                    | `{ limit, used, remaining, resetsAt }`            | session              | Calendar month (UTC); `resetsAt` = first day of next month 00:00 UTC                                                                                                                                                                                                             |
| Background image | `/connect/uploads` (purpose `card-background`) | POST   | multipart                            | upload                                            | session              | Same checks as other images (type, 5 MB, decoded, EXIF stripped, WebP); stored at up to 2200 px                                                                                                                                                                                  |

Limits: `printCardDownloads` Free 0, Pro 30, Team 30 per member (each member counts separately).
Downloads are kept as rows (`PrintCardDownload`, indexed by user and time) and are not audited;
deleting a profile keeps the month's count. Design saves are not audited either (autosave).
The QR code encodes `https://{connect-domain}/@{slug}?src=qr`. Ops: the account page shows
"Print card downloads: N this month".

---

<a id="module-team"></a>

## Team management

Proposed endpoints for the team module (`src/services/team.ts`, screens under
`src/modules/team/`). Same conventions as this document: base path
`/api/v1/connect`, the shop's HTTP-only JWT cookies, camelCase JSON, RFC 9457 problem errors
(`code`, `detail`, `errors[]`), cursor lists `{ data, nextCursor }`. Shapes are in
`src/types/network.ts` (`Team`, `TeamMember`, `TeamRole`, `TeamPermission`, `TeamActivity`,
`Contact`, `NfcCard`).

> **None of these endpoints exist yet.** Every function in `team.ts` names the endpoint it maps
> to in its `TODO(api)` header.

**Auth column:** "member" = any active member of the caller's team; a permission name means
the caller's role must include that `TeamPermission`. The server resolves the caller's member
record from the session (never from the request body). Failing checks return **403**
`forbidden`; a caller with no team gets **404** `no_team`.

| Permission            | Meaning                                         | Default roles                                |
| --------------------- | ----------------------------------------------- | -------------------------------------------- |
| `team.manage`         | Rename, plan/seats, delete team                 | Owner only (can't be granted to other roles) |
| `members.invite`      | Invite, resend invitations                      | Owner, Admin, Manager                        |
| `members.remove`      | Suspend, reactivate, remove                     | Owner, Admin                                 |
| `roles.assign`        | Change member roles; edit the permission matrix | Owner, Admin                                 |
| `contacts.view-all`   | See and reassign every team contact             | Owner, Admin, Manager                        |
| `contacts.export`     | Download team contacts as CSV                   | Owner, Admin                                 |
| `analytics.view-team` | Team analytics                                  | Owner, Admin, Manager                        |
| `cards.manage`        | Assign cards to members, mark lost/deactivated  | Owner, Admin                                 |
| `profiles.edit-team`  | Edit members' profiles and the company profile  | Owner, Admin                                 |

---

### Team

<a id="team"></a>

| Feature                       | Endpoint                                   | Method | Auth                  | Request                              | Response                                                                                            |
| ----------------------------- | ------------------------------------------ | ------ | --------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Get my team                   | `/connect/team`                            | GET    | session               | –                                    | `Team` or 404 `no_team`                                                                             |
| My membership and permissions | `/connect/team/me`                         | GET    | session               | –                                    | `{ team, me: TeamMember, role: TeamRole, permissions: TeamPermission[] }`                           |
| Create team                   | `/connect/team`                            | POST   | session (no team yet) | `{ name (2–60), logo? (upload id) }` | `Team` (201); caller becomes the Owner member; 409 `conflict` if they already have one              |
| Update team                   | `/connect/team`                            | PATCH  | `team.manage`         | `{ name?, logoUrl? }`                | `Team`                                                                                              |
| Change plan / seats           | `/connect/team/plan`                       | POST   | `team.manage`         | `{ plan, seats }`                    | `{ checkoutUrl }` (Stripe) or `Team` when no payment is needed                                      |
| Delete team                   | `/connect/team`                            | DELETE | `team.manage`         | `{ confirmName }`                    | 204                                                                                                 |
| Activity                      | `/connect/team/activity?memberId=&cursor=` | GET    | member                | –                                    | `{ data: TeamActivity[], nextCursor }`                                                              |
| Public team directory         | `/connect/public/profiles/{slug}/team`     | GET    | **none**              | –                                    | `{ name, members: PublicTeamMember[] }` (active members only, only when the profile has `showTeam`) |

Rules:

- New accounts have no team; creating one makes the caller `owner`, `active`, plan `starter`
  with 5 seats.
- Plan changes go through billing (Stripe, as in the shop). The frontend throws
  `PendingIntegrationError('Plan changes')` until this exists.
- Seats can't drop below the current member count (409 `seats_in_use`).
- Every write records an audit entry (`record_audit`: actor, action, target, before/after).

### Members

| Feature              | Endpoint                                                                           | Method | Auth             | Request                               | Response                                                         |
| -------------------- | ---------------------------------------------------------------------------------- | ------ | ---------------- | ------------------------------------- | ---------------------------------------------------------------- |
| List members         | `/connect/team/members?q=&role=&status=&sort=role\|name\|recent\|activity&cursor=` | GET    | member           | –                                     | `{ data: TeamMember[], nextCursor }`                             |
| Get member           | `/connect/team/members/{id}`                                                       | GET    | member           | –                                     | `TeamMember`                                                     |
| Change role          | `/connect/team/members/{id}`                                                       | PATCH  | `roles.assign`   | `{ role }`                            | `TeamMember`                                                     |
| Bulk role change     | `/connect/team/members/bulk-role`                                                  | POST   | `roles.assign`   | `{ ids: Id[], role }`                 | `{ updated: TeamMember[], skipped: [{ id, fullName, reason }] }` |
| Suspend / reactivate | `/connect/team/members/{id}`                                                       | PATCH  | `members.remove` | `{ status: 'suspended' \| 'active' }` | `TeamMember`                                                     |
| Remove member        | `/connect/team/members/{id}`                                                       | DELETE | `members.remove` | –                                     | 204                                                              |

Role and status rules (enforced server-side; the mock enforces the same in `team.ts`):

- **Nobody changes their own role** or suspends/removes themselves (403 `forbidden`).
- **Only owners grant or remove the Owner role**, and only active members can become owners.
- **Last owner:** a team always has at least one active owner. Demoting, suspending or removing
  the last one returns 409 `last_owner`.
- Owners can only be suspended or removed by another owner.
- Invited members can't be "reactivated"; they become active by accepting the invitation.
- Removing a member unassigns their cards (`memberId = null`) and moves their team contacts to
  the remover (or a chosen `transferTo` member: `DELETE ...?transferTo={id}`). Activity is kept
  for the audit log but hidden from the feed.
- Suspended members can't sign in to the team workspace; their public profile shows "not
  available" and their cards stop redirecting to a team profile.
- Bulk changes apply what's allowed and report each skipped member with the reason.

### Invitations

<a id="team-invitations"></a>

| Feature           | Endpoint                                      | Method | Auth                       | Request                     | Response                                                           |
| ----------------- | --------------------------------------------- | ------ | -------------------------- | --------------------------- | ------------------------------------------------------------------ |
| Invite            | `/connect/team/invitations`                   | POST   | `members.invite`           | `{ fullName, email, role }` | `TeamMember` (status `invited`, 201)                               |
| Resend            | `/connect/team/invitations/{memberId}/resend` | POST   | `members.invite`           | –                           | 202                                                                |
| Revoke            | `/connect/team/invitations/{memberId}`        | DELETE | `members.invite`           | –                           | 204 (frees the seat)                                               |
| Look up (invitee) | `/connect/team/invitations/{token}`           | GET    | none                       | –                           | `{ teamName, inviterName, email, role, expiresAt }`; 410 `expired` |
| Accept            | `/connect/team/invitations/accept`            | POST   | session (email must match) | `{ token }`                 | `TeamMember` (status `active`, `joinedAt` set)                     |

Rules:

- Validation: name 2+ chars, valid email, not already a member of this team (409 `duplicate`,
  field `email`). One person can belong to one team at a time (409 `in_other_team`).
- **Seat limit:** every member row (active, invited, suspended) uses a seat. Inviting when
  `members >= seats` returns 409 `seats_full`.
- Role: never `owner` by invitation (promote after they join). Callers without `roles.assign`
  may only invite as `member`.
- **Tokens:** random 32-byte, stored hashed, single use, expire after 7 days. Resending issues a
  new token and invalidates the old one.
- **Emails cost money and can be abused:** rate-limit invitations per team (e.g. 50/day) and per
  recipient (resend at most once per 10 minutes, 5 per day); return 429 `throttled` with
  `retryAfter`. Use the shop's transactional email provider and template style.
- Until this exists, the frontend adds the invited member locally and shows
  `PendingIntegration feature="Invitation emails"`; resend throws `PendingIntegrationError`.

### Roles and permissions

<a id="roles-and-permissions"></a>

| Feature           | Endpoint                    | Method | Auth           | Request                                                                    | Response               |
| ----------------- | --------------------------- | ------ | -------------- | -------------------------------------------------------------------------- | ---------------------- |
| List roles        | `/connect/team/roles`       | GET    | member         | –                                                                          | `{ data: TeamRole[] }` |
| Save roles        | `/connect/team/roles`       | PUT    | `roles.assign` | `{ roles: [{ key, description (3–140), permissions: TeamPermission[] }] }` | `{ data: TeamRole[] }` |
| Reset to defaults | `/connect/team/roles/reset` | POST   | `roles.assign` | –                                                                          | `{ data: TeamRole[] }` |

Rules:

- Four fixed role keys: `owner`, `admin`, `manager`, `member` (no custom roles in v1).
- The **Owner role is locked** (`locked: true`): always every permission; edits to it are
  ignored. `team.manage` can't be granted to other roles.
- Permission checks read the saved matrix on every request (cache per team, bust on save).
- Assigning roles to people is done on the member endpoints above, not here.

### Team contacts

<a id="team-contacts"></a>

Team contacts are `Contact` records with a team scope, an `ownerId` (member id) and a
`shared: boolean` flag (visible to the whole team or only to the owner and `contacts.view-all`
roles).

| Feature              | Endpoint                                                               | Method | Auth                                 | Request                       | Response                                         |
| -------------------- | ---------------------------------------------------------------------- | ------ | ------------------------------------ | ----------------------------- | ------------------------------------------------ |
| List                 | `/connect/team/contacts?q=&ownerId=&source=&page=&pageSize=10\|20\|50` | GET    | member                               | –                             | `{ data: TeamContact[], total, page, pageSize }` |
| Reassign owner       | `/connect/team/contacts/{id}`                                          | PATCH  | `contacts.view-all`                  | `{ ownerId }` (active member) | `TeamContact`                                    |
| Share / make private | `/connect/team/contacts/{id}`                                          | PATCH  | contact owner or `contacts.view-all` | `{ shared }`                  | `TeamContact`                                    |
| Export CSV           | `/connect/team/contacts/export.csv?q=&ownerId=&source=`                | GET    | `contacts.export`                    | –                             | `text/csv` (all matching rows)                   |

Rules:

- Without `contacts.view-all`, lists return only the caller's own contacts plus shared ones.
- Reassigning to a suspended or invited member: 422 `invalid` (field `ownerId`).
- CSV: escape cells starting with `=`, `+`, `-` or `@` (formula injection); log every export in
  the audit log; consider a daily export cap for large teams.
- The current mock paginates by page number for a simple pager; cursor pagination is fine too.

### Team analytics

<a id="team-analytics"></a>

| Feature        | Endpoint                                          | Method | Auth                  | Request | Response        |
| -------------- | ------------------------------------------------- | ------ | --------------------- | ------- | --------------- |
| Team analytics | `/connect/team/analytics?range=7d\|30d\|90d\|12m` | GET    | `analytics.view-team` | –       | `TeamAnalytics` |

```ts
interface TeamAnalytics {
  range: AnalyticsRange
  totals: { views; exchanges; leads; activeMembers }
  previous: { views; exchanges; leads; activeMembers } // the period before, same length
  members: {
    memberId
    fullName
    jobTitle
    photoUrl
    role
    status
    views
    exchanges
    leads
    previous: { views; exchanges; leads }
  }[]
}
```

Rules:

- Aggregate from the profile events (`/connect/public/profiles/{slug}/events`), leads and
  contact exchanges of each member's profiles, bucketed by the team's time zone.
- `activeMembers` = members with any view, exchange or lead in the period. Invited members are
  excluded; suspended members are included (their history still counts).
- Precompute daily rollups; the endpoint should answer from rollups, not raw events.
- The mock generates deterministic numbers per member and range (`memberMetrics`), where 12
  months equals `member.stats`.

### Team cards

<a id="team-cards"></a>

| Feature           | Endpoint                         | Method | Auth           | Request                                           | Response              |
| ----------------- | -------------------------------- | ------ | -------------- | ------------------------------------------------- | --------------------- |
| List team cards   | `/connect/team/cards?q=&status=` | GET    | member         | –                                                 | `{ data: NfcCard[] }` |
| Assign / unassign | `/connect/team/cards/{id}`       | PATCH  | `cards.manage` | `{ memberId: Id \| null }`                        | `NfcCard`             |
| Change status     | `/connect/team/cards/{id}`       | PATCH  | `cards.manage` | `{ status: 'active' \| 'lost' \| 'deactivated' }` | `NfcCard`             |

Rules:

- Same card resource as the sharing module (`PATCH /connect/cards/{id}`); the team route only
  adds the permission check and team scope. Registering cards stays on the sharing endpoints.
- Cards can only be assigned to active members (422 `invalid`). Assigning activates an
  unassigned card; unassigning a card with no profile makes it `unassigned`.
- `lost` / `deactivated` cards stop redirecting (the tap shows "card not active"). Turning a
  card back on sets `active` if it has a member or profile, else `unassigned`.
- Cards carry a Kedak URL written at production, so reassigning changes the redirect only; no
  NFC write.
- Assignments are logged to team activity (`card-assigned`) and the audit log.

### Notes for the backend

- Audit log on every write: invitations, role/status changes, removals, role matrix edits,
  contact reassignments, exports, card changes.
- Email sending (invitations) and billing (plans) are the only server-only side effects; the
  frontend shows `PendingIntegration` for both until they exist.
- Rate limits: invitations as above; exports 10/hour per team; other writes use the API's
  default throttle.
