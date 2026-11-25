import type { HelpCategory, HelpCategoryDef, HelpEntry } from '../types'
import { analytics, privacyDiscovery } from './analytics-privacy'
import { contactsLeads } from './contacts-leads'
import { gettingStarted } from './getting-started'
import { sharing } from './sharing'
import { smartCards } from './smart-cards'
import { accountSecurity, plansBilling, teams } from './teams-plans-account'
import { yourProfile } from './your-profile'
import { readingMinutes } from '../utils/text'

export const SUPPORT_EMAIL = 'support@kedak.site'

export const CATEGORIES: HelpCategory[] = [
  {
    slug: 'getting-started',
    name: 'Getting started',
    description: 'Create your account and share your first profile.',
    icon: 'pi pi-compass',
    articles: gettingStarted,
  },
  {
    slug: 'your-profile',
    name: 'Your profile',
    description: 'Details, username, links, branding, media and multiple profiles.',
    icon: 'pi pi-id-card',
    articles: yourProfile,
  },
  {
    slug: 'sharing',
    name: 'Sharing',
    description: 'QR code, link, wallet pass, email signature and video backgrounds.',
    icon: 'pi pi-share-alt',
    articles: sharing,
  },
  {
    slug: 'smart-cards',
    name: 'Smart cards',
    description: 'Register a card, choose what it opens and handle lost cards.',
    icon: 'pi pi-credit-card',
    articles: smartCards,
  },
  {
    slug: 'contacts-leads',
    name: 'Contacts & leads',
    description: 'The exchange form, leads, tags, notes and CSV files.',
    icon: 'pi pi-users',
    articles: contactsLeads,
  },
  {
    slug: 'analytics',
    name: 'Analytics',
    description: 'Views, clicks, exchanges and where your visits come from.',
    icon: 'pi pi-chart-bar',
    articles: analytics,
  },
  {
    slug: 'privacy-discovery',
    name: 'Privacy & discovery',
    description: 'Who can find you, and what the public sees.',
    icon: 'pi pi-eye',
    articles: privacyDiscovery,
  },
  {
    slug: 'teams',
    name: 'Teams',
    description: 'Invite members, set roles and share contacts and cards.',
    icon: 'pi pi-briefcase',
    articles: teams,
  },
  {
    slug: 'plans-billing',
    name: 'Plans & billing',
    description: 'Free, Pro and Team, limits, and what is live today.',
    icon: 'pi pi-star',
    articles: plansBilling,
  },
  {
    slug: 'account-security',
    name: 'Account & security',
    description: 'Log in, passwords, appearance and your data.',
    icon: 'pi pi-shield',
    articles: accountSecurity,
  },
]

export function categoryDef(category: HelpCategory): HelpCategoryDef {
  const { slug, name, description, icon } = category
  return { slug, name, description, icon }
}

export function findCategory(slug: string): HelpCategory | undefined {
  return CATEGORIES.find((category) => category.slug === slug)
}

export function findEntry(categorySlug: string, articleSlug: string): HelpEntry | undefined {
  const category = findCategory(categorySlug)
  const article = category?.articles.find((item) => item.slug === articleSlug)
  if (!category || !article) return undefined
  return { category: categoryDef(category), article, minutes: readingMinutes(article.body) }
}

export const ALL_ENTRIES: HelpEntry[] = CATEGORIES.flatMap((category) =>
  category.articles.map((article) => ({
    category: categoryDef(category),
    article,
    minutes: readingMinutes(article.body),
  })),
)

export const POPULAR_ENTRIES: HelpEntry[] = ALL_ENTRIES.filter((entry) => entry.article.popular)

/** Resolve "category/article" ids, dropping any that do not exist. */
export function resolveRelated(ids: string[] | undefined): HelpEntry[] {
  return (ids ?? []).flatMap((id) => {
    const [category, article] = id.split('/')
    const entry = category && article ? findEntry(category, article) : undefined
    return entry ? [entry] : []
  })
}

/** Every article of a category as list entries. */
export function categoryEntries(category: HelpCategory): HelpEntry[] {
  const def = categoryDef(category)
  return category.articles.map((article) => ({
    category: def,
    article,
    minutes: readingMinutes(article.body),
  }))
}

/** The most recent "updated" date across all articles (ISO). */
export const LAST_UPDATED: string = ALL_ENTRIES.reduce(
  (latest, entry) => (entry.article.updated > latest ? entry.article.updated : latest),
  '',
)
