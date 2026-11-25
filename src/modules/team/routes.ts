import type { RouteRecordRaw } from 'vue-router'

/** Workspace routes for the team module (children of /app). */
export const teamRoutes: RouteRecordRaw[] = [
  {
    path: 'team',
    name: 'team',
    component: () => import('./views/TeamOverviewView.vue'),
    meta: { title: 'Team' },
  },
  {
    path: 'team/members',
    name: 'team-members',
    component: () => import('./views/TeamMembersView.vue'),
    meta: { title: 'Team members' },
  },
  {
    path: 'team/members/:id',
    name: 'team-member',
    component: () => import('./views/TeamMemberView.vue'),
    meta: { title: 'Team member', navParent: 'team-members' },
  },
  {
    path: 'team/roles',
    name: 'team-roles',
    component: () => import('./views/TeamRolesView.vue'),
    meta: { title: 'Roles and permissions' },
  },
  {
    path: 'team/contacts',
    name: 'team-contacts',
    component: () => import('./views/TeamContactsView.vue'),
    meta: { title: 'Team contacts' },
  },
  {
    path: 'team/analytics',
    name: 'team-analytics',
    component: () => import('./views/TeamAnalyticsView.vue'),
    meta: { title: 'Team analytics' },
  },
  {
    path: 'team/cards',
    name: 'team-cards',
    component: () => import('./views/TeamCardsView.vue'),
    meta: { title: 'Team cards' },
  },
]
