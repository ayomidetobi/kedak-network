/**
 * Legal pages (terms, privacy, refunds, withdrawal, legal notice) and company details.
 *
 * Public (long cache: 1 h in the browser, refreshed on the server when an admin saves):
 *   GET /policies/{slug}   published page, company details filled in
 *   GET /company           public company details
 * Ops (ops read, admins edit; every change audited):
 *   GET /connect/ops/legal                 pages + canEdit
 *   GET|PUT /connect/ops/legal/company     company details (shared with the Kedak shop)
 *   GET|PUT /connect/ops/legal/{slug}      editable page with {company_name}-style tokens
 */
import { get, put } from './http'

export type LegalSlug =
  | 'connect-terms'
  | 'connect-privacy'
  | 'connect-refunds'
  | 'connect-withdrawal'
  | 'connect-legal-notice'

/** Public URL segment (/legal/terms) for each page, in footer and ops order. */
export const LEGAL_PAGES: Array<{ page: string; slug: LegalSlug; label: string; icon: string }> = [
  { page: 'terms', slug: 'connect-terms', label: 'Terms of service', icon: 'pi pi-file' },
  { page: 'privacy', slug: 'connect-privacy', label: 'Privacy policy', icon: 'pi pi-shield' },
  { page: 'refunds', slug: 'connect-refunds', label: 'Refund & returns', icon: 'pi pi-replay' },
  {
    page: 'withdrawal',
    slug: 'connect-withdrawal',
    label: 'Right of withdrawal',
    icon: 'pi pi-calendar-times',
  },
  { page: 'notice', slug: 'connect-legal-notice', label: 'Legal notice', icon: 'pi pi-building' },
]

export interface LegalSection {
  id: string
  heading: string
  paragraphs?: string[]
  bullets?: string[]
}

export interface LegalPage {
  slug: LegalSlug
  title: string
  summary: string
  lastUpdated: string
  sections: LegalSection[]
}

export interface Company {
  companyName: string
  companyNumber: string
  registeredAddress: string
  registeredIn: string
  operationalAddress: string
  /** GDPR Article 27 representative in the EU (name); blank reads "our representative in Lisbon". */
  euRepresentative: string
  contactEmail: string
  privacyEmail: string
  phone: string
}

export interface OpsCompany extends Company {
  updatedAt: string | null
  updatedBy: string | null
  canEdit: boolean
}

export interface OpsLegalPage extends LegalPage {
  updatedBy: string | null
  customised: boolean
  canEdit: boolean
  tokens: Array<{ token: string; placeholder: string }>
}

export interface LegalPageInput {
  title: string
  summary: string
  sections: Array<{ id?: string; heading: string; paragraphs: string[]; bullets: string[] }>
}

export function getLegalPage(slug: LegalSlug): Promise<LegalPage> {
  return get<LegalPage>(`/policies/${slug}`)
}

export function getOpsLegalCompany(): Promise<OpsCompany> {
  return get<OpsCompany>('/connect/ops/legal/company')
}

export function updateOpsLegalCompany(input: Company): Promise<OpsCompany> {
  return put<OpsCompany>('/connect/ops/legal/company', input)
}

export function getOpsLegalPage(slug: LegalSlug): Promise<OpsLegalPage> {
  return get<OpsLegalPage>(`/connect/ops/legal/${slug}`)
}

export function updateOpsLegalPage(slug: LegalSlug, input: LegalPageInput): Promise<OpsLegalPage> {
  return put<OpsLegalPage>(`/connect/ops/legal/${slug}`, input)
}

/** Splits text into plain parts and {tokens} (highlighted in the ops preview). */
export function withTokens(text: string) {
  return text
    .split(/(\{[a-z_]+\})/g)
    .filter(Boolean)
    .map((part) => ({ text: part, token: /^\{[a-z_]+\}$/.test(part) }))
}
