import type { RouteRecordRaw } from 'vue-router'

/**
 * Workspace routes for the profiles module (children of /app). The public profile (/@:slug,
 * 'public-profile') is defined in router.ts because it lives outside the workspace.
 */
export const profilesRoutes: RouteRecordRaw[] = [
  {
    path: 'profiles',
    name: 'profiles',
    component: () => import('./views/ProfilesView.vue'),
    meta: { title: 'My profiles' },
  },
  {
    path: 'profiles/:id',
    name: 'profile-edit',
    component: () => import('./views/ProfileEditView.vue'),
    meta: { title: 'Edit profile', navParent: 'profiles' },
  },
]
