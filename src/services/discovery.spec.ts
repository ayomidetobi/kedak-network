import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Profile } from '../types/network'
import {
  countryOf,
  directoryFacets,
  isPersonSaved,
  listSavedPersonKeys,
  personKey,
  popularIndustries,
  previewPersonFor,
  savePersonToContacts,
  searchPeople,
  suggestedPeople,
  type DirectoryPerson,
} from './discovery'
import { get, post } from './http'

vi.mock('./http', () => ({ get: vi.fn(), post: vi.fn() }))

const mockedGet = vi.mocked(get)
const mockedPost = vi.mocked(post)

function person(slug: string, extra: Partial<DirectoryPerson> = {}): DirectoryPerson {
  return {
    slug,
    fullName: slug,
    jobTitle: '',
    company: '',
    industry: '',
    location: '',
    bio: '',
    photoUrl: null,
    accent: '#c4622d',
    website: '',
    isYou: false,
    ...extra,
  }
}

beforeEach(() => {
  mockedGet.mockReset()
  mockedPost.mockReset()
})

describe('searchPeople', () => {
  it('sends trimmed filters and follows the cursor', async () => {
    mockedGet
      .mockResolvedValueOnce({ data: [person('a')], nextCursor: 'c1', total: 2 })
      .mockResolvedValueOnce({ data: [person('b')], nextCursor: null, total: 2 })
    const people = await searchPeople({ q: ' marta ', industry: 'Fintech', company: '' })
    expect(people.map((p) => p.slug)).toEqual(['a', 'b'])
    expect(mockedGet).toHaveBeenNthCalledWith(1, '/connect/directory/search', {
      q: 'marta',
      industry: 'Fintech',
      limit: 50,
    })
    expect(mockedGet).toHaveBeenNthCalledWith(2, '/connect/directory/search', {
      q: 'marta',
      industry: 'Fintech',
      limit: 50,
      cursor: 'c1',
    })
  })

  it('stops after a bounded number of pages', async () => {
    mockedGet.mockResolvedValue({ data: [person('x')], nextCursor: 'more', total: 1000 })
    const people = await searchPeople()
    expect(mockedGet).toHaveBeenCalledTimes(4)
    expect(people).toHaveLength(4)
  })
})

describe('facets and suggestions', () => {
  it('reads facets and popular industries', async () => {
    mockedGet.mockResolvedValueOnce({ industries: ['Fintech'], locations: [], companies: [] })
    expect((await directoryFacets()).industries).toEqual(['Fintech'])
    expect(mockedGet).toHaveBeenLastCalledWith('/connect/directory/facets')

    mockedGet.mockResolvedValueOnce({ industries: [{ industry: 'Fintech', count: 3 }] })
    expect(await popularIndustries(3)).toEqual([{ industry: 'Fintech', count: 3 }])
    expect(mockedGet).toHaveBeenLastCalledWith('/connect/directory/facets', {
      counts: 'industries',
      limit: 3,
    })
  })

  it('reads suggestions', async () => {
    mockedGet.mockResolvedValueOnce({ data: [person('s')] })
    expect((await suggestedPeople(2)).map((p) => p.slug)).toEqual(['s'])
    expect(mockedGet).toHaveBeenLastCalledWith('/connect/directory/suggestions', { limit: 2 })
  })
})

describe('saved state', () => {
  it('keys people by slug and asks only for the given slugs', async () => {
    expect(personKey(person('ana'))).toBe('ana')
    expect(await listSavedPersonKeys()).toEqual([])
    expect(mockedGet).not.toHaveBeenCalled()

    mockedGet.mockResolvedValueOnce({ data: ['ana'] })
    expect(await listSavedPersonKeys(['ana', 'bo', 'ana'])).toEqual(['ana'])
    expect(mockedGet).toHaveBeenLastCalledWith('/connect/directory/saved', { slugs: 'ana,bo' })

    mockedGet.mockResolvedValueOnce({ data: [] })
    expect(await isPersonSaved(person('bo'))).toBe(false)
  })

  it('saves through the chosen profile', async () => {
    mockedPost.mockResolvedValue({ id: 'cnt_1' })
    await savePersonToContacts(person('ana'), 'prf_1')
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/directory/ana/save', {
      profileId: 'prf_1',
    })
    await savePersonToContacts(person('bo'))
    expect(mockedPost).toHaveBeenLastCalledWith('/connect/directory/bo/save', {})
  })
})

describe('helpers', () => {
  it('previews a profile as a result and reads the country', () => {
    const profile = {
      slug: 'me',
      fullName: 'Me',
      jobTitle: 'CTO',
      company: 'Kedak',
      industry: 'Tech',
      location: 'Lisbon, Portugal',
      bio: '',
      photoUrl: null,
      website: '',
      branding: { accent: '#123456' },
    } as unknown as Profile
    expect(previewPersonFor(profile)).toMatchObject({ slug: 'me', accent: '#123456', isYou: true })
    expect(countryOf('Lisbon, Portugal')).toBe('Portugal')
  })
})
