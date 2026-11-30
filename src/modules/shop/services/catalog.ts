/**
 * Shop catalogue (public, cached by the API like the card finishes).
 *
 * Endpoints (shop phase 1 contract):
 *   GET /products          -> { data: Product[] }   published only, by display order then name
 *   GET /products/{slug}   -> Product               404 product_not_found (missing or hidden)
 */
import { get } from '../../../services/http'
import type { Product } from '../types'

export async function listProducts(): Promise<Product[]> {
  const result = await get<{ data: Product[] }>('/products')
  return result.data
}

export function getProduct(slug: string): Promise<Product> {
  return get<Product>(`/products/${encodeURIComponent(slug)}`)
}
