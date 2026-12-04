import type { RouteRecordRaw } from 'vue-router'
import { ADMIN_ONLY, ALL_STAFF, OPS_AND_ADMIN } from './access'

/**
 * The staff area (/ops): its own layout, signed-in staff only. `meta.staffRoles` lists the roles
 * that may open each page (the router guard sends everyone else away, see access.ts); the
 * sidebar shows only the pages the role can open. Nested pages set `navParent`.
 */
export const opsRoutes: RouteRecordRaw[] = [
  {
    path: '/ops',
    component: () => import('./layouts/OpsLayout.vue'),
    meta: { requiresAuth: true, staffRoles: ALL_STAFF },
    children: [
      {
        path: '',
        name: 'ops-overview',
        component: () => import('./views/OpsOverviewView.vue'),
        meta: { title: 'Ops overview', requiresAuth: true, staffRoles: OPS_AND_ADMIN },
      },
      {
        path: 'audience',
        name: 'ops-audience',
        component: () => import('./views/OpsAudienceView.vue'),
        meta: { title: 'Audience & acquisition', requiresAuth: true, staffRoles: OPS_AND_ADMIN },
      },
      {
        path: 'accounts',
        name: 'ops-accounts',
        component: () => import('./views/OpsAccountsView.vue'),
        meta: { title: 'Accounts', requiresAuth: true, staffRoles: OPS_AND_ADMIN },
      },
      {
        path: 'accounts/:id',
        name: 'ops-account',
        component: () => import('./views/OpsAccountView.vue'),
        meta: {
          title: 'Account',
          requiresAuth: true,
          staffRoles: OPS_AND_ADMIN,
          navParent: 'ops-accounts',
        },
      },
      {
        path: 'cards',
        name: 'ops-cards',
        component: () => import('./views/OpsCardsView.vue'),
        meta: { title: 'NFC cards', requiresAuth: true, staffRoles: ALL_STAFF },
      },
      {
        path: 'cards/:id',
        name: 'ops-card',
        component: () => import('./views/OpsCardView.vue'),
        meta: {
          title: 'NFC card',
          requiresAuth: true,
          staffRoles: ALL_STAFF,
          navParent: 'ops-cards',
        },
      },
      {
        path: 'teams',
        name: 'ops-teams',
        component: () => import('./views/OpsTeamsView.vue'),
        meta: { title: 'Teams', requiresAuth: true, staffRoles: OPS_AND_ADMIN },
      },
      {
        path: 'teams/:id',
        name: 'ops-team',
        component: () => import('./views/OpsTeamView.vue'),
        meta: {
          title: 'Team',
          requiresAuth: true,
          staffRoles: OPS_AND_ADMIN,
          navParent: 'ops-teams',
        },
      },
      {
        path: 'demo-requests',
        name: 'ops-demo-requests',
        component: () => import('./views/OpsDemoRequestsView.vue'),
        meta: { title: 'Demo requests', requiresAuth: true, staffRoles: OPS_AND_ADMIN },
      },
      {
        path: 'demo-requests/:id',
        name: 'ops-demo-request',
        component: () => import('./views/OpsDemoRequestView.vue'),
        meta: {
          title: 'Demo request',
          requiresAuth: true,
          staffRoles: OPS_AND_ADMIN,
          navParent: 'ops-demo-requests',
        },
      },
      // Kedak shop: catalogue (admins edit, ops read) and products-flow orders.
      {
        path: 'shop/products',
        name: 'ops-shop-products',
        component: () => import('./views/OpsShopProductsView.vue'),
        meta: { title: 'Shop products', requiresAuth: true, staffRoles: OPS_AND_ADMIN },
      },
      {
        path: 'shop/products/new',
        name: 'ops-shop-product-new',
        component: () => import('./views/OpsShopProductView.vue'),
        meta: {
          title: 'New product',
          requiresAuth: true,
          staffRoles: OPS_AND_ADMIN,
          navParent: 'ops-shop-products',
        },
      },
      {
        path: 'shop/products/:slug',
        name: 'ops-shop-product',
        component: () => import('./views/OpsShopProductView.vue'),
        meta: {
          title: 'Shop product',
          requiresAuth: true,
          staffRoles: OPS_AND_ADMIN,
          navParent: 'ops-shop-products',
        },
      },
      {
        path: 'shop/orders',
        name: 'ops-shop-orders',
        component: () => import('./views/OpsShopOrdersView.vue'),
        meta: { title: 'Shop orders', requiresAuth: true, staffRoles: OPS_AND_ADMIN },
      },
      {
        path: 'shop/orders/:id',
        name: 'ops-shop-order',
        component: () => import('./views/OpsShopOrderView.vue'),
        meta: {
          title: 'Shop order',
          requiresAuth: true,
          staffRoles: OPS_AND_ADMIN,
          navParent: 'ops-shop-orders',
        },
      },
      // Shop gifting (phase 3): settings and Pro gift codes; admins edit, ops read (canEdit).
      {
        path: 'shop/gifting',
        name: 'ops-shop-gifting',
        component: () => import('./views/OpsShopGiftingView.vue'),
        meta: { title: 'Gifting', requiresAuth: true, staffRoles: OPS_AND_ADMIN },
      },
      // Shop coupons (phase 2): admins edit, ops read (canEdit).
      {
        path: 'shop/coupons',
        name: 'ops-shop-coupons',
        component: () => import('./views/OpsShopCouponsView.vue'),
        meta: { title: 'Coupons', requiresAuth: true, staffRoles: OPS_AND_ADMIN },
      },
      {
        path: 'shop/coupons/new',
        name: 'ops-shop-coupon-new',
        component: () => import('./views/OpsShopCouponView.vue'),
        meta: {
          title: 'New coupon',
          requiresAuth: true,
          staffRoles: OPS_AND_ADMIN,
          navParent: 'ops-shop-coupons',
        },
      },
      {
        path: 'shop/coupons/:code',
        name: 'ops-shop-coupon',
        component: () => import('./views/OpsShopCouponView.vue'),
        meta: {
          title: 'Coupon',
          requiresAuth: true,
          staffRoles: OPS_AND_ADMIN,
          navParent: 'ops-shop-coupons',
        },
      },
      {
        path: 'subscriptions',
        name: 'ops-subscriptions',
        component: () => import('./views/OpsSubscriptionsView.vue'),
        meta: { title: 'Subscriptions', requiresAuth: true, staffRoles: OPS_AND_ADMIN },
      },
      {
        path: 'plans',
        name: 'ops-plans',
        component: () => import('./views/OpsPlansView.vue'),
        meta: { title: 'Plans & features', requiresAuth: true, staffRoles: ADMIN_ONLY },
      },
      {
        path: 'legal',
        name: 'ops-legal',
        component: () => import('./views/OpsLegalView.vue'),
        meta: { title: 'Legal pages', requiresAuth: true, staffRoles: OPS_AND_ADMIN },
      },
      {
        path: 'audit',
        name: 'ops-audit',
        component: () => import('./views/OpsAuditView.vue'),
        meta: { title: 'Audit log', requiresAuth: true, staffRoles: OPS_AND_ADMIN },
      },
      {
        path: 'guide/:slug?',
        name: 'ops-guide',
        component: () => import('./views/OpsGuideView.vue'),
        meta: { title: 'Staff guide', requiresAuth: true, staffRoles: ALL_STAFF },
      },
    ],
  },
]
