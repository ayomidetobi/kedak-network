import type { RouteRecordRaw } from 'vue-router'

/** Workspace routes for the sharing module (children of /app). */
export const sharingRoutes: RouteRecordRaw[] = [
  {
    path: 'share',
    name: 'share',
    component: () => import('./views/ShareView.vue'),
    meta: { title: 'QR code & link' },
  },
  {
    path: 'share/wallet',
    name: 'wallet',
    component: () => import('./views/WalletView.vue'),
    meta: { title: 'Wallet pass' },
  },
  {
    path: 'share/cards',
    name: 'nfc-cards',
    component: () => import('./views/CardsView.vue'),
    meta: { title: 'Smart cards' },
  },
  {
    path: 'share/cards/:id',
    name: 'nfc-card',
    component: () => import('./views/CardView.vue'),
    meta: { title: 'Smart card', navParent: 'nfc-cards' },
  },
  {
    path: 'share/email-signature',
    name: 'email-signature',
    component: () => import('./views/EmailSignatureView.vue'),
    meta: { title: 'Email signature' },
  },
  {
    path: 'share/backgrounds',
    name: 'backgrounds',
    component: () => import('./views/BackgroundsView.vue'),
    meta: { title: 'Virtual backgrounds' },
  },
  {
    path: 'share/print-card',
    name: 'print-card',
    component: () => import('./views/PrintCardView.vue'),
    meta: { title: 'Business card designer' },
  },
]
