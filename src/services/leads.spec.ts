import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Profile } from '../types/network'
import { ServiceError } from './errors'
import { get, patch, post } from './http'
import {
  convertLead,
  getLeadCounts,
  leadQuery,
  listLeads,
  submitLead,
  updateLeadStatus,
} from './leads'

vi.mock('./http', () => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), del: vi.fn() }))

const mockGet = vi.mocked(get)
const mockPost = vi.mocked(post)
const mockPatch = vi.mocked(patch)

function profile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'prf_1',
    slug: 'marta',
    leadCapture: {
      enabled: true,
      headline: 'Hi',
      fields: { phone: true, company: false, jobTitle: false, message: true },
      autoPrompt: false,
    },
    ...overrides,
  } as Profile
}

beforeEach(() => {
  mockGet.mockReset()
  mockPost.mockReset()
  mockPatch.mockReset()
})

describe('leads', () => {
  it('builds the query', () => {
    expect(leadQuery({ q: ' rita ', status: 'new', profileId: 'prf_1' })).toEqual({
      q: 'rita',
      status: 'new',
      profileId: 'prf_1',
    })
    expect(leadQuery({})).toEqual({})
  })

  it('walks cursor pages', async () => {
    mockGet
      .mockResolvedValueOnce({ data: [{ id: 'lead_1' }], nextCursor: 'n' })
      .mockResolvedValueOnce({ data: [{ id: 'lead_2' }], nextCursor: null })
    const leads = await listLeads({ status: 'new' })
    expect(leads.map((lead) => lead.id)).toEqual(['lead_1', 'lead_2'])
    expect(mockGet).toHaveBeenLastCalledWith('/connect/leads', {
      status: 'new',
      limit: 100,
      cursor: 'n',
    })
  })

  it('asks for counts without the status filter', async () => {
    mockGet.mockResolvedValueOnce({ all: 1 })
    await getLeadCounts({ q: 'rita', status: 'new' } as never)
    expect(mockGet).toHaveBeenCalledWith('/connect/leads/counts', { q: 'rita' })
  })

  it('updates status and converts', async () => {
    mockPatch.mockResolvedValueOnce({ id: 'lead_1', status: 'qualified' })
    await updateLeadStatus('lead_1', 'qualified')
    expect(mockPatch).toHaveBeenCalledWith('/connect/leads/lead_1', { status: 'qualified' })
    mockPost.mockResolvedValueOnce({ id: 'lead_1', status: 'converted', contactId: 'cnt_1' })
    const lead = await convertLead('lead_1')
    expect(lead.contactId).toBe('cnt_1')
    expect(mockPost).toHaveBeenCalledWith('/connect/leads/lead_1/convert')
  })
})

describe('submitLead', () => {
  it('posts only the fields the owner enabled', async () => {
    mockPost.mockResolvedValueOnce(undefined)
    await submitLead('usr_1', profile(), {
      fullName: ' Rita ',
      email: 'rita@x.com',
      phone: '+351 912',
      company: 'Sonae',
      message: '',
    })
    expect(mockPost).toHaveBeenCalledWith('/connect/public/profiles/marta/leads', {
      fullName: 'Rita',
      email: 'rita@x.com',
      phone: '+351 912',
    })
  })

  it('never posts for the example profile or when capture is off', async () => {
    await expect(
      submitLead('example', profile({ slug: 'example' }), { fullName: 'Rita', email: 'r@x.com' }),
    ).rejects.toMatchObject({ code: 'example' })
    const off = profile()
    off.leadCapture = { ...off.leadCapture, enabled: false }
    await expect(
      submitLead('usr_1', off, { fullName: 'Rita', email: 'r@x.com' }),
    ).rejects.toBeInstanceOf(ServiceError)
    expect(mockPost).not.toHaveBeenCalled()
  })
})
