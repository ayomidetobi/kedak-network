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
    meta: { title: 'Checkout' },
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
