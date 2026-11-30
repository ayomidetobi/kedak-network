<script setup lang="ts">
import { computed, watch } from 'vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useShippingQuote } from '../queries'
import type { DeliveryAddress, Money, ShippingQuote } from '../types'
import { formatMoney } from '../utils'

/**
 * The delivery line at checkout. Once the address looks complete it asks the API for the fee
 * (cheapest live carrier rate, or the flat fee) and reports the quote to the page, which uses
 * it for the total and sends its token with the order.
 */
const props = defineProps<{
  address: DeliveryAddress | null
  /** Flat fee from the cart check, shown until the address is complete. */
  estimate: Money | null
}>()
const quote = defineModel<ShippingQuote | null>('quote', { required: true })
const checking = defineModel<boolean>('checking', { default: false })

const query = useShippingQuote(() => props.address)
const current = computed(() => (props.address ? (query.data.value ?? null) : null))
watch(current, (value) => (quote.value = value), { immediate: true })
watch(
  () => query.checking.value,
  (value) => (checking.value = value),
  { immediate: true },
)

const title = computed(() =>
  current.value?.source === 'live' && current.value.carrier
    ? `${current.value.carrier}${current.value.service ? ` · ${current.value.service}` : ''}`
    : 'Tracked delivery',
)
const hint = computed(() => {
  if (!props.address) return 'Enter your address to see the delivery price.'
  if (query.isError.value && !current.value)
    return 'We couldn’t price delivery. The standard fee applies.'
  const days = current.value?.estimatedDays
  if (current.value?.source === 'live' && days)
    return `About ${days} day${days === 1 ? '' : 's'} after dispatch. Tracked.`
  return 'Tracked. Ships once your order is made.'
})
const shown = computed(() => current.value?.delivery ?? props.estimate)
</script>

<template>
  <div
    class="checkout-delivery-option shop-delivery"
    :class="{ 'is-checking': query.checking.value }"
    aria-live="polite"
  >
    <span class="icon-tile icon-tile--small" aria-hidden="true"><i class="pi pi-truck"></i></span>
    <span class="checkout-delivery-copy">
      <strong>{{ title }}</strong>
      <small>{{ hint }}</small>
    </span>
    <strong class="price-text">
      <SkeletonText v-if="(query.checking.value && !current) || !shown" width="3rem" />
      <template v-else>{{ formatMoney(shown) }}</template>
    </strong>
  </div>
</template>
