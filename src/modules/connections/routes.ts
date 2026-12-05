import type { RouteRecordRaw } from 'vue-router'

/** Workspace routes for the connections module (children of /app). */
export const connectionsRoutes: RouteRecordRaw[] = [
  {
    path: 'contacts',
    name: 'contacts',
    component: () => import('./views/ContactsView.vue'),
    meta: { title: 'Contacts' },
  },
  {
    path: 'contacts/new',
    name: 'contact-new',
    component: () => import('./views/ContactFormView.vue'),
    meta: { title: 'Add contact', navParent: 'contacts' },
  },
  {
    path: 'contacts/scan',
    name: 'contact-scan',
    component: () => import('./views/ContactScanView.vue'),
    meta: { title: 'Scan a card', navParent: 'contacts' },
  },
  {
    path: 'contacts/:id/edit',
    name: 'contact-edit',
    component: () => import('./views/ContactFormView.vue'),
    meta: { title: 'Edit contact', navParent: 'contacts' },
  },
  {
    path: 'contacts/:id',
    name: 'contact',
    component: () => import('./views/ContactView.vue'),
    meta: { title: 'Contact', navParent: 'contacts' },
  },
  {
    path: 'leads',
    name: 'leads',
    component: () => import('./views/LeadsView.vue'),
    meta: { title: 'Leads' },
  },
  {
    path: 'leads/:id',
    name: 'lead',
    component: () => import('./views/LeadView.vue'),
    meta: { title: 'Lead', navParent: 'leads' },
  },
  {
    path: 'tags',
    name: 'tags',
    component: () => import('./views/TagsView.vue'),
    meta: { title: 'Tags' },
  },
  {
    path: 'analytics',
    name: 'analytics',
    component: () => import('./views/AnalyticsView.vue'),
    meta: { title: 'Analytics' },
  },
  {
    path: 'integrations',
    name: 'integrations',
    component: () => import('./views/IntegrationsView.vue'),
    meta: { title: 'Integrations' },
  },
  {
    path: 'integrations/:id',
    name: 'integration',
    component: () => import('./views/IntegrationView.vue'),
    meta: { title: 'Integration', navParent: 'integrations' },
  },
]
