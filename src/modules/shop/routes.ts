import type { RouteRecordRaw } from 'vue-router'

/**
 * The Kedak shop (public, ready-made products). Guests can buy; pages render at once without
 * waiting for the sign-in check, except the order and payment-return pages, which decide on
 * open whether the viewer owns the order (`needsSignInState`). The API builds the return and
 * order URLs below from CONNECT_FRONTEND_URL for `products` orders, so keep them stable.
 */
export const shopRoutes: RouteRecordRaw[] = [
  {
    path: '/shop',
    name: 'shop',
    component: () => import('./views/ShopView.vue'),
    meta: { title: 'Shop' },
  },
  {
    path: '/shop/cart',
    name: 'shop-cart',
    component: () => import('./views/ShopCartView.vue'),
    meta: { title: 'Your cart' },
  },
  {
    path: '/shop/checkout',
    name: 'shop-checkout',
    component: () => import('./views/ShopCheckoutView.vue'),
    // A Kedak account is needed to buy (orders, gift codes and Pro live in the workspace).
    meta: { title: 'Checkout', requiresAuth: true },
  },
  {
    // Gift subscriptions (phase 4): no account needed (guests pay with name + email); signed-in
    // buyers get their details prefilled, so it waits for the sign-in check.
    path: '/gift/checkout',
    name: 'gift-checkout',
    component: () => import('./views/GiftCheckoutView.vue'),
    meta: { title: 'Pay for your gift', needsSignInState: true },
  },
  {
    // ?order={reference}&payment=return|cancelled (from Stripe/Paystack)
    path: '/shop/checkout/return',
    name: 'shop-checkout-return',
    component: () => import('./views/ShopReturnView.vue'),
    meta: { title: 'Your order', needsSignInState: true },
  },
  {
    path: '/shop/orders/:reference',
    name: 'shop-order',
    component: () => import('./views/ShopOrderView.vue'),
    meta: { title: 'Your order', needsSignInState: true },
  },
  {
    path: '/shop/:slug',
    name: 'shop-product',
    component: () => import('./views/ShopProductView.vue'),
    meta: { title: 'Shop' },
  },
]
