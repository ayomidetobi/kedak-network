import type { RouteRecordRaw } from 'vue-router'

/** Workspace routes for the discovery module (children of /app). */
export const discoveryRoutes: RouteRecordRaw[] = [
  {
    path: 'discover',
    name: 'discover',
    component: () => import('./views/DiscoverView.vue'),
    meta: { title: 'Discover people' },
  },
  {
    path: 'privacy',
    name: 'privacy',
    component: () => import('./views/PrivacyView.vue'),
    meta: { title: 'Privacy & discovery' },
  },
]
