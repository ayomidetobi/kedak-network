/**
 * Contacts, tags and private notes (Kedak Connect API).
 *
 * Endpoints (docs/networking-api-requirements.md#contacts-notes-and-tags, #csv-import-export,
 * #bulk-operations): GET/POST /connect/contacts, GET/PATCH/DELETE /connect/contacts/{id},
 * POST/DELETE /connect/contacts/{id}/notes[/{noteId}], POST /connect/contacts/bulk-tags,
 * POST /connect/contacts/bulk-delete, GET /connect/contacts/export.csv,
 * POST /connect/contacts/import[/preview], GET/POST/PATCH/DELETE /connect/tags.
 *
 * The contact list is cursor-paged on the server; `listContactsPage` keeps the cursors it has
 * seen per filter set so the page-number pager only fetches the page it shows.
 */
import type { Contact, ContactInput, ContactSource, Tag, TagColour } from '../types/network'
import { ServiceError } from './errors'
import { del, download, get, patch, pointerField, post } from './http'

export const TAG_COLOURS: TagColour[] = ['copper', 'ink', 'blue', 'green', 'purple', 'red']

export const CONTACT_SOURCES: { value: ContactSource; label: string; icon: string }[] = [
  { value: 'exchange', label: 'Contact exchange', icon: 'pi pi-arrow-right-arrow-left' },
  { value: 'lead-form', label: 'Lead form', icon: 'pi pi-inbox' },
  { value: 'scan', label: 'Card scan', icon: 'pi pi-camera' },
  { value: 'manual', label: 'Added by you', icon: 'pi pi-pencil' },
  { value: 'import', label: 'CSV import', icon: 'pi pi-file-import' },
]

export function sourceLabel(source: ContactSource): string {
  return CONTACT_SOURCES.find((item) => item.value === source)?.label ?? source
}

export type ContactSort = 'recent' | 'name' | 'company'

export interface ContactFilters {
  q?: string
  tagIds?: string[]
  source?: Contact['source']
  favourites?: boolean
  sort?: ContactSort
}

export interface ContactPageParams extends ContactFilters {
  page: number
  pageSize: number
}

export interface ContactPage {
  data: Contact[]
  total: number
  page: number
  pageSize: number
}

export type TagWithCount = Tag & { contactCount: number }

interface CursorPage<T> {
  data: T[]
  nextCursor: string | null
  total?: number
}

/** Query parameters the API expects (empty values left out; tag ids comma-joined). */
export function contactQuery(filters: ContactFilters = {}): Record<string, string> {
  const params: Record<string, string> = {}
  const q = filters.q?.trim()
  if (q) params.q = q
  if (filters.tagIds?.length) params.tagIds = filters.tagIds.join(',')
  if (filters.source) params.source = filters.source
  if (filters.favourites) params.favourites = 'true'
  if (filters.sort && filters.sort !== 'recent') params.sort = filters.sort
  return params
}

/** Filters a contact list the same way the API does (pure; any-of tags). */
export function filterContacts(list: Contact[], filters: ContactFilters = {}): Contact[] {
  const q = filters.q?.trim().toLowerCase() ?? ''
  return list.filter((contact) => {
    if (
      q &&
      ![contact.fullName, contact.email, contact.company, contact.jobTitle, contact.location].some(
        (value) => value.toLowerCase().includes(q),
      )
    ) {
      return false
    }
    if (filters.tagIds?.length && !filters.tagIds.some((id) => contact.tagIds.includes(id))) {
      return false
    }
    if (filters.source && contact.source !== filters.source) return false
    if (filters.favourites && !contact.favourite) return false
    return true
  })
}

/** Sorts a copy: newest first, by name, or by company then name. */
export function sortContacts(list: Contact[], sort: ContactSort = 'recent'): Contact[] {
  return [...list].sort((a, b) =>
    sort === 'name'
      ? a.fullName.localeCompare(b.fullName)
      : sort === 'company'
        ? a.company.localeCompare(b.company) || a.fullName.localeCompare(b.fullName)
        : b.createdAt.localeCompare(a.createdAt),
  )
}

/** Every page of a cursor list (bounded: 100 rows a page, up to `maxPages`). */
async function allPages<T>(
  url: string,
  params: Record<string, string>,
  maxPages = 50,
): Promise<T[]> {
  const rows: T[] = []
  let cursor: string | null = null
  for (let index = 0; index < maxPages; index += 1) {
    const page: CursorPage<T> = await get<CursorPage<T>>(url, {
      ...params,
      limit: 100,
      ...(cursor ? { cursor } : {}),
    })
    rows.push(...page.data)
    cursor = page.nextCursor
    if (!cursor) break
  }
  return rows
}

export async function listContacts(filters: ContactFilters = {}): Promise<Contact[]> {
  return allPages<Contact>('/connect/contacts', contactQuery(filters))
}

/** Cursor for page n (index n - 1) per filter set; page 1 starts without a cursor. */
const pageCursors = new Map<string, (string | null)[]>()

/** Forget known cursors (after writes, so the pager starts fresh). */
export function resetContactPages() {
  pageCursors.clear()
}

/** One page of the filtered list (the API's cursor pages, shown one at a time). */
export async function listContactsPage(params: ContactPageParams): Promise<ContactPage> {
  const pageSize = Math.min(100, Math.max(1, params.pageSize))
  const query = contactQuery(params)
  const key = JSON.stringify({ ...query, pageSize })
  const cursors = pageCursors.get(key) ?? [null]
  const target = Math.max(1, Math.floor(params.page) || 1)
  let index = Math.min(target, cursors.length) - 1
  const fetchPage = (cursor: string | null) =>
    get<CursorPage<Contact>>('/connect/contacts', {
      ...query,
      limit: pageSize,
      ...(cursor ? { cursor } : {}),
    })
  let page = await fetchPage(cursors[index] ?? null)
  while (index + 1 < target && page.nextCursor) {
    cursors[index + 1] = page.nextCursor
    index += 1
    page = await fetchPage(page.nextCursor)
  }
  if (page.nextCursor) cursors[index + 1] = page.nextCursor
  pageCursors.set(key, cursors)
  return { data: page.data, total: page.total ?? page.data.length, page: index + 1, pageSize }
}

export async function getContact(id: string): Promise<Contact> {
  return get<Contact>(`/connect/contacts/${encodeURIComponent(id)}`)
}

function trimmed(input: ContactInput): ContactInput {
  const body: ContactInput = { ...input }
  for (const key of [
    'fullName',
    'email',
    'phone',
    'company',
    'jobTitle',
    'website',
    'location',
  ] as const) {
    const value = body[key]
    if (typeof value === 'string') body[key] = value.trim()
  }
  delete body.ownerId // read-only here (team contacts are reassigned through the team API)
  return body
}

export async function createContact(input: ContactInput): Promise<Contact> {
  const contact = await post<Contact>('/connect/contacts', trimmed(input))
  resetContactPages()
  return contact
}

export async function updateContact(id: string, input: ContactInput): Promise<Contact> {
  return patch<Contact>(`/connect/contacts/${encodeURIComponent(id)}`, trimmed(input))
}

export async function deleteContact(id: string): Promise<void> {
  await del(`/connect/contacts/${encodeURIComponent(id)}`)
  resetContactPages()
}

/** Bulk delete in chunks of 500 (the API limit). */
export async function deleteContacts(ids: string[]): Promise<void> {
  for (let start = 0; start < ids.length; start += 500) {
    await post<{ deleted: number }>('/connect/contacts/bulk-delete', {
      ids: ids.slice(start, start + 500),
    })
  }
  resetContactPages()
}

export async function addNote(contactId: string, body: string): Promise<Contact> {
  return post<Contact>(`/connect/contacts/${encodeURIComponent(contactId)}/notes`, {
    body: body.trim(),
  })
}

export async function deleteNote(contactId: string, noteId: string): Promise<Contact> {
  return del<Contact>(
    `/connect/contacts/${encodeURIComponent(contactId)}/notes/${encodeURIComponent(noteId)}`,
  )
}

/** Adds/removes tags on several contacts at once (bulk tagging from the list). */
export async function setTags(contactIds: string[], add: string[], remove: string[] = []) {
  for (let start = 0; start < contactIds.length; start += 500) {
    await post<{ updated: number }>('/connect/contacts/bulk-tags', {
      contactIds: contactIds.slice(start, start + 500),
      add,
      remove,
    })
  }
}

/** vCard 3.0 text for "Save contact" downloads (works offline, no API needed). */
export function toVCard(
  contact: Pick<Contact, 'fullName' | 'email' | 'phone' | 'company' | 'jobTitle' | 'website'>,
): string {
  const escape = (value: string) => value.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n')
  const [first = '', ...rest] = contact.fullName.split(' ')
  return [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escape(rest.join(' '))};${escape(first)};;;`,
    `FN:${escape(contact.fullName)}`,
    contact.company && `ORG:${escape(contact.company)}`,
    contact.jobTitle && `TITLE:${escape(contact.jobTitle)}`,
    contact.email && `EMAIL;TYPE=INTERNET:${contact.email}`,
    contact.phone && `TEL;TYPE=CELL:${contact.phone}`,
    contact.website && `URL:${contact.website}`,
    'END:VCARD',
  ]
    .filter(Boolean)
    .join('\r\n')
}

// --- Tags --------------------------------------------------------------------------------

export async function listTags(): Promise<Tag[]> {
  const result = await get<{ data: Tag[] }>('/connect/tags')
  return result.data
}

/** Tags with how many contacts carry each (Tags page; one grouped query on the server). */
export async function listTagsWithCounts(): Promise<TagWithCount[]> {
  const result = await get<{ data: TagWithCount[] }>('/connect/tags', { withCounts: 'true' })
  return result.data
}

export async function createTag(input: { name: string; colour: TagColour }): Promise<Tag> {
  return post<Tag>('/connect/tags', { name: input.name.trim(), colour: input.colour })
}

export async function updateTag(
  id: string,
  input: { name: string; colour: TagColour },
): Promise<Tag> {
  return patch<Tag>(`/connect/tags/${encodeURIComponent(id)}`, {
    name: input.name.trim(),
    colour: input.colour,
  })
}

export async function deleteTag(id: string): Promise<void> {
  await del(`/connect/tags/${encodeURIComponent(id)}`)
}

// --- CSV export / import ------------------------------------------------------------------

export const CSV_COLUMNS = [
  'Name',
  'Email',
  'Phone',
  'Company',
  'Job title',
  'Website',
  'Location',
  'Tags',
  'Source',
  'Favourite',
  'Created',
] as const

export const CSV_MAX_ROWS = 1000

/** Spreadsheet formula guard: =, @ and +/- followed by non-digits get an apostrophe. */
function guardCell(value: string): string {
  if (/^[=@\t\r]/.test(value) || (/^[+-]/.test(value) && !/^[+-][\d\s().-]*$/.test(value))) {
    return `'${value}`
  }
  return value
}

function quoteCell(value: string): string {
  const safe = guardCell(value)
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** RFC 4180 text from rows of cells (CRLF line ends). Used for the import template. */
export function toCsv(rows: string[][]): string {
  return rows.map((row) => row.map(quoteCell).join(',')).join('\r\n')
}

/** Parses RFC 4180 CSV (quotes, escaped quotes, CRLF/LF, BOM). Blank lines are skipped. */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]!
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          cell += '"'
          index += 1
        } else {
          quoted = false
        }
      } else {
        cell += char
      }
    } else if (char === '"' && cell === '') {
      quoted = true
    } else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[index + 1] === '\n') index += 1
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += char
    }
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((cells) => cells.some((value) => value.trim() !== ''))
}

/**
 * CSV of every contact matching the filters (Contacts > Export), built by the API: UTF-8 with
 * BOM, formula-injection guard, up to 5,000 rows (409 `export_too_large` past that).
 */
export async function exportContactsCsv(filters: ContactFilters = {}): Promise<{
  filename: string
  csv: string
  count: number
}> {
  const blob = await download('/connect/contacts/export.csv', contactQuery(filters))
  const text = await blob.text()
  const csv = text.startsWith('\uFEFF') ? text : `\uFEFF${text}`
  const date = new Date().toISOString().slice(0, 10)
  return {
    filename: `kedak-contacts-${date}.csv`,
    csv,
    count: Math.max(0, parseCsv(csv).length - 1),
  }
}

export interface ContactImportRow {
  /** Line number in the file (header = 1). */
  line: number
  input: ContactInput & { tagNames: string[] }
  errors: Record<string, string>
  /** Same email as an existing contact or an earlier row: skipped. */
  duplicate: boolean
}

export interface ContactImportPreview {
  rows: ContactImportRow[]
  /** Required columns not found in the header. */
  missingColumns: string[]
  /** Header cells that were ignored. */
  unknownColumns: string[]
  /** Rows past CSV_MAX_ROWS that were cut (the API rejects such files instead, so always 0). */
  truncated: number
  /** The file couldn't be used at all. */
  problem: string
}

interface ApiImportRow {
  fullName: string
  email?: string
  phone?: string
  company?: string
  jobTitle?: string
  website?: string
  location?: string
  tags?: string[]
  favourite?: boolean
}

interface ApiImportPreview {
  rows: {
    line: number
    input: ApiImportRow
    errors: { pointer: string; code?: string; message: string }[]
    duplicate: boolean
  }[]
  missingColumns: string[]
  unknownColumns: string[]
  previewToken: string
}

// --- Card scanner (AI reader on the API; the on-device reader is the fallback) -----------------

export interface ScanQuota {
  /** AI scans a month on this plan (null = unlimited). */
  limit: number | null
  used: number
  remaining: number | null
  resetsAt: string
}

export type ScanDraft = Pick<
  ContactInput,
  'fullName' | 'email' | 'phone' | 'company' | 'jobTitle' | 'website' | 'location'
>

export interface CardScanResult {
  draft: ScanDraft
  provider: string
  quota: ScanQuota
}

/** Sends one card photo (a small JPEG) to the AI reader. The API never stores it. */
export async function scanCard(image: Blob): Promise<CardScanResult> {
  const form = new FormData()
  form.append('image', image, 'card.jpg')
  return post<CardScanResult>('/connect/contacts/scan', form)
}

export async function getScanQuota(): Promise<ScanQuota> {
  return get<ScanQuota>('/connect/contacts/scan/quota')
}

/** Uploads the chosen file; the API parses, validates and flags duplicates (writes nothing). */
export async function previewContactsImport(file: File): Promise<ContactImportPreview> {
  if (file.size > 2_000_000) {
    throw new ServiceError('CSV files can be up to 2 MB.', 'file_too_large')
  }
  if (!/\.csv$/i.test(file.name) && !/csv|text\/plain/.test(file.type)) {
    throw new ServiceError('Choose a .csv file.', 'not_csv')
  }
  const form = new FormData()
  form.append('file', file)
  const result = await post<ApiImportPreview>('/connect/contacts/import/preview', form)
  const rows = result.rows.map((row): ContactImportRow => {
    const errors: Record<string, string> = {}
    for (const error of row.errors) {
      const field = pointerField(error.pointer)
      errors[field] = errors[field] ? `${errors[field]} ${error.message}` : error.message
    }
    const { tags = [], ...input } = row.input
    return {
      line: row.line,
      input: { ...input, source: 'import', tagNames: tags },
      errors,
      duplicate: row.duplicate,
    }
  })
  return {
    rows,
    missingColumns: result.missingColumns,
    unknownColumns: result.unknownColumns,
    truncated: 0,
    problem: result.missingColumns.length
      ? 'Add a “Name” column (the first row must be the column names).'
      : rows.length
        ? ''
        : 'The file has column names but no contacts.',
  }
}

/** Creates the valid, non-duplicate rows (source: import). Unknown tag names become tags. */
export async function importContacts(
  rows: ContactImportRow[],
): Promise<{ created: number; skipped: number; tagsCreated: number }> {
  const body: ApiImportRow[] = rows.map(({ input }) => ({
    fullName: input.fullName ?? '',
    email: input.email ?? '',
    phone: input.phone ?? '',
    company: input.company ?? '',
    jobTitle: input.jobTitle ?? '',
    website: input.website ?? '',
    location: input.location ?? '',
    tags: input.tagNames,
    ...(input.favourite ? { favourite: true } : {}),
  }))
  const result = await post<{ created: number; skipped: number; tagsCreated: number }>(
    '/connect/contacts/import',
    { rows: body },
  )
  resetContactPages()
  return result
}
