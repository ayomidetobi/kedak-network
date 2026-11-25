import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Contact } from '../types/network'
import {
  contactQuery,
  createContact,
  deleteContacts,
  exportContactsCsv,
  filterContacts,
  importContacts,
  listContacts,
  listContactsPage,
  listTagsWithCounts,
  parseCsv,
  previewContactsImport,
  setTags,
  sortContacts,
  toCsv,
  updateContact,
} from './contacts'
import { ServiceError } from './errors'
import { del, download, get, patch, post } from './http'

vi.mock('./http', () => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
  download: vi.fn(),
  pointerField: (pointer: string) => pointer.split('/').filter(Boolean).pop() ?? '',
}))

const mockGet = vi.mocked(get)
const mockPost = vi.mocked(post)
const mockPatch = vi.mocked(patch)
const mockDownload = vi.mocked(download)

function contact(overrides: Partial<Contact>): Contact {
  return {
    id: 'cnt_1',
    fullName: 'Person',
    email: '',
    phone: '',
    company: '',
    jobTitle: '',
    website: '',
    location: '',
    photoUrl: null,
    source: 'manual',
    profileId: null,
    tagIds: [],
    notes: [],
    favourite: false,
    ownerId: null,
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '2026-01-01T10:00:00.000Z',
    ...overrides,
  }
}

beforeEach(() => {
  vi.mocked(get).mockReset()
  vi.mocked(post).mockReset()
  vi.mocked(patch).mockReset()
  vi.mocked(del).mockReset()
  vi.mocked(download).mockReset()
})

describe('contact query parameters', () => {
  it('leaves out empty values and joins tag ids', () => {
    expect(contactQuery({})).toEqual({})
    expect(
      contactQuery({
        q: '  ana ',
        tagIds: ['tag_a', 'tag_b'],
        source: 'scan',
        favourites: true,
        sort: 'name',
      }),
    ).toEqual({ q: 'ana', tagIds: 'tag_a,tag_b', source: 'scan', favourites: 'true', sort: 'name' })
    expect(contactQuery({ sort: 'recent', favourites: false })).toEqual({})
  })
})

describe('listing', () => {
  it('walks every cursor page for listContacts', async () => {
    mockGet
      .mockResolvedValueOnce({ data: [contact({ id: 'cnt_1' })], nextCursor: 'c2' })
      .mockResolvedValueOnce({ data: [contact({ id: 'cnt_2' })], nextCursor: null })
    const list = await listContacts({ q: 'a' })
    expect(list.map((c) => c.id)).toEqual(['cnt_1', 'cnt_2'])
    expect(mockGet).toHaveBeenNthCalledWith(1, '/connect/contacts', { q: 'a', limit: 100 })
    expect(mockGet).toHaveBeenNthCalledWith(2, '/connect/contacts', {
      q: 'a',
      limit: 100,
      cursor: 'c2',
    })
  })

  it('maps page numbers onto cursors and remembers them', async () => {
    mockGet
      .mockResolvedValueOnce({ data: [contact({ id: 'p1' })], nextCursor: 'k2', total: 3 })
      .mockResolvedValueOnce({ data: [contact({ id: 'p2' })], nextCursor: 'k3', total: 3 })
    const second = await listContactsPage({ page: 2, pageSize: 1, sort: 'name' })
    expect(second).toEqual({ data: [contact({ id: 'p2' })], total: 3, page: 2, pageSize: 1 })
    expect(mockGet).toHaveBeenLastCalledWith('/connect/contacts', {
      sort: 'name',
      limit: 1,
      cursor: 'k2',
    })
    mockGet.mockResolvedValueOnce({ data: [contact({ id: 'p3' })], nextCursor: null, total: 3 })
    const third = await listContactsPage({ page: 3, pageSize: 1, sort: 'name' })
    expect(third.page).toBe(3)
    expect(mockGet).toHaveBeenCalledTimes(3) // page 3 used the remembered cursor directly
  })

  it('stops at the last page when asked for one past the end', async () => {
    mockGet.mockResolvedValueOnce({ data: [contact({})], nextCursor: null, total: 1 })
    const page = await listContactsPage({ page: 4, pageSize: 10, q: 'zzz-unique' })
    expect(page.page).toBe(1)
    expect(page.total).toBe(1)
  })

  it('reads tag counts from one call', async () => {
    mockGet.mockResolvedValueOnce({
      data: [{ id: 'tag_a', name: 'Client', colour: 'copper', contactCount: 4 }],
    })
    const tags = await listTagsWithCounts()
    expect(tags[0]!.contactCount).toBe(4)
    expect(mockGet).toHaveBeenCalledWith('/connect/tags', { withCounts: 'true' })
  })
})

describe('writes', () => {
  it('trims input and never sends ownerId', async () => {
    mockPost.mockResolvedValueOnce(contact({ fullName: 'Ana Lima' }))
    await createContact({ fullName: '  Ana Lima ', email: ' a@b.com ', ownerId: 'mem_1' })
    expect(mockPost).toHaveBeenCalledWith('/connect/contacts', {
      fullName: 'Ana Lima',
      email: 'a@b.com',
    })
    mockPatch.mockResolvedValueOnce(contact({}))
    await updateContact('cnt_9', { company: ' Acme ' })
    expect(mockPatch).toHaveBeenCalledWith('/connect/contacts/cnt_9', { company: 'Acme' })
  })

  it('chunks bulk calls at 500 ids', async () => {
    mockPost.mockResolvedValue({ deleted: 1 })
    const ids = Array.from({ length: 501 }, (_, index) => `cnt_${index}`)
    await deleteContacts(ids)
    expect(mockPost).toHaveBeenCalledTimes(2)
    expect(mockPost).toHaveBeenLastCalledWith('/connect/contacts/bulk-delete', {
      ids: ['cnt_500'],
    })
    mockPost.mockClear()
    mockPost.mockResolvedValue({ updated: 1 })
    await setTags(['cnt_1'], ['tag_a'])
    expect(mockPost).toHaveBeenCalledWith('/connect/contacts/bulk-tags', {
      contactIds: ['cnt_1'],
      add: ['tag_a'],
      remove: [],
    })
  })
})

describe('CSV', () => {
  it('exports through the API and counts rows', async () => {
    const text = '\uFEFFName,Email\r\nAna,a@b.com\r\n"Bo, Jr",\r\n'
    // jsdom's Blob has no text(); browsers do.
    mockDownload.mockResolvedValueOnce({ text: async () => text } as unknown as Blob)
    const result = await exportContactsCsv({ source: 'scan' })
    expect(mockDownload).toHaveBeenCalledWith('/connect/contacts/export.csv', { source: 'scan' })
    expect(result.count).toBe(2)
    expect(result.csv.startsWith('\uFEFF')).toBe(true)
    expect(result.filename).toMatch(/^kedak-contacts-\d{4}-\d{2}-\d{2}\.csv$/)
  })

  it('maps the import preview and sends rows back', async () => {
    mockPost.mockResolvedValueOnce({
      rows: [
        {
          line: 2,
          input: { fullName: 'Ana Lima', email: 'ana@x.com', tags: ['VIP'] },
          errors: [],
          duplicate: false,
        },
        {
          line: 3,
          input: { fullName: 'A', email: 'bad' },
          errors: [
            { pointer: '/fullName', code: 'too_short', message: 'Enter a name.' },
            { pointer: '/email', code: 'invalid', message: 'Enter a valid email address.' },
          ],
          duplicate: false,
        },
      ],
      missingColumns: [],
      unknownColumns: ['Shoe size'],
      previewToken: 'tok',
    })
    const file = new File(['Name\r\nAna'], 'contacts.csv', { type: 'text/csv' })
    const preview = await previewContactsImport(file)
    expect(mockPost.mock.calls[0]![0]).toBe('/connect/contacts/import/preview')
    expect(mockPost.mock.calls[0]![1]).toBeInstanceOf(FormData)
    expect(preview.rows[0]!.input.tagNames).toEqual(['VIP'])
    expect(preview.rows[1]!.errors).toEqual({
      fullName: 'Enter a name.',
      email: 'Enter a valid email address.',
    })
    expect(preview.problem).toBe('')
    expect(preview.unknownColumns).toEqual(['Shoe size'])

    mockPost.mockResolvedValueOnce({ created: 1, skipped: 1, tagsCreated: 1 })
    const result = await importContacts(preview.rows)
    expect(result.created).toBe(1)
    const body = mockPost.mock.calls[1]![1] as { rows: { fullName: string; tags: string[] }[] }
    expect(body.rows[0]).toMatchObject({ fullName: 'Ana Lima', tags: ['VIP'] })
  })

  it('flags a file without a Name column and rejects non-CSV files locally', async () => {
    mockPost.mockResolvedValueOnce({
      rows: [],
      missingColumns: ['Name'],
      unknownColumns: [],
      previewToken: 't',
    })
    const preview = await previewContactsImport(new File(['Email'], 'a.csv', { type: 'text/csv' }))
    expect(preview.problem).toMatch(/Name/)
    await expect(
      previewContactsImport(new File(['x'], 'photo.png', { type: 'image/png' })),
    ).rejects.toBeInstanceOf(ServiceError)
  })

  it('builds and parses RFC 4180 text with the formula guard', () => {
    const csv = toCsv([
      ['Name', 'Note'],
      ['=SUM(A1)', 'say "hi", ok'],
      ['+351 912', '-x'],
    ])
    expect(csv).toBe('Name,Note\r\n\'=SUM(A1),"say ""hi"", ok"\r\n+351 912,\'-x')
    expect(parseCsv(`\uFEFF${csv}\r\n\r\n`)).toEqual([
      ['Name', 'Note'],
      ["'=SUM(A1)", 'say "hi", ok'],
      ['+351 912', "'-x"],
    ])
  })
})

describe('pure helpers', () => {
  const list = [
    contact({ id: 'a', fullName: 'Zed', company: 'B', tagIds: ['t1'], favourite: true }),
    contact({ id: 'b', fullName: 'Amy', company: 'A', tagIds: ['t2'], createdAt: '2026-02-01' }),
  ]
  it('filters with any-of tags like the API', () => {
    expect(filterContacts(list, { tagIds: ['t1', 't2'] }).length).toBe(2)
    expect(filterContacts(list, { favourites: true }).map((c) => c.id)).toEqual(['a'])
  })
  it('sorts', () => {
    expect(sortContacts(list, 'name').map((c) => c.id)).toEqual(['b', 'a'])
    expect(sortContacts(list, 'recent').map((c) => c.id)).toEqual(['b', 'a'])
  })
})
