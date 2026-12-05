/** Help center content types. Article bodies are structured blocks, rendered by our own components. */

/** Workspace route names an article can link to. */
export type AppRouteName =
  | 'dashboard'
  | 'profiles'
  | 'privacy'
  | 'discover'
  | 'share'
  | 'wallet'
  | 'nfc-cards'
  | 'email-signature'
  | 'backgrounds'
  | 'contacts'
  | 'contact-scan'
  | 'leads'
  | 'tags'
  | 'analytics'
  | 'integrations'
  | 'team'
  | 'team-members'
  | 'team-roles'
  | 'team-contacts'
  | 'team-analytics'
  | 'team-cards'
  | 'plans'
  | 'settings'

/** Ops pages the staff guide (src/modules/ops/guide.ts) links to. */
export type OpsRouteName =
  'ops-cards' | 'ops-shop-orders' | 'ops-accounts' | 'ops-teams' | 'ops-audit'

/** Text may contain **bold** and `code` only. Nothing else is interpreted. */
export type HelpBlock =
  | { type: 'h'; text: string }
  | { type: 'p'; text: string }
  | { type: 'steps'; items: string[] }
  | { type: 'list'; items: string[] }
  | { type: 'tip'; text: string }
  | { type: 'note'; text: string }
  | { type: 'warning'; text: string }
  | { type: 'go'; to: AppRouteName | OpsRouteName; label: string }

export interface HelpArticle {
  slug: string
  title: string
  summary: string
  /** ISO date (yyyy-mm-dd). */
  updated: string
  body: HelpBlock[]
  /** Related articles as "category/article" ids. */
  related?: string[]
  /** Shown in "Popular articles" on the help home. */
  popular?: boolean
}

export interface HelpCategoryDef {
  slug: string
  name: string
  description: string
  icon: string
}

export interface HelpCategory extends HelpCategoryDef {
  articles: HelpArticle[]
}

/** An article together with its category, as used by search and lists. */
export interface HelpEntry {
  category: HelpCategoryDef
  article: HelpArticle
  /** Words in the body, for reading time. */
  minutes: number
}
