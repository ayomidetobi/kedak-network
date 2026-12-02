import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { shopKeys } from '../../shop/queries'
import {
  createCoupon,
  deleteCoupon,
  findCoupons,
  getCoupon,
  updateCoupon,
  type CouponFilters,
  type CouponInput,
  type StaffCoupon,
} from '../services/coupons'
import { opsKeys } from './keys'
import { shopOpsKeys } from './shop'

export const couponKeys = {
  all: () => [...shopOpsKeys.all(), 'coupons'] as const,
  list: (filters: CouponFilters & { limit: number }) =>
    [...couponKeys.all(), 'list', filters] as const,
  meta: () => [...couponKeys.all(), 'meta'] as const,
  detail: (code: string) => [...couponKeys.all(), 'detail', code] as const,
  redemptions: (code: string, filters: { limit: number }) =>
    [...couponKeys.all(), 'redemptions', code, filters] as const,
}

/** `canEdit` and the store currency for pages without a coupon yet (New coupon). */
export function useCouponMeta() {
  return useQuery({
    queryKey: couponKeys.meta(),
    queryFn: async () => {
      const page = await findCoupons({ limit: 1, cursor: null })
      return { canEdit: page.canEdit, currency: page.currency }
    },
    staleTime: 60_000,
  })
}

export function useStaffCoupon(code: MaybeRefOrGetter<string | null>) {
  return useQuery({
    queryKey: computed(() => couponKeys.detail(toValue(code) ?? '')),
    queryFn: () => getCoupon(toValue(code)!),
    enabled: computed(() => Boolean(toValue(code))),
    retry: false,
  })
}

/** Writes refresh the lists, the audit log and any priced cart (['shop', 'cart']). */
function useAfterCouponWrite() {
  const client = useQueryClient()
  return (coupon: StaffCoupon | null, oldCode?: string) => {
    if (oldCode && (!coupon || coupon.code !== oldCode))
      client.removeQueries({ queryKey: couponKeys.detail(oldCode) })
    if (coupon) client.setQueryData(couponKeys.detail(coupon.code), coupon)
    void client.invalidateQueries({ queryKey: [...couponKeys.all(), 'list'] })
    void client.invalidateQueries({ queryKey: opsKeys.audit() })
    void client.invalidateQueries({ queryKey: shopKeys.carts() })
  }
}

export function useCreateCoupon() {
  const after = useAfterCouponWrite()
  return useMutation({
    mutationFn: (input: CouponInput) => createCoupon(input),
    onSuccess: (coupon) => after(coupon),
  })
}

export function useUpdateCoupon() {
  const after = useAfterCouponWrite()
  return useMutation({
    mutationFn: (input: { code: string; changes: Partial<CouponInput> }) =>
      updateCoupon(input.code, input.changes),
    onSuccess: (coupon, input) => after(coupon, input.code),
  })
}

export function useDeleteCoupon() {
  const after = useAfterCouponWrite()
  return useMutation({
    mutationFn: (code: string) => deleteCoupon(code),
    onSuccess: (_, code) => after(null, code),
  })
}
