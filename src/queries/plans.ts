import { watch } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import { applyPlanCatalogue } from '../features/plans'
import { getPublicPlans } from '../services/subscription'

export const PUBLIC_PLANS_STALE_TIME = 5 * 60_000

export const planKeys = {
  public: () => ['plans', 'public'] as const,
}

/**
 * Current plan prices, the yearly discount and which plans are offered (`GET /connect/plans`),
 * cached for 5 minutes. Call it on any page that shows prices: the answer feeds `planPrice()`,
 * `visiblePlans()` and `yearlyDiscountPercent()` (src/features/plans.ts), which show the code
 * defaults until it arrives or if it fails.
 */
export function usePublicPlans() {
  const query = useQuery({
    queryKey: planKeys.public(),
    queryFn: getPublicPlans,
    staleTime: PUBLIC_PLANS_STALE_TIME,
  })
  watch(
    () => query.data.value,
    (catalogue) => {
      if (catalogue) applyPlanCatalogue(catalogue)
    },
    { immediate: true },
  )
  return query
}
