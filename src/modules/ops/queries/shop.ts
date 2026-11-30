import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import {
  addProductImage,
  advanceShopOrder,
  createProduct,
  decideShopRefund,
  deleteProduct,
  getShopOrder,
  getStoreCurrency,
  getStaffProduct,
  listStaffProducts,
  removeProductImage,
  setStoreCurrency,
  updateProduct,
  updateProductImage,
  type OpsShopOrderDetail,
  type ProductInput,
  type ShopOrderFilters,
  type StaffProduct,
  type StaffProductList,
} from '../services/shop'
import type { Money, Order, OrderStatus } from '../../shop/types'
import { shopKeys } from '../../shop/queries'
import { opsKeys } from './keys'

export const shopOpsKeys = {
  all: () => [...opsKeys.all(), 'shop'] as const,
  products: () => [...shopOpsKeys.all(), 'products'] as const,
  product: (slug: string) => [...shopOpsKeys.products(), 'detail', slug] as const,
  orders: () => [...shopOpsKeys.all(), 'orders'] as const,
  orderList: (filters: ShopOrderFilters & { limit: number }) =>
    [...shopOpsKeys.orders(), 'list', filters] as const,
  order: (id: string) => [...shopOpsKeys.orders(), 'detail', id] as const,
}

export function useStaffProducts() {
  return useQuery({ queryKey: shopOpsKeys.products(), queryFn: () => listStaffProducts() })
}

export function useStaffProduct(slug: MaybeRefOrGetter<string | null>) {
  const client = useQueryClient()
  return useQuery({
    queryKey: computed(() => shopOpsKeys.product(toValue(slug) ?? '')),
    queryFn: () => getStaffProduct(toValue(slug)!),
    enabled: computed(() => Boolean(toValue(slug))),
    retry: false,
    initialData: () =>
      client
        .getQueryData<StaffProductList>(shopOpsKeys.products())
        ?.data.find((product) => product.slug === toValue(slug)),
  })
}

/** Writes refresh the staff list, the public catalogue (['shop']) and the audit log. */
function useAfterProductWrite() {
  const client = useQueryClient()
  return (product: StaffProduct | null, slug?: string) => {
    if (product) client.setQueryData(shopOpsKeys.product(product.slug), product)
    if (!product && slug) client.removeQueries({ queryKey: shopOpsKeys.product(slug) })
    void client.invalidateQueries({ queryKey: shopOpsKeys.products(), exact: true })
    void client.invalidateQueries({ queryKey: ['shop'] })
    void client.invalidateQueries({ queryKey: opsKeys.audit() })
  }
}

export function useCreateProduct() {
  const after = useAfterProductWrite()
  return useMutation({
    mutationFn: (input: ProductInput) => createProduct(input),
    onSuccess: (product) => after(product),
  })
}

export function useUpdateProduct() {
  const after = useAfterProductWrite()
  return useMutation({
    mutationFn: (input: { slug: string; changes: Partial<ProductInput> }) =>
      updateProduct(input.slug, input.changes),
    onSuccess: (product) => after(product),
  })
}

export function useDeleteProduct() {
  const client = useQueryClient()
  const after = useAfterProductWrite()
  return useMutation({
    mutationFn: (slug: string) => deleteProduct(slug),
    // DELETE answers with the list payload: use it as the list.
    onSuccess: (list, slug) => {
      if (list && Array.isArray(list.data)) client.setQueryData(shopOpsKeys.products(), list)
      after(null, slug)
    },
  })
}

export function useAddProductImage() {
  const after = useAfterProductWrite()
  return useMutation({
    mutationFn: (input: { slug: string; file: File; alt: string }) =>
      addProductImage(input.slug, input.file, input.alt),
    onSuccess: (product) => after(product),
  })
}

export function useUpdateProductImage() {
  const after = useAfterProductWrite()
  return useMutation({
    mutationFn: (input: { slug: string; id: number; alt?: string; position?: number }) =>
      updateProductImage(input.slug, input.id, { alt: input.alt, position: input.position }),
    onSuccess: (product) => after(product),
  })
}

export function useRemoveProductImage() {
  const after = useAfterProductWrite()
  return useMutation({
    mutationFn: (input: { slug: string; id: number }) => removeProductImage(input.slug, input.id),
    onSuccess: (product) => after(product),
  })
}

// --- Orders -------------------------------------------------------------------------------------

export function useShopOrder(id: MaybeRefOrGetter<string>) {
  return useQuery({
    queryKey: computed(() => shopOpsKeys.order(toValue(id))),
    queryFn: () => getShopOrder(toValue(id)),
    retry: false,
  })
}

function useAfterOrderWrite() {
  const client = useQueryClient()
  return (order: Order) => {
    client.setQueryData<OpsShopOrderDetail>(shopOpsKeys.order(order.id), (detail) =>
      detail ? { ...detail, order } : detail,
    )
    // The history and shipping come with the detail: refetch it too.
    void client.invalidateQueries({ queryKey: shopOpsKeys.order(order.id) })
    void client.invalidateQueries({ queryKey: [...shopOpsKeys.orders(), 'list'] })
    void client.invalidateQueries({ queryKey: opsKeys.audit() })
  }
}

export function useAdvanceShopOrder() {
  const after = useAfterOrderWrite()
  return useMutation({
    mutationFn: (input: {
      id: string
      status: OrderStatus
      trackingNumber?: string
      note?: string
    }) => advanceShopOrder(input.id, input),
    onSuccess: after,
  })
}

export function useDecideShopRefund() {
  const after = useAfterOrderWrite()
  return useMutation({
    mutationFn: (input: {
      id: string
      action: 'approve' | 'decline' | 'complete'
      amount?: Money
      note?: string
    }) => decideShopRefund(input.id, input),
    onSuccess: after,
  })
}

/** The store currency (Ops → Shop → Products). */
export function useStoreCurrency() {
  return useQuery({
    queryKey: [...shopOpsKeys.all(), 'currency'] as const,
    queryFn: getStoreCurrency,
  })
}

/** Change the currency: products and the public shop show the new label straight away here. */
export function useSetStoreCurrency() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (currency: string) => setStoreCurrency(currency),
    onSuccess: (result) => {
      client.setQueryData([...shopOpsKeys.all(), 'currency'], result)
      void client.invalidateQueries({ queryKey: shopOpsKeys.products() })
      void client.invalidateQueries({ queryKey: shopKeys.all() })
    },
  })
}
