import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import type {
  Money,
  NameLogoPersonalisation,
  PersonalisationType,
  ProductCartItemInput,
  ProfilePersonalisation,
  UploadedLogo,
} from './types'

/**
 * The shop cart, kept in this browser (localStorage `kedak-shop-cart`, versioned) so it
 * survives reloads, sign-in and the trip to the payment page. Prices here are only a display
 * snapshot: POST /cart/validate sets every price, and the order is priced by the server.
 * Product items only (card conversion is sold on the card storefront).
 */
export const CART_KEY = 'kedak-shop-cart'
const CART_VERSION = 1
export const MAX_LINES = 20
export const MAX_QUANTITY = 20

export interface ShopCartLine {
  /** Local id (stable across reloads), not sent to the API. */
  id: string
  slug: string
  name: string
  imageUrl: string | null
  type: PersonalisationType
  /** name-logo: name and/or logo; profile: the card's details; none: null. */
  personalisation: NameLogoPersonalisation | ProfilePersonalisation | null
  /** Display info for the uploaded logo (its URL is signed and may expire). */
  logo: Pick<UploadedLogo, 'id' | 'name'> | null
  quantity: number
  /** Price when added (display only). */
  unitPrice: Money
}

interface StoredCart {
  version: number
  lines: ShopCartLine[]
}

function isLine(value: unknown): value is ShopCartLine {
  const line = value as ShopCartLine | null
  return Boolean(
    line &&
    typeof line.id === 'string' &&
    typeof line.slug === 'string' &&
    typeof line.name === 'string' &&
    typeof line.quantity === 'number' &&
    line.unitPrice &&
    typeof line.unitPrice.amount === 'number',
  )
}

function load(): ShopCartLine[] {
  try {
    const raw = localStorage.getItem(CART_KEY)
    if (!raw) return []
    const saved = JSON.parse(raw) as StoredCart
    if (saved?.version !== CART_VERSION || !Array.isArray(saved.lines)) return []
    return saved.lines
      .filter(isLine)
      .slice(0, MAX_LINES)
      .map((line) => ({
        ...line,
        quantity: clampQuantity(line.quantity),
      }))
  } catch {
    return []
  }
}

export function clampQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 1
  return Math.min(MAX_QUANTITY, Math.max(1, Math.round(quantity)))
}

function newId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID()
  return `line-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** Same product and personalisation: adding again raises the quantity instead. */
function sameItem(a: Omit<ShopCartLine, 'id' | 'quantity'>, b: ShopCartLine): boolean {
  return (
    a.slug === b.slug && JSON.stringify(a.personalisation) === JSON.stringify(b.personalisation)
  )
}

/** The cart line as the API expects it (POST /cart/validate, POST /orders). */
export function toCartItemInput(line: ShopCartLine): ProductCartItemInput {
  return {
    product: line.slug,
    quantity: line.quantity,
    personalisation: line.type === 'none' ? null : (line.personalisation ?? null),
  }
}

/** "Ana Silva · logo" style one-line summary of a line's personalisation. */
export function personalisationSummary(
  line: Pick<ShopCartLine, 'type' | 'personalisation' | 'logo'>,
) {
  if (line.type === 'none' || !line.personalisation) return ''
  if (line.type === 'name-logo') {
    const value = line.personalisation as NameLogoPersonalisation
    const parts: string[] = []
    if (value.name) parts.push(`“${value.name}”`)
    if (value.logoUploadId) parts.push(line.logo?.name ? `Logo: ${line.logo.name}` : 'Your logo')
    return parts.join(' · ')
  }
  const value = line.personalisation as ProfilePersonalisation
  return [value.fullName, value.jobTitle, value.company].filter(Boolean).join(' · ')
}

export const useShopCart = defineStore('shop-cart', () => {
  const lines = ref<ShopCartLine[]>(load())

  watch(
    lines,
    (value) => {
      try {
        localStorage.setItem(
          CART_KEY,
          JSON.stringify({ version: CART_VERSION, lines: value } satisfies StoredCart),
        )
      } catch {
        // Storage blocked: the cart still works for this visit.
      }
    },
    { deep: true },
  )

  // Another tab changed the cart: follow it.
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => {
      if (event.key === CART_KEY) lines.value = load()
    })
  }

  const count = computed(() => lines.value.reduce((sum, line) => sum + line.quantity, 0))
  const isFull = computed(() => lines.value.length >= MAX_LINES)
  const items = computed(() => lines.value.map(toCartItemInput))

  /** Adds a line (or raises the quantity of the same item). False when the cart is full. */
  function add(item: Omit<ShopCartLine, 'id'>): boolean {
    const existing = lines.value.find((line) => sameItem(item, line))
    if (existing) {
      existing.quantity = clampQuantity(existing.quantity + item.quantity)
      return true
    }
    if (lines.value.length >= MAX_LINES) return false
    lines.value.push({ ...item, id: newId(), quantity: clampQuantity(item.quantity) })
    return true
  }

  function setQuantity(id: string, quantity: number) {
    const line = lines.value.find((item) => item.id === id)
    if (line) line.quantity = clampQuantity(quantity)
  }

  function remove(id: string) {
    lines.value = lines.value.filter((line) => line.id !== id)
  }

  function clear() {
    lines.value = []
  }

  return { lines, count, isFull, items, add, setQuantity, remove, clear }
})
