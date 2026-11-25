/**
 * Integrations shown on the landing page and the /integrations page (one source for both).
 * Honest status: "available" works in this preview, "preview" can be set up but needs the API to
 * deliver, "soon" needs the API (OAuth, wallet passes, outbound requests). Keep in step with
 * services/integrations.ts and the sharing module.
 *
 * Logos: simple-icons (CC0) where the brand exists there; otherwise a lettermark or a PrimeIcon.
 * Brand colours are data (the one exception to "tokens only").
 */
import { siApple, siGoogle, siHubspot } from 'simple-icons'

export type IntegrationStatus = 'available' | 'preview' | 'soon'

export type IntegrationCategory = 'crm' | 'automation' | 'contacts' | 'wallets' | 'data'

export type MarketingLogo =
  | { kind: 'svg'; path: string; color: string; adaptive?: boolean }
  | { kind: 'letter'; letter: string; color: string }
  | { kind: 'icon'; icon: string }

export interface MarketingIntegration {
  id: string
  name: string
  category: IntegrationCategory
  /** One line (landing cards). */
  text: string
  /** Two short sentences (integrations page). */
  detail: string
  status: IntegrationStatus
  logo: MarketingLogo
  /** Shown in the shorter landing section. */
  featured?: boolean
}

export const CATEGORY_LABELS: Record<IntegrationCategory, string> = {
  crm: 'CRM',
  automation: 'Automation',
  contacts: 'Contacts & email',
  wallets: 'Wallets & sharing',
  data: 'Data',
}

export const CATEGORY_ORDER: IntegrationCategory[] = [
  'crm',
  'automation',
  'contacts',
  'wallets',
  'data',
]

export const STATUS_LABELS: Record<IntegrationStatus, string> = {
  available: 'Available',
  preview: 'Preview',
  soon: 'Coming soon',
}

const svg = (icon: { path: string; hex: string }, adaptive = false): MarketingLogo => ({
  kind: 'svg',
  path: icon.path,
  color: `#${icon.hex}`,
  adaptive,
})

const HUBSPOT_LOGO = svg(siHubspot)
/** simple-icons' Zapier mark is the boxed wordmark, unreadable at tile size: use a lettermark. */
const ZAPIER_LOGO: MarketingLogo = { kind: 'letter', letter: 'Z', color: '#FF4F00' }
const GOOGLE_LOGO = svg(siGoogle)
/** Apple's mark is black: it follows the text colour so it stays visible in dark mode. */
const APPLE_LOGO = svg(siApple, true)
const SALESFORCE_LOGO: MarketingLogo = { kind: 'letter', letter: 'S', color: '#00A1E0' }
const OUTLOOK_LOGO: MarketingLogo = { kind: 'letter', letter: 'O', color: '#0078D4' }

export const INTEGRATIONS: MarketingIntegration[] = [
  {
    id: 'hubspot',
    name: 'HubSpot',
    category: 'crm',
    text: 'New contacts and leads arrive in HubSpot as contacts.',
    detail:
      'Every exchange becomes a HubSpot contact with the event, tags and notes attached. Choose which fields to send.',
    status: 'soon',
    logo: HUBSPOT_LOGO,
    featured: true,
  },
  {
    id: 'salesforce',
    name: 'Salesforce',
    category: 'crm',
    text: 'Create Salesforce leads from every exchange.',
    detail:
      'Leads from your card and profile go straight into Salesforce, with the owner set to the person who met them.',
    status: 'soon',
    logo: SALESFORCE_LOGO,
    featured: true,
  },
  {
    id: 'zapier',
    name: 'Zapier',
    category: 'automation',
    text: 'Trigger a Zap when someone shares their details.',
    detail:
      'Start a Zap on a new lead or contact and pass it on to thousands of apps, from Slack alerts to spreadsheets.',
    status: 'soon',
    logo: ZAPIER_LOGO,
    featured: true,
  },
  {
    id: 'webhooks',
    name: 'Webhooks',
    category: 'automation',
    text: 'Signed events for leads and contacts, to any URL.',
    detail:
      'Set up your endpoint and events today; delivery of signed lead and contact events starts with the API.',
    status: 'preview',
    logo: { kind: 'icon', icon: 'pi pi-code' },
    featured: true,
  },
  {
    id: 'google-contacts',
    name: 'Google Contacts',
    category: 'contacts',
    text: 'Keep your Google address book in step with Kedak.',
    detail:
      'People you meet appear in Google Contacts on every device you sign in to, with their company and notes.',
    status: 'soon',
    logo: GOOGLE_LOGO,
  },
  {
    id: 'microsoft-outlook',
    name: 'Microsoft Outlook',
    category: 'contacts',
    text: 'Save new connections to your Outlook contacts.',
    detail:
      'New connections are added to your Outlook or Microsoft 365 contacts, ready for your next email.',
    status: 'soon',
    logo: OUTLOOK_LOGO,
  },
  {
    id: 'email-signature',
    name: 'Email signature',
    category: 'contacts',
    text: 'A branded signature for Gmail, Outlook and Apple Mail.',
    detail:
      'Generate a signature with your photo, title and a link to your profile, then paste it into your mail app.',
    status: 'available',
    logo: { kind: 'icon', icon: 'pi pi-envelope' },
    featured: true,
  },
  {
    id: 'apple-wallet',
    name: 'Apple Wallet',
    category: 'wallets',
    text: 'Your profile as a pass, ready on your lock screen.',
    detail:
      'Add your profile to Apple Wallet and show its QR code from the lock screen, even without your card.',
    status: 'soon',
    logo: APPLE_LOGO,
  },
  {
    id: 'google-wallet',
    name: 'Google Wallet',
    category: 'wallets',
    text: 'The same pass for Android phones.',
    detail: 'The same profile pass for Android, kept up to date when you edit your profile.',
    status: 'soon',
    logo: GOOGLE_LOGO,
  },
  {
    id: 'csv-export',
    name: 'CSV export',
    category: 'data',
    text: 'Download your contacts for Excel, Sheets or any CRM.',
    detail:
      'Export your contacts, tags and notes as a CSV file whenever you like, or import a list you already have.',
    status: 'available',
    logo: { kind: 'icon', icon: 'pi pi-file-export' },
    featured: true,
  },
]

export const FEATURED_INTEGRATIONS = INTEGRATIONS.filter((item) => item.featured)

/** The monochrome "fits your tools" strip under the hero. */
export const LOGO_STRIP: { name: string; logo: MarketingLogo }[] = [
  { name: 'HubSpot', logo: HUBSPOT_LOGO },
  { name: 'Salesforce', logo: SALESFORCE_LOGO },
  { name: 'Zapier', logo: ZAPIER_LOGO },
  { name: 'Google Contacts', logo: GOOGLE_LOGO },
  { name: 'Outlook', logo: OUTLOOK_LOGO },
  { name: 'Apple Wallet', logo: APPLE_LOGO },
  { name: 'Google Wallet', logo: GOOGLE_LOGO },
]
