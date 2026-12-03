/**
 * THE place that decides who gets what. To change access:
 *
 * - Move a feature between plans: edit its `plans` list below.
 * - Turn a feature off for everyone (rollout, incident): set `flag: false`, or override at
 *   runtime with VITE_FEATURE_FLAGS / the preview tools (see flags.ts).
 * - Give or remove one feature for one account: an entitlement override (grant / revoke), set
 *   by Kedak support through the API, or in the preview tools on the Plans page.
 * - Change a limit (profiles, contacts...): edit PLAN_LIMITS in plans.ts.
 *
 * Access = flag on AND (override grant OR (plan includes it AND no override revoke)).
 * The server enforces the same rules (docs/networking-api-requirements.md#plans-and-entitlements);
 * the UI only mirrors them.
 */
export type PlanKey = 'free' | 'pro' | 'team'

export type FeatureCategory = 'Profile' | 'Connections' | 'Analytics' | 'Sharing' | 'Team'

export interface FeatureDefinition {
  label: string
  /** One line, for tables (pricing comparison, Plans list). */
  description: string
  /** Optional longer "what is this and why it helps", for lock messages (falls back to description). */
  explainer?: string
  category: FeatureCategory
  /** Plans that include it. */
  plans: PlanKey[]
  /** Global release flag (false hides it for everyone). */
  flag: boolean
}

const ALL: PlanKey[] = ['free', 'pro', 'team']
const PAID: PlanKey[] = ['pro', 'team']
const TEAM: PlanKey[] = ['team']

export const FEATURES = {
  // --- Profile -------------------------------------------------------------------------------
  'profile.multiple': {
    label: 'Multiple profiles',
    description: 'Separate profiles for work, speaking, side projects.',
    category: 'Profile',
    plans: PAID,
    flag: true,
  },
  'profile.custom-branding': {
    label: 'Custom branding',
    description: 'Your own accent colour, cover image and logo.',
    category: 'Profile',
    plans: PAID,
    flag: true,
  },
  'profile.media': {
    label: 'Photo gallery and videos',
    description: 'Show your work with images and embedded videos.',
    category: 'Profile',
    plans: PAID,
    flag: true,
  },
  'profile.files': {
    label: 'File downloads',
    description: 'Share brochures, CVs and price lists from your profile.',
    category: 'Profile',
    plans: PAID,
    flag: true,
  },
  'profile.remove-kedak-badge': {
    label: 'Remove Kedak badge',
    description: 'Hide “Made with Kedak Connect” on your public profile.',
    category: 'Profile',
    plans: PAID,
    flag: true,
  },
  'profile.company': {
    label: 'Company profile',
    description: 'Company details on your profile.',
    category: 'Profile',
    plans: ALL,
    flag: true,
  },
  // --- Connections -----------------------------------------------------------------------------
  'connections.lead-capture': {
    label: 'Contact exchange',
    description: 'Visitors leave their details from your profile.',
    category: 'Connections',
    plans: ALL,
    flag: true,
  },
  'connections.tags-notes': {
    label: 'Tags and private notes',
    description: 'Organise contacts and remember the context.',
    category: 'Connections',
    plans: ALL,
    flag: true,
  },
  'connections.import-export': {
    label: 'CSV import and export',
    description: 'Move contacts in and out in bulk.',
    category: 'Connections',
    plans: PAID,
    flag: true,
  },
  'connections.integrations': {
    label: 'CRM integrations',
    description: 'Zapier, HubSpot, Salesforce, Google, Outlook and webhooks.',
    explainer:
      'A CRM (customer relationship management system) is where a team keeps its contacts, leads and deals, such as HubSpot or Salesforce. Connect yours and everyone you meet goes straight into it with their notes and tags, so your sales team can follow up and no lead gets lost. Zapier, Google, Outlook and webhooks are included too.',
    category: 'Connections',
    plans: TEAM,
    flag: true,
  },
  'connections.discovery': {
    label: 'People discovery',
    description: 'Find and be found by other Kedak users.',
    category: 'Connections',
    plans: ALL,
    flag: true,
  },
  // --- Analytics -------------------------------------------------------------------------------
  'analytics.basic': {
    label: 'Analytics (last 7 days)',
    description: 'Profile views, clicks, exchanges and leads for the past week.',
    category: 'Analytics',
    plans: ALL,
    flag: true,
  },
  'analytics.advanced': {
    label: 'Advanced analytics',
    description: '30, 90 days and 12 months, link engagement and traffic sources.',
    category: 'Analytics',
    plans: PAID,
    flag: true,
  },
  // --- Sharing ---------------------------------------------------------------------------------
  'sharing.qr-styling': {
    label: 'QR code styling',
    description: 'Custom colours, Kedak mark and print-ready table card.',
    category: 'Sharing',
    plans: PAID,
    flag: true,
  },
  'sharing.wallet': {
    label: 'Apple and Google Wallet',
    description: 'Your profile as a wallet pass.',
    category: 'Sharing',
    plans: PAID,
    flag: true,
  },
  'sharing.email-signature': {
    label: 'Email signature',
    description: 'A branded signature that links to your profile.',
    category: 'Sharing',
    plans: ALL,
    flag: true,
  },
  'sharing.backgrounds': {
    label: 'Virtual backgrounds',
    description: 'Branded backgrounds for video calls.',
    category: 'Sharing',
    plans: PAID,
    flag: true,
  },
  'sharing.print-card': {
    label: 'Business card designer',
    description: 'Design a printed business card from your profile and download a print-ready PDF.',
    category: 'Sharing',
    plans: PAID,
    flag: true,
  },
  'sharing.nfc-cards': {
    label: 'Smart card management',
    description: 'Register cards and choose what each one opens.',
    category: 'Sharing',
    plans: ALL,
    flag: true,
  },
  // --- Team ------------------------------------------------------------------------------------
  'team.management': {
    label: 'Team management',
    description: 'Members, invitations and the team dashboard.',
    category: 'Team',
    plans: TEAM,
    flag: true,
  },
  'team.roles': {
    label: 'Roles and permissions',
    description: 'Decide who can manage members, cards and contacts.',
    category: 'Team',
    plans: TEAM,
    flag: true,
  },
  'team.contacts': {
    label: 'Shared team contacts',
    description: 'Every lead the team collects, with ownership.',
    category: 'Team',
    plans: TEAM,
    flag: true,
  },
  'team.analytics': {
    label: 'Team analytics',
    description: 'Compare members and see team-wide results.',
    category: 'Team',
    plans: TEAM,
    flag: true,
  },
  'team.cards': {
    label: 'Team card management',
    description: 'Assign smart cards to members.',
    category: 'Team',
    plans: TEAM,
    flag: true,
  },
} satisfies Record<string, FeatureDefinition>

export type FeatureKey = keyof typeof FEATURES

export const FEATURE_KEYS = Object.keys(FEATURES) as FeatureKey[]

export const FEATURE_CATEGORIES: FeatureCategory[] = [
  'Profile',
  'Connections',
  'Analytics',
  'Sharing',
  'Team',
]

/** The longer explanation for lock messages (Plans notice, FeatureGate): explainer, else description. */
export function featureExplainer(key: FeatureKey): string {
  const feature: FeatureDefinition = FEATURES[key]
  return feature.explainer ?? feature.description
}
