import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { connectionsRoutes } from './modules/connections/routes'
import { discoveryRoutes } from './modules/discovery/routes'
import { profilesRoutes } from './modules/profiles/routes'
import { sharingRoutes } from './modules/sharing/routes'
import { teamRoutes } from './modules/team/routes'
import { opsRoutes } from './modules/ops/routes'
import { shopRoutes } from './modules/shop/routes'
import { opsRedirect } from './modules/ops/access'
import { checkAccess } from './features/access'
import type { FeatureKey } from './features/catalog'
import { featureKeys } from './features/useFeatures'
import { queryClient } from './queries/query-client'
import { demoEnded } from './services/demoStatus'
import { getAccess } from './services/subscription'
import { useAuthStore, type StaffRole } from './stores/auth'

declare module 'vue-router' {
  interface RouteMeta {
    /** Workspace pages: redirect to /login when signed out. */
    requiresAuth?: boolean
    /** Login / sign-up: signed-in users go straight to the workspace. */
    guestOnly?: boolean
    /** Page title (without the " · Kedak Connect" suffix). */
    title?: string
    /** Sidebar item to highlight for nested pages (route name from navigation.ts). */
    navParent?: string
    /** Plan feature the page needs (overrides ROUTE_FEATURES). */
    feature?: FeatureKey
    /** Ops pages (/ops): staff roles that may open the page (see modules/ops/access.ts). */
    staffRoles?: StaffRole[]
    /**
     * Public page that decides something once, on open, from the sign-in state (card taps,
     * invitations, demo links): wait for the sign-in check. Other public pages render at once.
     */
    needsSignInState?: boolean
  }
}

/**
 * Pages that need a plan feature. Locked pages send the user to Plans with the feature named.
 * Change access per page here; what each plan includes lives in features/catalog.ts.
 */
export const ROUTE_FEATURES: Partial<Record<string, FeatureKey>> = {
  integrations: 'connections.integrations',
  integration: 'connections.integrations',
  wallet: 'sharing.wallet',
  backgrounds: 'sharing.backgrounds',
  'print-card': 'sharing.print-card',
  team: 'team.management',
  'team-members': 'team.management',
  'team-member': 'team.management',
  'team-roles': 'team.roles',
  'team-contacts': 'team.contacts',
  'team-analytics': 'team.analytics',
  'team-cards': 'team.cards',
}

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'landing',
    component: () => import('./views/LandingView.vue'),
    meta: { title: 'Smart networking with Kedak' },
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('./views/AuthView.vue'),
    meta: { guestOnly: true, title: 'Log in' },
  },
  {
    path: '/signup',
    name: 'signup',
    component: () => import('./views/AuthView.vue'),
    meta: { guestOnly: true, title: 'Create your account' },
  },
  {
    path: '/gift',
    name: 'gift',
    component: () => import('./views/GiftView.vue'),
    meta: { title: 'Give Kedak as a gift' },
  },
  {
    path: '/teams',
    name: 'teams-overview',
    component: () => import('./views/TeamsOverviewView.vue'),
    meta: { title: 'Kedak Connect for teams' },
  },
  {
    path: '/integrations',
    name: 'integrations-overview',
    component: () => import('./views/IntegrationsOverviewView.vue'),
    meta: { title: 'Integrations' },
  },
  {
    path: '/pricing',
    name: 'pricing',
    component: () => import('./views/PricingView.vue'),
    meta: { title: 'Pricing' },
  },
  // Legal pages (terms, privacy, refunds, withdrawal, notice); text edited on /ops/legal.
  { path: '/legal', redirect: '/legal/terms' },
  {
    path: '/legal/:page',
    name: 'legal',
    component: () => import('./views/LegalView.vue'),
    meta: { title: 'Legal' },
  },
  // Help center (public knowledge base): categories, search, articles.
  {
    path: '/help',
    name: 'help',
    component: () => import('./modules/help/views/HelpCenterView.vue'),
    meta: { title: 'Help center' },
  },
  {
    path: '/help/:category',
    name: 'help-category',
    component: () => import('./modules/help/views/HelpCategoryView.vue'),
    meta: { title: 'Help center' },
  },
  {
    path: '/help/:category/:article',
    name: 'help-article',
    component: () => import('./modules/help/views/HelpArticleView.vue'),
    meta: { title: 'Help center' },
  },
  {
    path: '/forgot-password',
    name: 'forgot-password',
    component: () => import('./views/ForgotPasswordView.vue'),
    meta: { guestOnly: true, title: 'Reset your password' },
  },
  {
    // Link from the password reset email (the API links here for requests from this site).
    path: '/reset-password',
    name: 'reset-password',
    component: () => import('./views/ResetPasswordView.vue'),
    meta: { title: 'Choose a new password' },
  },
  // Public profile: what people see when they tap a card, scan a QR code or open the link.
  // Always reachable with or without login; search visibility (discoverable) doesn't affect it.
  {
    path: '/@:slug',
    name: 'public-profile',
    component: () => import('./modules/profiles/views/PublicProfileView.vue'),
    meta: { title: 'Profile' },
  },
  { path: '/p/:slug', redirect: (to) => `/@${String(to.params.slug)}` },
  // Private URL on each Kedak card's chip (/c/{token}): opens its profile, or activates it.
  {
    path: '/c/:token',
    name: 'card-redirect',
    component: () => import('./views/CardRedirectView.vue'),
    meta: { title: 'Kedak card', needsSignInState: true },
  },
  {
    // Team invitation link (emailed by the API): public so signed-out invitees see who invited them.
    path: '/invite/:token',
    name: 'invite',
    component: () => import('./views/InviteView.vue'),
    meta: { title: 'Team invitation', needsSignInState: true },
  },
  // Read-only demo: the request form, and the one-time link from the approval email.
  {
    path: '/demo',
    name: 'demo-request',
    component: () => import('./views/DemoRequestView.vue'),
    meta: { title: 'Request a demo' },
  },
  {
    path: '/demo/:token',
    name: 'demo-sign-in',
    component: () => import('./views/DemoSignInView.vue'),
    meta: { title: 'Your demo', needsSignInState: true },
  },
  {
    path: '/app',
    component: () => import('./layouts/WorkspaceLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'dashboard',
        component: () => import('./views/DashboardView.vue'),
        meta: { title: 'Home' },
      },
      {
        path: 'plans',
        name: 'plans',
        component: () => import('./views/PlansView.vue'),
        meta: { title: 'Plans' },
      },
      {
        path: 'settings',
        name: 'settings',
        component: () => import('./views/SettingsView.vue'),
        meta: { title: 'Settings' },
      },
      ...discoveryRoutes,
      ...profilesRoutes,
      ...connectionsRoutes,
      ...sharingRoutes,
      ...teamRoutes,
    ],
  },
  // Kedak shop (ready-made products): public, guests can buy.
  ...shopRoutes,
  // Staff area: own layout, roles from /auth/me (production: cards; ops: all but plans; admin: all).
  ...opsRoutes,
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('./views/NotFoundView.vue'),
    meta: { title: 'Page not found' },
  },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  // Back/forward restores the position; anchors scroll to the section; a new page starts at the
  // top. A query-only change (filters, search, billing toggle) keeps the scroll position.
  scrollBehavior: (to, from, saved) => {
    if (saved) return saved
    if (to.hash) return { el: to.hash, behavior: 'smooth' }
    return to.path === from.path ? false : { top: 0 }
  },
})

/**
 * Some apps (messengers, email clients, QR scanners) encode the "@" of a profile link, so
 * /@ana arrives as /%40ana and matches no route. Send it to the real address. The Worker already
 * redirects these on the server; this covers local dev and any other host.
 */
export function profilePathFromEncoded(path: string): string | null {
  const match = /^\/%40([^/]+)\/?$/i.exec(path)
  return match ? `/@${decodeURIComponent(match[1]!)}` : null
}

router.beforeEach((to) => {
  const profilePath = profilePathFromEncoded(to.path)
  if (profilePath) return { path: profilePath, query: to.query, hash: to.hash, replace: true }
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  const feature = to.meta.feature ?? ROUTE_FEATURES[String(to.name)]
  // Public pages (landing, pricing, profiles, help...) don't wait for the sign-in check: it can take
  // three API calls for a signed-out visitor. It finishes in the background and the header updates.
  // Pages that depend on who is signed in still wait.
  const waits =
    to.meta.requiresAuth || to.meta.guestOnly || to.meta.staffRoles || to.meta.needsSignInState
  if (!waits && !feature) {
    void auth.restore()
    return true
  }
  await auth.restore()
  if (to.meta.requiresAuth && !auth.isSignedIn) {
    // A read-only demo that just ended (401 demo_ended) goes to "Your demo has ended".
    if (demoEnded.value) return { name: 'demo-request', query: { ended: '1' } }
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.meta.guestOnly && auth.isSignedIn) return { name: 'dashboard' }
  if (to.meta.staffRoles && auth.isSignedIn) {
    const redirect = opsRedirect(auth.role, to.meta.staffRoles)
    if (redirect) return redirect
  }
  if (feature && auth.isSignedIn) {
    const access = await queryClient.fetchQuery({
      queryKey: featureKeys.access(),
      queryFn: () => getAccess(),
      staleTime: 60_000,
    })
    if (!checkAccess(feature, access.entitlements).allowed) {
      return { name: 'plans', query: { feature, from: to.fullPath } }
    }
  }
  return true
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · Kedak Connect` : 'Kedak Connect'
})
