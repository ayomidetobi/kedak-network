# Kedak Connect Ops & Admin: API requirements

The staff area of Kedak Connect (`/ops/*`) runs on mock data for now: every call goes through
`src/modules/ops/services/*.ts`, backed by `src/modules/ops/services/mock/` (seeded fixtures in
the browser, persisted under `localStorage` `kedak-connect:ops:*`). This document is the backend
brief: each endpoint the services need, with request, response, permission and audit action.

> **None of these endpoints exist yet.** Each service function carries a `TODO(api): METHOD
/connect/ops/...` line naming its endpoint here. Swapping the mock for HTTP changes no view.

## Roles

Staff use the same Kedak login as customers. `GET /auth/me` already returns
`access: { role, staff, roles }` (`apps/accounts/serializers.py`, `common.permissions.primary_role`):

| Role         | Who                             | Ops access                                            |
| ------------ | ------------------------------- | ----------------------------------------------------- |
| `customer`   | everyone else                   | none (redirected to `/app`)                           |
| `production` | `is_staff` + group `production` | NFC cards only (list, detail, batch add, card status) |
| `ops`        | `is_staff` + group `ops`        | everything except admin-only actions                  |
| `admin`      | superuser                       | everything                                            |

Admin-only: Plans & features (plan limits, comped plans, per-account entitlement overrides,
global feature flags). The UI hides what a role can't do; **the API must enforce every rule**
(DRF permissions: `IsOpsStaff`, `IsProductionStaff`, `IsAdminUser`). Every record payload carries
`permissions: { <action>: boolean }` computed for the requesting staff member, and the UI mirrors
those flags (e.g. `permissions.suspend` hides the Suspend button).

## Conventions

- Base path `/api/v1/connect/ops/...` on the Kedak Django API. Session cookies as for `/auth/*`.
- camelCase JSON, ISO 8601 date-times, prefixed opaque ids (accounts: the core user id `usr_`; `prf_`, `nfc_`, `team_`,
  `sub_`, `aud_`), money as `{ amount, currency }` in minor units (`{ "amount": 800, "currency": "EUR" }`).
- Types: `src/modules/ops/types.ts` (one section per area).

### Pagination

Every list is server-driven: `GET ...?limit=20&cursor=...&q=...&sort=...&<filters>` returns
`Paged<T> = { data: T[], nextCursor: string | null, total?: number }`. `limit` 1–100 (UI uses
10/20/50/100), cursors are opaque, `q` is a case-insensitive search, `sort` is one of the values
listed per endpoint. `total` is returned when it is cheap to count (the UI shows "x–y of total").

### Errors

RFC 9457 problem JSON, as in the rest of the API: `{ code, detail, errors: [{ pointer, code,
message }] }`. 401 not signed in, **403 `permission_denied`** (role too low), 404 not found,
409 conflict (e.g. card already claimed), 422 validation (field errors by pointer), 429 throttled.
The UI maps them to `ServiceError` / `NotFoundError` (`src/services/errors.ts`).

### Audit

Every write records an audit entry in the same transaction (the shop's `record_audit`):

```
AuditEntry { id, at, actor: { id, name, email, role }, action: "<area>.<verb>",
             target: { type, id, label }, changes: { field: { from, to } } | null, note }
```

`target.type` is one of `account | card | team | subscription | plan | feature`; `label` is the
human label at the time (email, serial, team name). Optional `note` is the reason the staff
member typed. Actions are listed per endpoint below; the labels the UI shows live in
`src/modules/ops/format.ts` (`AUDIT_ACTION_LABELS`).

### Emails

Emails cost money. The only email ops can trigger is **Send password reset** (one per click,
throttled per account; the response says when the next one is allowed).

---

## Overview

Mock: `src/modules/ops/services/overview.ts`. Page: `/ops` (`OpsOverviewView.vue`).

### `GET /connect/ops/overview`

Permission: ops, admin. No audit. Cache 60 s server-side.

Response `200 OpsOverview`:

```json
{
  "accounts": { "total": 60, "active": 55, "suspended": 5, "new7d": 2, "new30d": 9 },
  "paid": { "pro": 14, "team": 24 },
  "mrr": { "amount": 61900, "currency": "EUR" },
  "profiles": { "total": 98, "published": 79, "discoverable": 42 },
  "cards": {
    "unclaimed": 40,
    "active": 75,
    "unassigned": 15,
    "lost": 10,
    "deactivated": 10,
    "total": 150
  },
  "signups": [{ "date": "2026-09-07", "value": 3 }],
  "generatedAt": "2026-11-25T10:00:00Z"
}
```

- `paid`: active accounts on each paid plan (Team counts every member; the subscription is the
  owner's).
- `mrr`: sum of `active` and `past_due` subscriptions (not `trialing`, not `canceled`), yearly
  amounts divided by 12, in EUR minor units.
- `signups`: 12 weekly buckets (Monday, UTC), oldest first.

### `GET /connect/ops/audit?limit=8` (recent activity)

The Overview shows the 8 newest audit entries (same endpoint as the Audit log; see that section
for filters). Permission: ops, admin.

---

<a id="audience"></a>

## Audience

Service: `src/modules/ops/services/audience.ts`. Page: `/ops/audience` (`OpsAudienceView.vue`).
Aggregate only: no IPs, no user agents, no cookies (see
networking-api-requirements.md#analytics-data).

### `GET /connect/ops/audience?range=7d|30d|90d|12m`

Permission: ops, admin. No audit. Default range `30d`; anything else is 422 (`/range`). Cached
5 min server-side per range (one shared key, constant query count on a miss).

Response `200 OpsAudience`:

```json
{
  "range": "30d",
  "from": "2026-10-27T10:00:00Z",
  "to": "2026-11-26T10:00:00Z",
  "visits": {
    "total": 412,
    "countries": [{ "country": "PT", "views": 210 }],
    "devices": [{ "device": "mobile", "views": 301 }],
    "os": [{ "os": "ios", "views": 180 }],
    "browsers": [{ "browser": "safari", "views": 150 }],
    "campaigns": [{ "source": "linkedin", "medium": "social", "campaign": "launch", "views": 90 }],
    "referrers": [{ "domain": "linkedin.com", "views": 70 }],
    "countriesOther": 0,
    "devicesOther": 0,
    "osOther": 0,
    "browsersOther": 0,
    "campaignsOther": 0,
    "referrersOther": 0
  },
  "signups": {
    "total": 31,
    "paid": 6,
    "campaigns": [
      { "source": "linkedin", "medium": "social", "campaign": "launch", "signups": 12, "paid": 3 }
    ]
  },
  "generatedAt": "2026-11-26T10:00:00Z"
}
```

- `visits`: profile views (public page views and NFC taps; bots and repeat views by the same
  visitor within 30 minutes are never stored), newest `range`. Each breakdown has the top 50
  rows, most views first; `<name>Other` sums the rest. `null` = unknown/none (e.g. no UTM
  parameters, no referrer, private IP).
- `device`: `mobile` | `tablet` | `desktop`. `os`: `ios` | `android` | `windows` | `macos` |
  `chromeos` | `linux` | `other`. `browser`: `chrome` | `safari` | `firefox` | `edge` | `samsung` |
  `opera` | `instagram` | `facebook` | `linkedin` | `other` (in-app browsers are their own family).
  iPadOS Safari reports itself as a Mac, so it counts as desktop/macOS.
- `signups`: Connect accounts whose first touch was recorded in the range
  (`POST /connect/attribution`), by first-touch source/medium/campaign (top 50). `paid` = a
  non-manual Pro/Team subscription that is `active` or `past_due` now (same rule as MRR).

### `GET /connect/ops/audience/export.csv?range=`

Permission: ops, admin. Same (cached) data as CSV, UTF-8 with BOM, one row per breakdown entry:
`section,country,device,os,browser,source,medium,campaign,domain,views,signups,paid` with
sections `visits_by_country|device|os|browser|campaign|referrer` and `signups_by_campaign`.
Cells that could start a spreadsheet formula are prefixed with `'`. Filename
`kedak-audience-<range>-<date>.csv`.

---

## Accounts

Mock: `src/modules/ops/services/accounts.ts` (spec `accounts.spec.ts`). Pages: `/ops/accounts`
(`OpsAccountsView.vue`) and `/ops/accounts/:id` (`OpsAccountView.vue`, panels in
`components/accounts/`). Types: `types.ts` "Accounts" section. Permission for every endpoint
here: ops and admin unless marked **admin**; production gets 403.

Every write returns the fresh `OpsAccountRecord` (except delete and password reset) so the UI can
replace its cache. Reasons and notes: required where stated, max 500 characters (422 otherwise).

### `GET /connect/ops/accounts`

Query: `limit`, `cursor`, `q` (name, email or any profile slug; case-insensitive contains),
`sort` = `newest` (default) | `oldest` | `name` | `last_active` (never-active last),
`plan` = `free|pro|team`, `status` = `active|suspended`, `hasCards` = `true|false` (owns at least
one NFC card), `signedUp` = `7d|30d|90d|365d` (created within). Response
`200 Paged<OpsAccountSummary>` with `total`:

```json
{
  "data": [
    {
      "id": "acc_02a7p1",
      "name": "Amara Okafor",
      "email": "amara.okafor@example.com",
      "plan": "pro",
      "status": "active",
      "createdAt": "2026-10-02T09:14:00Z",
      "lastActiveAt": "2026-11-24T18:02:00Z",
      "profileCount": 2,
      "cardCount": 1,
      "teamId": null
    }
  ],
  "nextCursor": "bzoyMA==",
  "total": 60
}
```

The UI keeps every filter in its URL
(`/ops/accounts?q=&plan=&status=&cards=yes|no&signedUp=&sort=`), so the Overview link
`/ops/accounts?sort=newest` works. No audit.

### `GET /connect/ops/accounts/summary`

Counts for the filter tiles. `200 OpsAccountStats`:
`{ "total": 60, "free": 22, "pro": 14, "team": 24, "suspended": 5, "new7d": 2 }`. Plan counts
include suspended accounts. Cache 60 s. No audit.

### `GET /connect/ops/accounts/{id}`

`200 OpsAccountRecord` | 404. The summary fields plus:

| Field                                                              | Notes                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `emailVerified`, `provider` (`email`\|`google`), `suspendedReason` |                                                                                                                                                                                                                                                                                                                                             |
| `profiles[]`                                                       | `{ id, slug, name, published, discoverable, isPrimary, createdAt, publishHold, discoveryHold }`; holds are `{ at, reason, by }` or null                                                                                                                                                                                                     |
| `subscription`                                                     | The subscription giving the plan: `{ id, plan, status, provider, interval, amount, quantity, currentPeriodEnd, cancelAtPeriodEnd, comp, viaTeam }`. `comp` = `{ plan, endsAt, reason, grantedBy, grantedAt }` when `provider = manual`. `viaTeam` = owner `AccountRef` when the plan comes from a team the account doesn't own. null = Free |
| `cards[]`                                                          | `{ id, serial, status, profile, taps, lastTapAt }`                                                                                                                                                                                                                                                                                          |
| `team`                                                             | `{ id, name, role (owner\|admin\|member), owner, seats, seatsUsed, joinedAt }` or null                                                                                                                                                                                                                                                      |
| `featureOverrides[]`                                               | `{ feature, mode (grant\|revoke), note, expiresAt, createdAt, createdBy }` (expired ones are kept and shown as expired)                                                                                                                                                                                                                     |
| `passwordResetSentAt`, `passwordResetAvailableAt`                  | Cooldown: the next reset is allowed after `availableAt` (null = now)                                                                                                                                                                                                                                                                        |
| `deleteBlockedReason`                                              | Human sentence when delete would 409, else null                                                                                                                                                                                                                                                                                             |
| `attribution`                                                      | First touch ("Found Kedak via"): `{ utmSource, utmMedium, utmCampaign, referrerDomain, landingPath, firstSeenAt, recordedAt }` (nulls for missing values), or null when the account has none (created before tracking, or on the shop)                                                                                                      |
| `permissions`                                                      | `{ canSuspend, canResetPassword, canModerate, canComp, canOverride, canDelete }`: ops get the first three, admins all six                                                                                                                                                                                                                   |

No audit.

### `GET /connect/ops/accounts/{id}/audit`

Query `limit` (default 8), `cursor`. `200 Paged<AuditEntry>`, newest first: entries whose target
is the account, plus entries whose target is one of its subscriptions (comps, cancellations). The
detail page shows 8 and links "See all" to `/ops/audit?target=<accountId>` (the Audit log's
`target` filter should apply the same rule).

### `POST /connect/ops/accounts/{id}/suspend`

Body `{ "reason": "Spam profile reported" }` (required). `200 OpsAccountRecord`. 422 `reason`;
409 already suspended. **Connect only** (logins are shared with the shop): a `ConnectAccountState`
row blocks the Connect workspace API (every `IsConnectUser` endpoint answers 403
`account_suspended`); its public pages (`/@slug`: 403 `profile_unavailable`, not a 404) and card
taps (`/c/{token}`: the generic "not active yet" page) are unavailable, and it leaves people search.
The Kedak shop account and its login are not affected. Nothing is deleted. Audit `account.suspend`, changes `status: active -> suspended`, note = reason.

### `POST /connect/ops/accounts/{id}/reactivate`

Body `{ "reason": "..." }` (required). `200 OpsAccountRecord`. 422 `reason`; 409 not suspended.
Audit `account.reactivate`, changes `status: suspended -> active`, note = reason.

### `POST /connect/ops/accounts/{id}/password-reset`

No body. Sends **one** reset email (costs money). `200 { "sentTo", "sentAt", "availableAt" }`.
429 `throttled` within 10 minutes of the last staff-sent reset for that account (`detail` says
how long); 409 for a suspended account or Google-only sign-in (no password). Audit
`account.password_reset`. Mock: no email is sent.

### `DELETE /connect/ops/accounts/{id}` (admin): delete Connect data

`204`. 409 `owns_team` (owns a team with other members: transfer it or remove the members first)
or 409 `active_subscription` (a live Stripe subscription: cancel it first). The UI asks the
admin to type the account email. Effects: deletes the account's **Kedak Connect data** (profiles
with their links, events and share settings; contacts, leads, tags, uploads, integrations, API
keys; team seats; a team it owns alone; overrides; its subscription row, comps included) and
releases its NFC cards (`owner`/`profile` cleared, status `deactivated`, `releasedAt` set). The
Kedak account (shared with the shop) and its shop orders stay, so it still lists as a Free
account. Audit `account.delete` ("Deleted Connect data", target label = email).

### `POST /connect/ops/accounts/{id}/profiles/{profileId}/moderation`

Body `{ "action": "unpublish" | "republish" | "hide_from_discovery" | "restore_discovery",
"reason": "..." }`. `reason` is required for `unpublish` and `hide_from_discovery` (422),
optional otherwise. `200 OpsAccountRecord`; 404 profile; 409 when the action doesn't apply
(already unpublished, no hold to lift…).

- `unpublish`: `published = false` plus a `publishHold`; `/@slug` stops loading and the owner
  can't republish while the hold is set.
- `republish`: clears the hold, `published = true`.
- `hide_from_discovery`: `discoverable = false` plus a `discoveryHold`; `/@slug` keeps loading
  (discoverable only controls people search / suggestions); the owner can't turn search back on.
- `restore_discovery`: clears the hold; `discoverable` stays off until the owner turns it on.

Audit `account.profile_unpublish` | `account.profile_republish` |
`account.profile_hide_discovery` | `account.profile_restore_discovery`, target the account
(label `email · /@slug`), changes by field, note = reason. The owner's own profile endpoints must
refuse to publish / set discoverable while the matching hold is set (409 `staff_hold`).

### `PUT /connect/ops/accounts/{id}/comp` (admin)

Body `{ "plan": "pro" | "team", "endsAt": "2027-03-01T23:59:59Z" | null, "reason": "Partner" }`.
Gives the plan at no charge: a subscription with `provider = manual`, amount 0, interval `year`,
`currentPeriodEnd = endsAt` (or one year, renewing, when null), `cancelAtPeriodEnd = endsAt !=
null`. An existing comp is replaced. `200 OpsAccountRecord`. 422 `plan`, `endsAt` (must be in
the future), `reason`. 409 when the account has a live Stripe subscription, or its plan comes from
a team it doesn't own. At `endsAt` the account drops to Free (scheduled job). Audit
`subscription.comp` (target the subscription, label = email; changes `plan`, `endsAt`; note =
reason).

### `POST /connect/ops/accounts/{id}/comp/end` (admin)

Body `{ "reason": "..." }` (optional). Cancels the manual subscription now; the account drops to
Free. `200 OpsAccountRecord`; 409 no comp. Audit `subscription.comp_end`.

### `PUT /connect/ops/accounts/{id}/entitlements/{feature}` (admin)

Body `{ "mode": "grant" | "revoke", "note": "Ticket 4312", "expiresAt": "..." | null }` (the mock
also takes `feature` in the body). `feature` is a key of `src/features/catalog.ts`. Creates or
replaces the account's override: grant = on although the plan lacks it; revoke = off although
the plan has it; global release flags still win (same rule as `features/access.ts`). After
`expiresAt` the override stops applying. `200 OpsAccountRecord`. 422 `feature` (unknown),
`mode`, `note` (required), `expiresAt` (future). Audit `account.feature_grant` |
`account.feature_revoke`, target the account (label `email · feature`), changes
`{ [feature]: { from: previous mode | "plan", to: mode } }`, note. Supersedes the
`/connect/admin/accounts/{accountId}/entitlements/{feature}` support endpoint for staff use.

### `DELETE /connect/ops/accounts/{id}/entitlements/{feature}` (admin)

`200 OpsAccountRecord`; 404 no override. Access goes back to the plan's. Audit
`account.feature_override_remove`.

---

## Cards

Mock: `src/modules/ops/services/cards.ts` (specs `cards.spec.ts`). Pages: `/ops/cards`
(`OpsCardsView.vue`, production's home) and `/ops/cards/:id` (`OpsCardView.vue`). Types:
`types.ts` "Cards" (`OpsCardRow`, `OpsCardDetail`, `OpsCardSummary`, `CardBatchInput`,
`CardBatchResult`, `CardSecrets`, `CardPermissions`).

**Built** (`apps/connect_ops/cards_*.py`, tests `tests/connect/test_ops_cards.py`). Ids are the backend's
`card_…` (cards) and `usr_…` (accounts); the frontend treats ids as opaque.

Built on the existing model (`apps/connect_cards/models.py` `NfcCard`, rules in `services.py`):

- Identifiers (`apps/connect_cards/card_ids.py`, 2026-11-27; the old sequential `KD-NFC-000000`
  scheme is gone, existing rows were converted by migration `connect_cards.0004`):
  - `serial` `KD-XXXX-XXXX`: random, alphabet `23456789ABCDEFGHJKMNPQRSTUVWXYZ`, last character a
    weighted mod-31 check. Support id only: never a credential, never on the tap path.
  - tap token: 22 base62 characters (~128 bits); the chip holds `CONNECT_FRONTEND_URL + /c/{token}`.
    Stored as an HMAC-SHA256 digest (`tap_digest`, unique), key `CONNECT_CARD_KEY` (default
    `SECRET_KEY`; never change it once cards are encoded).
  - activation code `XXXX-XXXX-XXXX`: printed on the packaging, stored as an HMAC digest
    (`claim_digest`, unique, null once used). Single use: claiming by code or by tap clears it.
  - Plaintext tokens and codes exist only in the generate / regenerate responses (factory CSV).
    Audit rows, logs, lists and detail pages never contain them.
- **`unclaimed` is derived**: the model has no such status. The ops API reports a card with
  `owner = null` and status `unassigned`/`active` as `unclaimed` ("In stock"). `lost` and
  `deactivated` are reported as is, with or without an owner. `?status=unclaimed` filters on
  `owner IS NULL AND status NOT IN (lost, deactivated)`.
- Status transitions are the customer endpoint's (`allowed_actions`/`change_status`):
  lost/deactivated -> `reactivate`; anything else -> `lose` or `deactivate`. Reactivate settles to
  `active` (profile or member), `unassigned` (owner, no profile) or `unclaimed` (no owner).
- Card URL: `CONNECT_FRONTEND_URL + /c/{token}` (fixed on the chip; reassigning never needs an
  NFC write). Release and reassign keep the same token.
- New fields the ops area needs on `NfcCard`: `batch` (CharField 40, indexed), `notes` (300),
  `released_at` (nullable). `finish` and `order_reference` already exist.

### Card permissions

Every card payload carries `permissions` for the requesting staff member:

| Flag                                   | production               | ops  | admin              |
| -------------------------------------- | ------------------------ | ---- | ------------------ |
| `markLost`, `deactivate`               | only cards with no owner | yes  | yes                |
| `reactivate`                           | only cards with no owner | yes  | yes                |
| `release` (needs an owner), `reassign` | no                       | yes  | yes                |
| `delete`                               | no                       | no   | never-claimed only |
| `viewOwner` (owner/team as links)      | no (plain text)          | yes  | yes                |
| `regenerateSecrets`                    | unclaimed stock only     | same | same               |

Status flags also follow the transition rules (`markLost`/`deactivate` false on lost or
deactivated cards, `reactivate` only on them). "Never claimed" = no owner, `registered_at` and
`released_at` empty, `taps = 0`.

### `GET /connect/ops/cards`

Permission: production, ops, admin. No audit.

Query: `limit`, `cursor`, `q` (serial, owner email or name, profile slug; case-insensitive
contains), `status` (`unclaimed|active|unassigned|lost|deactivated`), `batch` (exact label),
`teamId` (`team_…`), `finish` (`Black|Silver|Gold|Signature`), `sort`
(`newest` default = created desc, `serial` asc, `last_tap` desc nulls last, `most_taps` desc).

Response `200 Paged<OpsCardRow>`:

```json
{
  "data": [
    {
      "id": "card_…",
      "serial": "KD-4F2A-9C7X",
      "status": "active",
      "owner": { "id": "usr_…", "name": "Amara Okafor", "email": "amara.okafor@example.com" },
      "profile": { "id": "prf_…", "slug": "amara-okafor", "name": "Amara Okafor" },
      "teamId": "team_…",
      "team": { "id": "team_…", "name": "Northwind Studio" },
      "batch": "B-2026-07",
      "finish": "Black",
      "taps": 128,
      "lastTapAt": "2026-11-24T18:03:00Z",
      "claimedAt": "2026-08-02T10:00:00Z",
      "createdAt": "2026-07-14T09:00:00Z"
    }
  ],
  "nextCursor": "…",
  "total": 150
}
```

### `GET /connect/ops/cards/summary`

Permission: production, ops, admin (the Overview counts are ops-only, so production's stat tiles
come from here). Cached 5 min server-side under a versioned key; any card or team save (and
every batch add) bumps the version, so the next read is fresh.

```json
{
  "counts": {
    "unclaimed": 40,
    "active": 75,
    "unassigned": 15,
    "lost": 10,
    "deactivated": 10,
    "total": 150
  },
  "batches": [{ "label": "Nov 2026 run", "count": 50 }],
  "teams": [{ "id": "team_…", "name": "Atlas Realty" }],
  "finishes": ["Black", "Silver", "Gold", "Signature"]
}
```

`batches` newest label first; `teams` that hold cards.

### `GET /connect/ops/cards/export.csv`

Same filters and sort as the list, no paging. Permission: production, ops, admin. No audit.
`200 text/csv; charset=utf-8` with BOM, `Content-Disposition: attachment;
filename="kedak-cards-YYYY-MM-DD.csv"`. Columns:
`serial,status,finish,batch,owner_email,profile_slug,team,taps,last_tap_at,claimed_at,created_at`.
Stream it (the inventory can grow to tens of thousands of rows).

### `POST /connect/ops/cards/batches` ("Generate cards")

Creates a production batch of unclaimed cards with server-made identifiers. Permission:
production, ops, admin (production handles stock).

Body (`CardBatchInput`): `{ "count": 50, "batch": "Nov 2026 run", "finish": "Black", "notes": "Second press" }`.
Rules: `count` 1–500; `batch` required, ≤ 40 chars; `finish` one of the four (default `Black`);
`notes` ≤ 300. One transaction (`bulk_create`), owner null, status `unassigned`, a fresh random
serial (checked against the inventory; the unique constraint is the final guard, retried with new
values), tap token and activation code per card.

- `201 CardBatchResult` (`Cache-Control: no-store`): `{ "batch", "added", "finish", "filename":
"kedak-factory-nov-2026-run-YYYY-MM-DD.csv", "csv" }`. `csv` (UTF-8 with BOM) has the columns
  `serial,finish,batch,tap_url,activation_code`: the **only copy** of the tap URLs and codes.
  The UI downloads it straight away and offers "Download again" until the dialog closes.
- `422 invalid` with field errors `/count`, `/batch`, `/finish`, `/notes`.
- The old range/list modes, `?dryRun`, `skipDuplicates` and CSV import of factory serials are
  gone (the factory encodes our URLs instead); extra fields are ignored.

Audit `card.batch_add`: target = first new card, label `"<batch> (<n> cards)"`, changes
`{ count, finish }`, note = notes. No serials, tokens or codes in the audit row.

### `POST /connect/ops/cards/{id}/secrets` ("Regenerate link and code")

For a lost factory file or a damaged chip. Permission: production, ops, admin; only unclaimed
cards (no owner, not lost/deactivated), else 409 `card_claimed`. Body `{ "reason"?: string }`.
New tap token and activation code; the old ones stop working (the chip must be encoded again).
`200 CardSecrets` (`no-store`): `{ id, serial, tapUrl, activationCode, filename, csv }`, shown
once on the card page. Audit `card.secrets_regenerated` (label = serial, note = reason, no
secrets).

Production staff get 403 `permission_denied` on status changes of cards that have an owner;
role checks (e.g. production calling release) answer 403 `forbidden`.

### `GET /connect/ops/cards/{id}`

Permission: production, ops, admin. 404 `card_not_found`. Response `200 OpsCardDetail` = the
row plus `notes`, `releasedAt`, `activationPending` (unclaimed with an unused code; never the code
or the tap URL), `history`
(audit entries with target card `{id}`, newest first, `AuditEntry` shape) and `permissions`.

### `POST /connect/ops/cards/{id}/status`

Body `{ "action": "lose" | "deactivate" | "reactivate", "reason"?: string }` -> `200
OpsCardDetail`. Permission: ops, admin; production only for cards without an owner (else 403).
409 `invalid_transition` per the rules above. Audit `card.mark_lost` | `card.deactivate` |
`card.reactivate`, changes `{ status: { from, to } }`, note = reason. The UI confirms first.

### `POST /connect/ops/cards/{id}/release`

Removes the owner (the card goes back to stock), same effect as the owner's `remove_card`:
owner, team, member, profile, label, taps and `last_tap_at`, `registered_at` cleared,
`released_at = now`. `lost`/`deactivated` keep their status; otherwise `unclaimed`.
Body `{ "reason": "Customer returned it" }` (required, ≤ 300). Permission: ops, admin.
`200 OpsCardDetail`; 409 `not_claimed` (no owner); 422 `/reason`. Audit `card.release`, changes
`{ owner: { from: email, to: null }, status? }`, note = reason. No email to the old owner.

### `POST /connect/ops/cards/{id}/reassign`

Body `{ "accountId": "usr_…", "reason": "…" }` (both required). Permission: ops, admin.
The new owner gets the card with no profile (they pick one in the app), taps reset,
`registered_at = now`, team = the new owner's team when they manage team cards (else null);
`lost`/`deactivated` keep their status, otherwise `unassigned`. `200 OpsCardDetail`; 422
`/accountId` (unknown, suspended, or already the owner), `/reason`. Audit `card.reassign`,
changes `{ owner: { from, to }, status? }`. The picker searches `GET /connect/ops/accounts?q=&limit=8`
(Accounts section).

### `DELETE /connect/ops/cards/{id}`

Permission: admin. Only never-claimed cards (mis-encoded stock); otherwise 409 `card_claimed`
("deactivate it instead"). `204`. Audit `card.delete` (label = serial). UI: type the serial to
confirm.

Customer claims appear in a card's history as `card.claimed` (actor = the customer, changes
`{ owner, method: tap | code }`).

---

## Teams

Mock: `src/modules/ops/services/teams.ts` (specs `teams.spec.ts`). Pages: `/ops/teams`
(`OpsTeamsView.vue`) and `/ops/teams/:id` (`OpsTeamView.vue`). Types: `types.ts` "Teams"
(`OpsTeamRow`, `OpsTeam`, `OpsTeamMemberRow`, `TeamPermissions`, `TeamFilters`).
Permission for every endpoint: ops, admin to read; **writes are admin only** (ops is read only).

Backend: `apps/connect_team` (`Team`, `TeamMember`). New on `Team`: `status`
(`active|suspended`), `suspended_at`, `suspended_reason`. `seatsUsed` = every member row,
pending invitations included (each holds a seat in `connect_team`). **Built**
(`apps/connect_ops/teams_*.py`, tests `tests/connect/test_ops_teams.py`).

- `roleCounts` and member `role` use owner / admin / member; team managers count as members.
  `roleCounts` covers joined members (not invitations).
- `members` lists joined members only (id = the account id `usr_…`, used by transfer-owner);
  `status` is `suspended` when the team suspended the member, the account is suspended in
  Connect, or the login is disabled.
- `plan` is `team` while the owner's Team subscription grants it and the team is active,
  otherwise `free`. `subscription` is the owner's subscription when its plan is `team`.
- Suspension is enforced in `connect_core.entitlements` (a Team subscription of a suspended
  team grants nothing), so the owner and members drop to Free immediately and team workspace
  endpoints answer 403 `feature_not_in_plan`.

### Team permissions

`{ changeSeats, transferOwner, suspend, reactivate }`: all false for ops. Admin: `changeSeats`
always, `transferOwner` when another active member exists, `suspend` on active teams,
`reactivate` on suspended ones.

### `GET /connect/ops/teams`

Query: `limit`, `cursor`, `q` (team name, owner email or name), `billing`
(`active|trialing|past_due|canceled|none`: the team subscription's status; `none` = no
subscription or canceled), `seats` (`full` = used ≥ seats, `available`), `status`
(`active|suspended`), `sort` (`newest` default, `oldest`, `name`, `seats_used`).

Response `200 Paged<OpsTeamRow>`:

```json
{
  "data": [
    {
      "id": "team_…",
      "name": "Northwind Studio",
      "owner": { "id": "usr_…", "name": "Daniel Rossi", "email": "daniel.rossi@example.com" },
      "seats": 8,
      "seatsUsed": 3,
      "createdAt": "2026-03-02T10:00:00Z",
      "status": "active",
      "plan": "team",
      "roleCounts": { "owner": 1, "admin": 1, "member": 1 },
      "subscription": { "id": "sub_…", "status": "active", "interval": "month", "quantity": 8 }
    }
  ],
  "nextCursor": null,
  "total": 8
}
```

### `GET /connect/ops/teams/{id}`

`200 OpsTeam` = the row plus `members` (`{ id, name, email, role: owner|admin|member, joinedAt,
status: active|suspended }` — the member's account status; owner first), `subscriptionId`,
`suspendedAt`, `suspendedReason`, `cards` (first 100 team cards as `OpsCardRow`, by serial),
`cardCount` and `permissions`. 404 `team_not_found`.

### `POST /connect/ops/teams/{id}/seats`

Body `{ "seats": 12, "reason": "Customer asked by email" }` (reason required). Admin.
422 `/seats` when below `seatsUsed` ("can't go below N"), under 1, over 500 or unchanged;
422 `/reason`. Updates the team subscription `quantity` (Stripe: update the subscription item
quantity with proration; manual subscriptions just store it). `200 OpsTeam`. 409
`no_subscription` when the owner has no live Team subscription (seats always follow what the
owner pays for, `connect_team.services.sync_seats`). 503 `billing_not_configured` when a
Stripe-billed team's seats change on a server without Stripe keys; Stripe errors are 502. Audit
`team.seats_update`, changes `{ seats: { from, to } }`, note = reason.

### `POST /connect/ops/teams/{id}/transfer-owner`

Body `{ "accountId": "usr_…", "reason"?: "…" }`. Admin. The account must be an active member
other than the owner (422 `/accountId`). The old owner becomes `admin`; billing (the team
subscription and its Stripe customer) moves to the new owner. `200 OpsTeam`. 409
`active_subscription` when the new owner pays for a plan of their own (a free or ended
subscription row of theirs is replaced). Audit
`team.transfer_owner`, changes `{ owner: { from: email, to: email } }`. UI confirms in a dialog.

### `POST /connect/ops/teams/{id}/suspend`

Body `{ "reason": "Chargeback" }` (required). Admin. 409 `already_suspended`. Members lose the
Team plan: entitlements fall back to Free (their profiles and cards keep working within Free
limits; nothing is deleted). The subscription is not touched (cancel it on Subscriptions).
`200 OpsTeam`. Audit `team.suspend`, changes `{ status: { from: active, to: suspended } }`.

### `POST /connect/ops/teams/{id}/reactivate`

Body `{ "reason"?: "…" }`. Admin. 409 `not_suspended`. Members get the Team plan back.
`200 OpsTeam`. Audit `team.reactivate`.

---

## Subscriptions

Built (backend `apps/connect_ops/subscriptions_*`). Service: `src/modules/ops/services/subscriptions.ts`. Page: `/ops/subscriptions`
(`OpsSubscriptionsView.vue`). Types: `OpsSubscription`, `SubscriptionQuery`, `OpsSubscriptionStats`.

Backed by `connect_core.Subscription` (one per user; Team billed to the owner). **Stripe is the
source of truth for Stripe subscriptions**: their plan, status, quantity and period end change
only through verified Stripe webhooks (`/connect/billing/webhooks/stripe`), never from ops. Ops
only reads them and links to the Stripe dashboard (`https://dashboard.stripe.com/subscriptions/<providerRef>`,
built in the UI from `providerRef`). Admins may change **manual** subscriptions (comps made by
support, `provider = "manual"`; rows without a provider are shown as manual too).

As built: account ids are `User.public_id` (`usr_…`). Listed rows are paid plans plus canceled
rows (a Stripe subscription that ended keeps `plan: "free"` after the webhook). `amount` uses the
price Stripe actually bills (`Subscription.unit_amount`, captured from webhooks) and falls back to
the current list price; manual = 0. `currentPeriodEnd` is `null` for a comp without an end date
and for ended Stripe subscriptions. `provider` may also be `paystack` (placeholder).

`OpsSubscription` (row and write response):

```json
{
  "id": "sub_2b9c1x",
  "account": { "id": "acc_2b8pq1", "name": "Amara Okafor", "email": "amara.okafor@example.com" },
  "plan": "team",
  "status": "active",
  "provider": "stripe",
  "providerRef": "sub_1Qabc123Kd",
  "interval": "month",
  "amount": { "amount": 3600, "currency": "EUR" },
  "quantity": 6,
  "currentPeriodEnd": "2026-12-14T09:00:00Z",
  "cancelAtPeriodEnd": false,
  "createdAt": "2026-03-02T10:11:00Z",
  "teamId": "team_2b9k4m",
  "permissions": { "cancel": false, "resume": false, "end": false }
}
```

- `amount` is per `interval` for all seats (Team = per-seat price × `quantity`); `providerRef` is
  `provider_subscription_id` (null for manual).
- `permissions` (per request): `cancel` / `resume` / `end` are true only for **admins** on
  **manual** subscriptions that are not canceled (`cancel` when not already ending, `resume` when
  `cancelAtPeriodEnd`). Always false for ops and for Stripe subscriptions.

### `GET /connect/ops/subscriptions`

Permission: ops, admin. No audit.

Query: `limit`, `cursor`, `q` (account email or name, contains), `plan` (`pro|team`), `status`
(`active|trialing|past_due|canceled`), `provider` (`stripe|manual`), `interval` (`month|year`),
`sort`:

| `sort`              | Order                                                           |
| ------------------- | --------------------------------------------------------------- |
| `renewal` (default) | `currentPeriodEnd` ascending, canceled ones last                |
| `newest`            | `createdAt` descending                                          |
| `amount`            | monthly value descending (yearly amounts / 12, so they compare) |

Response `200 Paged<OpsSubscription>` with `total`. The audit log links subscription targets here
as `/ops/subscriptions?q=<account email>`; the page keeps every filter in the URL (`q`, `status`,
`plan`, `provider`, `interval`, `sort`).

### `GET /connect/ops/subscriptions/stats`

Permission: ops, admin. Counts over the whole table (list filters do not apply). Cache 60 s.

```json
{
  "active": 31,
  "trialing": 4,
  "pastDue": 2,
  "canceled": 5,
  "manual": 6,
  "mrr": { "amount": 61900, "currency": "EUR" }
}
```

`manual`: manual subscriptions (comps), any status, so it matches `?provider=manual`. `mrr`: same rule as the Overview
(`active` + `past_due`, yearly / 12, EUR minor units).

### `POST /connect/ops/subscriptions/{id}/cancel`

Cancel a manual subscription at the period end (the plan stays until `currentPeriodEnd`).
Permission: **admin**. Body `{ "note": "optional reason" }`. Response `200 OpsSubscription`.

- 404 unknown id. 409 `managed_by_provider` (Stripe: "Change it in the Stripe dashboard"),
  409 `already_canceled`, 409 `already_canceling`, 409 `no_period_end` (a comp without an end
  date can only be ended now).
- Also sets the account's comp end date (`comp.endsAt`, Accounts section) to `currentPeriodEnd`.
- Audit: `subscription.cancel_at_period_end`, target `subscription` (label = account email),
  changes `{ cancelAtPeriodEnd: { from: false, to: true } }`, note.

### `POST /connect/ops/subscriptions/{id}/resume`

Undo the above. Permission: **admin**. Body `{ "note"? }`. Response `200 OpsSubscription`.
409 `managed_by_provider`, `already_canceled`, `not_canceling`. Clears `comp.endsAt`.
Audit: `subscription.resume`, changes `{ cancelAtPeriodEnd: { from: true, to: false } }`.

### `POST /connect/ops/subscriptions/{id}/end`

End a manual (comped) subscription **now**. Permission: **admin**. Body `{ "note": "required" }`.
Response `200 OpsSubscription` (`status: canceled`, `currentPeriodEnd` = now).

- Same effect as ending the comp from the account page (`POST /connect/ops/accounts/{id}/comp/end`,
  Accounts section): the account drops to Free (a Team comp: the team loses Team features). The
  backend can implement both on one service function.
- 422 `/note` required. 409 `managed_by_provider`, `already_canceled`.
- Audit: `subscription.comp_end`, target `subscription`, changes `{ plan: { from, to: "free" } }`,
  note. The UI confirms in a dialog that requires the note.

Not offered (by design): changing a Stripe subscription from ops (refunds, plan changes, seat
changes go through the Stripe dashboard or the customer's billing portal); creating comps
(account page, `PUT /connect/ops/accounts/{id}/comp`).

---

## Plans & features

Built (backend `apps/connect_ops/plans_*`, settings in `connect_core.PlanSettings`, read through
`apps/connect_core/pricing.py`). Service: `src/modules/ops/services/plans.ts`. Page:
`/ops/plans` (`OpsPlansView.vue`), **admin only** (the route, the sidebar item and every endpoint
below). Types: `OpsPlanCatalogue`, `OpsPlan`, `PlanUpdateInput`, `OpsFeatureFlag`,
`OpsEntitlementOverride`, `OverrideQuery`.

Sources of truth on the backend: `apps/connect_core/features.py` (catalogue, plans, limits and
the default prices; mirrored in `src/features/*`), a new plan settings table (one row per plan:
`monthly_price` minor units, `visible`, `updated_by`, `updated_at`; plus one shared
`yearly_discount_percent` with its own `updated_by` / `updated_at`; no row = the code default), `FeatureFlag` (global switch per feature, `updated_by`),
`EntitlementOverride` (per account and feature, `created_by`), `CONNECT_FEATURE_FLAGS` env.
Access rule (unchanged): allowed = flag on AND (override grant OR (plan includes AND not revoked)).

The existing support endpoints in `connect_billing` (`PUT /connect/admin/flags/{feature}`,
`PUT|DELETE /connect/admin/accounts/{id}/entitlements/{feature}`, used by `/app/plans` support
tools) do the writes already; the ops endpoints add listing, reset, the updated-by fields and the
ops audit actions. Keep one service function per write so both paths audit the same way.

### `GET /connect/ops/plans`

Permission: admin. No audit. Features and limits are read-only (code); prices, the yearly
discount and Free's visibility come from the plan settings (code defaults until changed).

Response `200 OpsPlanCatalogue` (plans in the order free, pro, team):

```json
{
  "plans": [
    {
      "key": "team",
      "name": "Team",
      "audience": "team",
      "tagline": "One brand, shared leads and cards for your whole team.",
      "perMember": true,
      "monthly": { "amount": 600, "currency": "EUR" },
      "yearlyPerMonth": { "amount": 480, "currency": "EUR" },
      "yearly": { "amount": 5760, "currency": "EUR" },
      "yearlyDiscountPercent": 20,
      "limits": { "profiles": 3, "contacts": null, "galleryImages": 24, "teamSeats": 10 },
      "features": ["profile.multiple", "profile.custom-branding", "..."],
      "accountCount": 24,
      "visible": true,
      "updatedBy": { "id": "usr_…", "name": "Adam Admin", "email": "admin@kedak.site" },
      "updatedAt": "2026-11-20T09:12:00Z",
      "permissions": { "editPrice": true, "toggleVisibility": false }
    }
  ],
  "yearlyDiscountPercent": 20,
  "discountUpdatedBy": null,
  "discountUpdatedAt": null
}
```

- `monthly`: the list price per month (per seat for Team). `yearlyPerMonth` =
  round(monthly × (100 − discount) / 100) to the cent; `yearly` = 12 × `yearlyPerMonth` (per seat
  for Team). Free: all zero and `yearlyDiscountPercent: 0`.
- `limits`: `null` = unlimited. `features`: catalogue order. `accountCount`: active accounts on
  the plan (Team counts every member).
- `updatedBy` / `updatedAt`: last price or visibility change on that plan (null = never).
- `permissions`: `editPrice` for paid plans, `toggleVisibility` for Free only (Pro and Team are
  always visible).

### `PATCH /connect/ops/plans/{key}`

Change a paid plan's monthly price, or show/hide the Free plan. Permission: admin. Body
`PlanUpdateInput` (either or both fields, plus an optional `note`):

```json
{ "monthlyPrice": { "amount": 950, "currency": "EUR" } }
```

```json
{ "visible": false }
```

Response `200 OpsPlan` (as in the list).

- 404 unknown plan. `monthlyPrice` on Free, or `visible` on Pro/Team: 422 on that field.
- `monthlyPrice`: EUR only, whole minor units, 1 to 99,999 (€999.99); 422 field
  `monthlyPrice` otherwise. The UI takes euros with two decimals and sends minor units.
- **Stripe prices are immutable.** A price change creates new Stripe Prices (monthly, and yearly at
  the current discount) on the plan's Product and moves the plan's lookup keys to them
  (`transfer_lookup_key: true`), so checkout, which resolves prices by lookup key, uses the new
  price at once. Old prices stay active: **existing subscribers keep their current price until
  they renew or change plan** (no proration, no subscription updates). Archive old prices only
  once nobody is on them.
- **Free visibility**: hidden = left out of the public catalogue; existing Free accounts keep
  working and sign-up without a paid plan still lands on Free (the customer UI just stops
  offering it). New visitors only see the paid plans.
- **Public catalogue**: `GET /connect/plans` (customer pricing, `/app/plans`, landing, teams,
  gift) returns the current prices and discount from the plan settings and omits hidden plans
  (`{ data: [{ key, name, audience, tagline, highlight, prices: { month, year }, yearlyPerMonth,
yearlyDiscountPercent, perMember, features, limits }], yearlyDiscountPercent }`). Cached on the
  server under a versioned key bumped on every save, and `Cache-Control: public, max-age=60,
stale-while-revalidate=600`. The customer UI reads it through `usePublicPlans()`
  (`src/queries/plans.ts`); `src/features/plans.ts` values are only the loading fallback.
- **Stripe sync result** (as built): write responses (`PATCH /plans/{key}`, `PUT /plans/discount`)
  carry `stripeSynced` (`null` = nothing to send, `true`, or `false` when Stripe isn't configured
  or refused) and `stripeMessage`. The change is saved either way; the UI shows a warning toast.
  The Stripe calls run in `transaction.on_commit`.
- No actual change: `200`, no audit entry.
- Audit: `plan.price_update`, target `{ type: "plan", id: key, label: plan name }`, changes
  `{ monthlyPrice: { from: Money, to: Money } }`; `plan.visibility`, changes
  `{ visible: { from, to } }`. Both carry the note when given.

### `PUT /connect/ops/plans/discount`

The yearly discount every paid plan shares. Permission: admin. Body
`{ "yearlyDiscountPercent": 25, "note": "optional" }`. Response `200 OpsPlanCatalogue` (every
yearly price changes).

- Whole number 0 to 50; 422 field `yearlyDiscountPercent` otherwise.
- Creates new yearly Stripe Prices for every paid plan and transfers the yearly lookup keys, as
  above; existing yearly subscribers keep their price until renewal or a plan change.
- Same value: `200`, no audit entry.
- Audit: `plan.price_update`, target `{ type: "plan", id: "discount", label: "Yearly discount" }`,
  changes `{ yearlyDiscountPercent: { from, to } }`.
- The UI edits the price and the discount in one dialog ("Edit prices") and calls this endpoint,
  then `PATCH /plans/{key}`, only for what changed, after one confirmation.

### `GET /connect/ops/features`

Permission: admin. No audit. Response `200 OpsFeatureFlag[]`, one per catalogue feature, in
catalogue order:

```json
{
  "key": "sharing.wallet",
  "label": "Apple and Google Wallet",
  "description": "Your profile as a wallet pass.",
  "category": "Sharing",
  "plans": ["pro", "team"],
  "enabled": true,
  "defaultEnabled": true,
  "defaultSource": "catalog",
  "override": true,
  "updatedBy": { "id": "usr_…", "name": "Adam Admin", "email": "admin@kedak.site" },
  "updatedAt": "2026-11-13T08:30:00Z",
  "grants": 1,
  "revokes": 0
}
```

- `defaultEnabled`: `CONNECT_FEATURE_FLAGS` env value when set (`defaultSource: "env"`), else the
  catalogue `flag` (`"catalog"`). `override`: the `FeatureFlag` row's `enabled`, or `null` when
  there is no row. `enabled` = `override ?? defaultEnabled` (what `current_flags()` returns).
- `updatedBy` / `updatedAt`: the row's `updated_by` / `updated_at` (null without a row).
- `grants` / `revokes`: live (not expired) `EntitlementOverride` rows for the feature.

### `PUT /connect/ops/features/{key}/flag`

Switch a feature on or off **for everyone**. Permission: admin. Body
`{ "enabled": false, "note": "optional" }`. Response `200 OpsFeatureFlag`.

- Upserts the `FeatureFlag` row (`updated_by` = actor), then clears every cached entitlement
  (the current `set_flag` only invalidates the actor's cache: it must reach all users, e.g. a
  cache version bump).
- 404 unknown feature. The UI confirms turning a feature **off** ("Every account loses X").
- Audit: `feature.flag_update`, target `{ type: "feature", id: key, label: feature label }`,
  changes `{ enabled: { from: <previous effective>, to } }`, note.

### `DELETE /connect/ops/features/{key}/flag`

"Reset to default": deletes the `FeatureFlag` row so the env / catalogue default applies again.
Permission: admin. Response `200 OpsFeatureFlag` (with `override: null`). Body `{ "note"? }`.

- 404 unknown feature. No row: no-op, `200`, no audit entry.
- Audit: `feature.flag_reset`, changes `{ enabled: { from: <override>, to: <default> } }`.

### `GET /connect/ops/overrides`

Every live per-account override across accounts (the account page shows one account's).
Permission: admin. No audit.

Query: `limit`, `cursor`, `q` (account email / name, feature key / label, note), `feature`,
`mode` (`grant|revoke`), `sort` (`newest` default = `createdAt` desc; `expiring` = `expiresAt`
asc, never-expiring last). Expired overrides (`expiresAt <= now`) are not listed.

Response `200 Paged<OpsEntitlementOverride>` with `total`:

```json
{
  "id": "acc_2b8pq1:analytics.advanced",
  "account": { "id": "acc_2b8pq1", "name": "Amara Okafor", "email": "amara.okafor@example.com" },
  "feature": "analytics.advanced",
  "featureLabel": "Advanced analytics",
  "mode": "grant",
  "note": "Trial for the Lagos meetup partners",
  "expiresAt": "2026-12-16T10:00:00Z",
  "createdAt": "2026-11-16T10:00:00Z",
  "createdBy": "Adam Admin",
  "permissions": { "remove": true }
}
```

The item is the Accounts section's `OpsFeatureOverride` plus `id` (account + feature: one
override per pair, matching the `connect_override_unique_feature` constraint), `account` and
`featureLabel`.

**Adding and editing** overrides happens on the account page only:
`PUT /connect/ops/accounts/{id}/entitlements/{feature}` (Accounts section). **Removing** from this
overview calls the same `DELETE /connect/ops/accounts/{id}/entitlements/{feature}` (audit
`account.feature_override_remove`), so there is no separate delete endpoint here. The UI confirms
the removal.

---

## Demo requests

<a id="demo-requests"></a>

Service: `src/modules/ops/services/demoRequests.ts`. Pages: `/ops/demo-requests` (list with status
tabs) and `/ops/demo-requests/:id` (`OpsDemoRequestsView.vue`, `OpsDemoRequestView.vue`), ops and
admin; production gets 403. Live in `kedak-bank-api/apps/connect_ops/demo_requests_*.py` (rules)
and `apps/connect_demo` (public side, sessions). Public side:
[networking brief › Demo access](networking-api-requirements.md#demo-access).

Request payload (list rows and detail are the same shape):

```json
{
  "id": "dmr_…", "name": "Ada Lovelace", "email": "ada@analytical.io", "company": "Analytical",
  "teamSize": "11-50", "message": "…", "source": "teams",
  "status": "pending | approved | declined | revoked | expired",
  "createdAt": "…", "decidedAt": null, "decidedBy": null, "declineNote": null,
  "access": null | {
    "id": "dma_…", "state": "unused | active | ended | revoked | expired",
    "linkExpiresAt": "…", "firstUsedAt": null, "endsAt": null,
    "sends": 1, "lastSentAt": "…", "resendAvailableAt": "… | null"
  },
  "permissions": { "approve": true, "decline": true, "revoke": false, "resend": false }
}
```

`status` is derived on read: an approved request whose link expired unused or whose 7 days are
over reads (and filters) as `expired`.

### `GET /connect/ops/demo-requests`

Query: `q` (name, email, company), `status`, `sort` (`newest` default, `oldest`), `limit`, `cursor`.
Response: `{ data, nextCursor, total, counts: { pending, approved, declined, revoked, expired },
notifications: { sentToday, skippedToday, dailyCap } }`. The page shows a warning when staff
notification emails were skipped today (daily cap 20).

### `GET /connect/ops/demo-requests/{id}`

404 `demo_request_not_found`.

### `POST /connect/ops/demo-requests/{id}/approve`

Body `{}`. Pending only (409 `not_pending`); 409 `demo_workspace_missing` until the demo workspace
is set up (`manage.py setup_connect_demo_workspace`). Creates the access with a fresh token and
sends exactly one email with the link after commit. Audit `connect.demo.approved`.

### `POST /connect/ops/demo-requests/{id}/decline`

Body `{ note?: string (≤ 500), sendNote?: boolean }`. Pending only. The note is kept for staff and
emailed only when `sendNote` is true (422 `/note` when true without a note). Audit
`connect.demo.declined`.

### `POST /connect/ops/demo-requests/{id}/revoke`

Body `{ reason?: string }`. Approved with the link unused or the demo running (409 `not_active`).
The link stops working and an open session ends on its next request. The UI asks to type the
requester's email. Audit `connect.demo.revoked`.

### `POST /connect/ops/demo-requests/{id}/resend`

Body `{}`. Approved, link never used, not revoked (409 `not_active` / `link_used`). Once only
(409 `resend_limit`), at least 10 minutes after the last send (409 `resend_cooldown`, `retryAfter`
seconds). A new token replaces the old one (the previous link stops working) with a fresh 72 h.
Audit `connect.demo.link_resent`.

### Staff notification email

One email per new request (never for duplicates) to `CONNECT_DEMO_NOTIFY_EMAILS` (comma list) or,
when unset, the SMTP account (`EMAIL_HOST_USER`) if it is a valid address; at most 20 per UTC day.
It holds the request details and one "Review request" button to
`{CONNECT_FRONTEND_URL}/ops/demo-requests/{id}`: no token, opening it approves nothing.

### Overview

`GET /connect/ops/overview` adds `demoRequests: { pending }` (tile "Demo requests waiting"). The
demo workspace (owner and its seeded team) is left out of the account, profile and sign-up
numbers and of Audience visits.

## Audit log

Mock: `src/modules/ops/services/audit.ts`. Page: `/ops/audit` (`OpsAuditView.vue`), ops and admin.
Types: `AuditEntry`, `AuditFilters`, `AuditQuery`. The shape of an entry is under
[Conventions › Audit](#audit). Entries are append-only: no endpoint edits or deletes them.

### `GET /connect/ops/audit`

Permission: ops, admin. No audit (reads are not logged). Newest first.

Query (all optional, combined with AND):

| Param        | Meaning                                                                         |
| ------------ | ------------------------------------------------------------------------------- |
| `limit`      | 1–100 (UI 10/20/50/100)                                                         |
| `cursor`     | opaque, from `nextCursor`                                                       |
| `q`          | contains, case-insensitive, over `note` and `target.label`                      |
| `actor`      | staff user id (`actor.id`), or `system`                                         |
| `action`     | exact action (`account.suspend`) or an area prefix with `.*` (`subscription.*`) |
| `targetType` | `account \| card \| team \| subscription \| plan \| feature`                    |
| `target`     | one record's id (`target.id`): every entry about that record                    |
| `from`       | ISO date-time, inclusive                                                        |
| `to`         | ISO date-time, exclusive                                                        |

Response `200 Paged<AuditEntry>` with `total`. 422 `/from` when `from >= to`.

- The page keeps the filters in its URL: `?q`, `?actor=<id>`, `?action`, `?type`, `?target=<id>`
  (+ `targetLabel` for the chip), `?range=24h|7d|30d|90d|custom`, `?from`/`?to` (custom dates,
  `YYYY-MM-DD`; the UI sends `to` as the start of the next day, so the end date is included).
  Other pages link to it with `?target=<id>` ("Every entry about this record") and `?actor=<id>`.
- The Overview's recent activity is `GET /connect/ops/audit?limit=8`. The account page's history
  uses the Accounts section's `GET /connect/ops/accounts/{id}/audit` (same as `?target=<id>`).
- Index suggestion: `(at desc)`, `(target_id, at desc)`, `(actor_id, at desc)`, `(action, at desc)`.

### `GET /connect/ops/audit/actors`

Everyone who appears in the log, for the actor filter. Permission: ops, admin.
Response `200 AuditActor[]` sorted by name: `[{ "id", "name", "email", "role" }]` (`role`:
current staff role, or `system`). Small list; cache 5 min.

### `GET /connect/ops/audit/export.csv`

The current filter as CSV. Permission: ops, admin. Same query as the list (no `limit`/`cursor`).
Response `200 text/csv; charset=utf-8` with
`Content-Disposition: attachment; filename="kedak-connect-audit-YYYY-MM-DD.csv"`, newest first,
CRLF line ends, RFC 4180 quoting. Columns:

```
id,at,actor_name,actor_email,actor_role,action,action_label,target_type,target_id,target_label,changes,note
```

`changes` is the JSON object (`{"status":{"from":"active","to":"suspended"}}`), `action_label` the
readable label (`AUDIT_ACTION_LABELS`). Limit 10,000 rows: beyond that, 422 `export_too_large`
("Narrow the filters"). Stream the response. No audit entry (consider one later if exports must
themselves be tracked).

### Actions

Every action the ops UI records, with its label (`src/modules/ops/format.ts`):

| Area         | Actions                                                                                                                                                                                                                      |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| account      | `update`, `suspend`, `reactivate`, `password_reset`, `delete`, `profile_unpublish`, `profile_republish`, `profile_hide_discovery`, `profile_restore_discovery`, `feature_grant`, `feature_revoke`, `feature_override_remove` |
| card         | `batch_add`, `assign`, `unassign`, `release`, `reassign`, `mark_lost`, `deactivate`, `reactivate`, `delete`                                                                                                                  |
| team         | `update`, `seats_update`, `transfer_owner`, `member_remove`, `suspend`, `reactivate`                                                                                                                                         |
| subscription | `comp`, `comp_end`, `cancel`, `cancel_at_period_end`, `resume`, `update`                                                                                                                                                     |
| feature      | `flag_update`, `flag_reset`, `override`                                                                                                                                                                                      |
| plan         | `price_update` (monthly price or yearly discount), `visibility` (Free shown/hidden), `update` (reserved)                                                                                                                     |

The action filter is built from that table (grouped by area, with "All <area> actions" = `area.*`),
so a new action only needs its label added in `format.ts`.
