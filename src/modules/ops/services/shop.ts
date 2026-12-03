/**
 * Ops for the Kedak shop: the product catalogue and shop (products-flow) orders. Core shop
 * endpoints (not under /connect): ops staff read, superusers write (`canEdit`); every write is
 * audited by the API.
 *
 * Endpoints (shop phase 1 contract):
 *   GET    /ops/catalog/products                    -> { data: StaffProduct[], currency, canEdit }
 *   POST   /ops/catalog/products                    ProductInput -> StaffProduct (409 product_exists)
 *   GET    /ops/catalog/products/{slug}             -> StaffProduct
 *   PATCH  /ops/catalog/products/{slug}             Partial<ProductInput> -> StaffProduct
 *   DELETE /ops/catalog/products/{slug}             -> list payload (409 product_in_use)
 *   POST   /ops/catalog/products/{slug}/images      multipart { file, alt } -> 201 StaffProduct (422 too_many_images, 413/415)
 *   PATCH  /ops/catalog/products/{slug}/images/{id} { alt?, position? } -> StaffProduct
 *   DELETE /ops/catalog/products/{slug}/images/{id} -> StaffProduct
 *   GET    /ops/orders?flow=products&q&status&sort&limit&cursor -> OrderSummaryPage
 *   GET    /ops/orders/{id}                         -> OpsShopOrderDetail
 *   POST   /ops/orders/{id}/status                  { status, trackingNumber?, note? } -> Order
 *   POST   /ops/orders/{id}/refund                  { action, amount?, note? } -> Order
 */
import { del, get, patch, post, put } from '../../../services/http'
import type {
  Money,
  Order,
  OrderStatus,
  OrderSummary,
  PersonalisationType,
  Product,
} from '../../shop/types'
import type { Paged } from '../types'

export interface StaffProduct extends Product {
  priceAmount: number
  isPublished: boolean
  displayOrder: number
  orderCount: number
  canDelete: boolean
  updatedAt: string | null
  updatedBy: string | null
  canEdit?: boolean
}

export interface StaffProductList {
  data: StaffProduct[]
  currency: string
  canEdit: boolean
}

export interface ProductInput {
  slug: string
  name: string
  summary: string
  description: string
  included: string[]
  priceAmount: number
  inStock: boolean
  isPublished: boolean
  displayOrder: number
  personalisation: PersonalisationType
  /** Gifting (phase 3): months of Kedak Connect Pro included, 0–24; 0 = not a gift bundle. */
  proMonths: number
}

export const PRODUCT_LIMITS = {
  slug: 80,
  name: 120,
  summary: 200,
  description: 2000,
  included: 12,
  includedItem: 120,
  imageAlt: 120,
  images: 8,
  priceMax: 1_000_000,
  proMonthsMax: 24,
}

function productPath(slug: string, suffix = ''): string {
  return `/ops/catalog/products/${encodeURIComponent(slug)}${suffix}`
}

export function listStaffProducts(): Promise<StaffProductList> {
  return get<StaffProductList>('/ops/catalog/products')
}

export function getStaffProduct(slug: string): Promise<StaffProduct> {
  return get<StaffProduct>(productPath(slug))
}

export function createProduct(input: ProductInput): Promise<StaffProduct> {
  return post<StaffProduct>('/ops/catalog/products', input)
}

export function updateProduct(slug: string, input: Partial<ProductInput>): Promise<StaffProduct> {
  return patch<StaffProduct>(productPath(slug), input)
}

/** Answers with the updated list payload. */
export function deleteProduct(slug: string): Promise<StaffProductList> {
  return del<StaffProductList>(productPath(slug))
}

export function addProductImage(slug: string, file: File, alt: string): Promise<StaffProduct> {
  const form = new FormData()
  form.append('file', file, file.name)
  form.append('alt', alt)
  return post<StaffProduct>(productPath(slug, '/images'), form, { timeout: 60_000 })
}

export function updateProductImage(
  slug: string,
  imageId: number,
  input: { alt?: string; position?: number },
): Promise<StaffProduct> {
  return patch<StaffProduct>(
    productPath(slug, `/images/${encodeURIComponent(String(imageId))}`),
    input,
  )
}

export function removeProductImage(slug: string, imageId: number): Promise<StaffProduct> {
  return del<StaffProduct>(productPath(slug, `/images/${encodeURIComponent(String(imageId))}`))
}

// --- Shop orders --------------------------------------------------------------------------------

export type ShopOrderSort = 'newest' | 'oldest' | 'total-high' | 'total-low'

export interface ShopOrderFilters {
  q?: string
  status?: OrderStatus
  sort?: ShopOrderSort
}

export interface ProductionEvent {
  fromStatus: string
  toStatus: string
  note: string
  trackingNumber: string
  actor: string | null
  createdAt: string
}

export interface OpsDelivery {
  name: string
  email: string
  /** Digital gift orders may have no phone (phase 4). */
  phone?: { countryCode: string; number: string } | null
  address: string
  city: string
  postcode: string
  country: string
  label: string
}

export interface OpsShipping {
  provider: string
  carrier: string
  service: string
  trackingNumber: string | null
  trackingUrl: string | null
  labelUrl: string | null
  [key: string]: unknown
}

export interface OpsShopOrderDetail {
  order: Order
  productionHistory: ProductionEvent[]
  delivery: OpsDelivery
  shipping: OpsShipping | null
  paymentReminders?: { sent: number; lastSentAt: string | null }
}

/** One page of shop orders (only `flow=products`). */
export function findShopOrders(
  query: ShopOrderFilters & { limit: number; cursor: string | null },
): Promise<Paged<OrderSummary>> {
  const params = Object.fromEntries(
    Object.entries({
      flow: 'products',
      limit: query.limit,
      cursor: query.cursor,
      q: query.q?.trim(),
      status: query.status,
      sort: query.sort && query.sort !== 'newest' ? query.sort : undefined,
    }).filter(([, value]) => value !== undefined && value !== null && value !== ''),
  )
  return get<Paged<OrderSummary>>('/ops/orders', params)
}

export function getShopOrder(id: string): Promise<OpsShopOrderDetail> {
  return get<OpsShopOrderDetail>(`/ops/orders/${encodeURIComponent(id)}`)
}

export function advanceShopOrder(
  id: string,
  input: { status: OrderStatus; trackingNumber?: string; note?: string },
): Promise<Order> {
  return post<Order>(`/ops/orders/${encodeURIComponent(id)}/status`, {
    status: input.status,
    trackingNumber: input.trackingNumber?.trim() ?? '',
    note: input.note?.trim() ?? '',
  })
}

export function decideShopRefund(
  id: string,
  input: { action: 'approve' | 'decline' | 'complete'; amount?: Money; note?: string },
): Promise<Order> {
  return post<Order>(`/ops/orders/${encodeURIComponent(id)}/refund`, input)
}

/** The next fulfilment status of a products-flow order (null when there is none). */
export const SHOP_NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  confirmed: 'in-production',
  'in-production': 'dispatched',
  dispatched: 'delivered',
}

// --- Store currency (documented backend addition) ----------------------------------------------

/** `GET|PUT /ops/catalog/currency`: one currency for both Kedak storefronts and new orders. */
export interface StoreCurrency {
  currency: string
  supported: string[]
  updatedAt: string | null
  canEdit: boolean
}

export function getStoreCurrency(): Promise<StoreCurrency> {
  return get<StoreCurrency>('/ops/catalog/currency')
}

/** Prices are not converted: amounts keep their numbers in the new currency. Admins only. */
export function setStoreCurrency(currency: string): Promise<StoreCurrency> {
  return put<StoreCurrency>('/ops/catalog/currency', { currency })
}
