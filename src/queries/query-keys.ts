import type { ContactFilters } from '../services/contacts'
import type { LeadFilters } from '../services/leads'

/**
 * Keys for the shared (core) data. Module-specific keys live in each module's queries file,
 * under their own root (e.g. ['analytics', ...], ['team', ...]).
 */
export const queryKeys = {
  account: () => ['account'] as const,
  profiles: {
    all: () => ['profiles'] as const,
    detail: (id: string) => ['profiles', 'detail', id] as const,
    public: (slug: string) => ['public-profile', slug] as const,
  },
  contacts: {
    all: () => ['contacts'] as const,
    list: (filters: ContactFilters) => ['contacts', 'list', filters] as const,
    detail: (id: string) => ['contacts', 'detail', id] as const,
    scanQuota: () => ['contacts', 'scan-quota'] as const,
  },
  tags: () => ['tags'] as const,
  leads: {
    all: () => ['leads'] as const,
    list: (filters: LeadFilters) => ['leads', 'list', filters] as const,
    detail: (id: string) => ['leads', 'detail', id] as const,
  },
}
