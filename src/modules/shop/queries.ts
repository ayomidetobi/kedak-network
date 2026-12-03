import { computed, onBeforeUnmount, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/vue-query'
import { NotFoundError, ServiceError } from '../../services/errors'
import { useAuthStore } from '../../stores/auth'
import { featureKeys } from '../../features/useFeatures'
import { getProduct, listProducts } from './services/catalog'
import {
  type CartCouponInput,
  confirmPayment,
  listPaymentProviders,
  quoteShipping,
  startPayment,
  uploadLogo,
  validateCart,
} from './services/checkout'
import {
  getGiftingSettings,
  listMyGifts,
  previewGiftCode,
  redeemGiftCode,
  resendGiftEmail,
} from './services/gifting'
import { forgetOrderAccess, hasOrderAccess, normaliseReference } from './services/orderAccess'
import {
  cancelOrder,
  getOrder,
  getOrderEligibility,
  listMyShopOrders,
  lookupOrder,
  placeOrder,
} from './services/orders'
import type {
  CancelReason,
  DeliveryAddress,
  Order,
  PlaceOrderRequest,
  CartItemInput,
} from './types'

/** Every shop key lives under ['shop', ...]. */
export const shopKeys = {
  all: () => ['shop'] as const,
  products: () => ['shop', 'products'] as const,
  product: (slug: string) => ['shop', 'products', slug] as const,
  carts: () => ['shop', 'cart'] as const,
  cart: (items: CartItemInput[], coupon: CartCouponInput = {}) =>
    ['shop', 'cart', items, coupon.couponCode ?? null, coupon.email ?? null] as const,
  quote: (address: DeliveryAddress) => ['shop', 'shipping-quote', address] as const,
  providers: (amount: number | null) => ['shop', 'payment-providers', amount] as const,
  order: (reference: string) => ['shop', 'orders', 'detail', reference] as const,
  eligibility: (reference: string) => ['shop', 'orders', 'eligibility', reference] as const,
  myOrders: () => ['shop', 'orders', 'mine'] as const,
  gifting: () => ['shop', 'gifting'] as const,
  giftCode: (code: string) => ['shop', 'gift-code', code] as const,
  myGifts: () => ['shop', 'my-gifts'] as const,
}

const PRODUCTS_STALE_MS = 5 * 60_000

export function useProducts() {
  return useQuery({
    queryKey: shopKeys.products(),
    queryFn: () => listProducts(),
    staleTime: PRODUCTS_STALE_MS,
  })
}

export function useProduct(slug: MaybeRefOrGetter<string>) {
  const client = useQueryClient()
  return useQuery({
    queryKey: computed(() => shopKeys.product(toValue(slug))),
    queryFn: () => getProduct(toValue(slug)),
    staleTime: PRODUCTS_STALE_MS,
    // Opened from the grid: show the product from the list at once.
    initialData: () =>
      client
        .getQueryData<Awaited<ReturnType<typeof listProducts>>>(shopKeys.products())
        ?.find((product) => product.slug === toValue(slug)),
    initialDataUpdatedAt: () => client.getQueryState(shopKeys.products())?.dataUpdatedAt,
    retry: (count, error) => !(error instanceof NotFoundError) && count < 2,
  })
}

/**
 * Server-side cart check (prices, stock, personalisation, the discount code). Disabled for an
 * empty cart. `coupon`: the cart's code and, at checkout, the email (for "once per customer").
 */
export function useCartValidation(
  items: MaybeRefOrGetter<CartItemInput[]>,
  coupon: MaybeRefOrGetter<CartCouponInput> = {},
) {
  return useQuery({
    queryKey: computed(() => shopKeys.cart(toValue(items), toValue(coupon))),
    queryFn: ({ signal }) => validateCart(toValue(items), toValue(coupon), signal),
    enabled: computed(() => toValue(items).length > 0),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
}

export function useUploadLogo() {
  return useMutation({ mutationFn: (file: File) => uploadLogo(file) })
}

const QUOTE_DEBOUNCE_MS = 500

/**
 * Delivery fee for the address being typed. Waits until it looks complete and typing pauses,
 * then asks the API (cheapest live rate, or the flat fee).
 */
export function useShippingQuote(address: MaybeRefOrGetter<DeliveryAddress | null>) {
  const settled = ref<DeliveryAddress | null>(null)
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(
    () => JSON.stringify(toValue(address)),
    () => {
      clearTimeout(timer)
      const next = toValue(address)
      timer = setTimeout(() => (settled.value = next ? { ...next } : null), QUOTE_DEBOUNCE_MS)
    },
    { immediate: true },
  )
  onBeforeUnmount(() => clearTimeout(timer))
  const query = useQuery({
    queryKey: computed(() => shopKeys.quote(settled.value!)),
    queryFn: ({ signal }) => quoteShipping(settled.value!, signal),
    enabled: computed(() => settled.value !== null),
    placeholderData: keepPreviousData,
    staleTime: 10 * 60_000, // the server honours a quote token for an hour
    retry: 1,
  })
  /** Typing, or waiting for the API. */
  const checking = computed(
    () =>
      toValue(address) !== null &&
      (JSON.stringify(toValue(address)) !== JSON.stringify(settled.value) ||
        query.isFetching.value),
  )
  return { ...query, checking, settled }
}

export function usePaymentProviders(amount: MaybeRefOrGetter<number | null | undefined>) {
  return useQuery({
    queryKey: computed(() => shopKeys.providers(toValue(amount) ?? null)),
    queryFn: ({ signal }) => listPaymentProviders(toValue(amount), signal),
    enabled: computed(() => Boolean(toValue(amount))),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  })
}

function useStoreOrder() {
  const client = useQueryClient()
  return (order: Order) => {
    client.setQueryData(shopKeys.order(normaliseReference(order.id)), order)
    void client.invalidateQueries({ queryKey: shopKeys.eligibility(normaliseReference(order.id)) })
    void client.invalidateQueries({ queryKey: shopKeys.myOrders() })
  }
}

export function usePlaceOrder() {
  const store = useStoreOrder()
  return useMutation({
    mutationFn: (input: { payload: PlaceOrderRequest; idempotencyKey: string }) =>
      placeOrder(input.payload, input.idempotencyKey),
    onSuccess: store,
  })
}

/** Starts the hosted checkout and leaves for the provider's page. */
export function useStartPayment() {
  return useMutation({
    mutationFn: (input: { orderId: string; provider: string }) =>
      startPayment(input.orderId, input.provider),
    onSuccess: (start) => {
      window.location.assign(start.checkoutUrl)
    },
  })
}

export function useConfirmPayment() {
  const store = useStoreOrder()
  return useMutation({ mutationFn: (orderId: string) => confirmPayment(orderId), onSuccess: store })
}

/** Whether the viewer can ask for this order: signed in (owner) or holding its guest token. */
export function useOrder(reference: MaybeRefOrGetter<string>) {
  const auth = useAuthStore()
  const id = computed(() => normaliseReference(toValue(reference)))
  const canRequest = computed(
    () => Boolean(id.value) && (auth.isSignedIn || hasOrderAccess(id.value)),
  )
  const query = useQuery({
    queryKey: computed(() => shopKeys.order(id.value)),
    queryFn: async ({ signal }) => {
      try {
        return await getOrder(id.value, signal)
      } catch (error) {
        if (error instanceof ServiceError && error.code === 'order_access_token_invalid') {
          forgetOrderAccess(id.value)
        }
        throw error
      }
    },
    enabled: canRequest,
    retry: false,
    staleTime: 15_000,
  })
  return { ...query, canRequest }
}

export function useOrderEligibility(
  reference: MaybeRefOrGetter<string>,
  enabled: MaybeRefOrGetter<boolean>,
) {
  const id = computed(() => normaliseReference(toValue(reference)))
  return useQuery({
    queryKey: computed(() => shopKeys.eligibility(id.value)),
    queryFn: ({ signal }) => getOrderEligibility(id.value, signal),
    enabled: computed(() => Boolean(id.value) && toValue(enabled)),
    staleTime: 15_000,
  })
}

export function useLookupOrder() {
  const store = useStoreOrder()
  return useMutation({
    mutationFn: (input: { reference: string; email: string }) =>
      lookupOrder(input.reference, input.email),
    onSuccess: store,
  })
}

export function useCancelOrder(reference: MaybeRefOrGetter<string>) {
  const store = useStoreOrder()
  return useMutation({
    mutationFn: (input: { reason: CancelReason; details: string; idempotencyKey: string }) =>
      cancelOrder(
        normaliseReference(toValue(reference)),
        { reason: input.reason, details: input.details },
        input.idempotencyKey,
      ),
    onSuccess: store,
  })
}

/** The signed-in customer's shop orders (cursor pages, "Show more"). */
export function useMyShopOrders(enabled: MaybeRefOrGetter<boolean> = true) {
  return useInfiniteQuery({
    queryKey: shopKeys.myOrders(),
    queryFn: ({ pageParam }) => listMyShopOrders(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    enabled: computed(() => toValue(enabled)),
    staleTime: 30_000,
  })
}

// --- Gifting (phase 3) ------------------------------------------------------------------------

/** Store gifting settings (GET /gifting, public). Cached like the products. */
export function useGiftingSettings() {
  return useQuery({
    queryKey: shopKeys.gifting(),
    queryFn: () => getGiftingSettings(),
    staleTime: PRODUCTS_STALE_MS,
  })
}

/** What a complete gift code is (GET /connect/gifts/{code}); disabled for anything else. */
export function useGiftCodePreview(code: MaybeRefOrGetter<string | null>) {
  return useQuery({
    queryKey: computed(() => shopKeys.giftCode(toValue(code) ?? '')),
    queryFn: ({ signal }) => previewGiftCode(toValue(code)!, signal),
    enabled: computed(() => Boolean(toValue(code))),
    retry: false,
    staleTime: 30_000,
  })
}

/** The signed-in user's redeemed gifts (GET /connect/me/gifts). */
export function useMyGifts(enabled: MaybeRefOrGetter<boolean> = true) {
  return useQuery({
    queryKey: shopKeys.myGifts(),
    queryFn: () => listMyGifts(),
    enabled: computed(() => toValue(enabled)),
    staleTime: 60_000,
  })
}

/**
 * Resends the recipient email of a paid digital gift (phase 4). The order refreshes either way so
 * the resend count stays the server's.
 */
export function useResendGiftEmail() {
  const client = useQueryClient()
  const store = useStoreOrder()
  return useMutation({
    mutationFn: (orderId: string) => resendGiftEmail(orderId),
    onSuccess: (order, orderId) => {
      if (order) store(order)
      else void client.invalidateQueries({ queryKey: shopKeys.order(normaliseReference(orderId)) })
    },
  })
}

/** Redeems a code: the plan changes, so access (entitlements) and the user's gifts refresh. */
export function useRedeemGift() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (code: string) => redeemGiftCode(code),
    onSuccess: (_, code) => {
      void client.invalidateQueries({ queryKey: shopKeys.giftCode(code) })
      void client.invalidateQueries({ queryKey: shopKeys.myGifts() })
      void client.invalidateQueries({ queryKey: featureKeys.access() })
    },
  })
}
