<script setup lang="ts">
import { computed, useId, watch } from 'vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { PROVIDER_COPY, providerName } from '../services/checkout'
import type { AvailablePaymentProvider, PaymentProviderId } from '../types'

/**
 * How to pay: one radio card per provider the API lists (GET /payments/providers), with its
 * estimate in the currency it charges. Defaults to the first one.
 */
const model = defineModel<PaymentProviderId | null>({ required: true })
const props = withDefaults(
  defineProps<{ available: AvailablePaymentProvider[]; loading?: boolean; currency?: string }>(),
  { loading: false, currency: '' },
)
const groupId = useId()

watch(
  () => props.available,
  (available) => {
    if (!available.some((provider) => provider.id === model.value)) {
      model.value = available[0]?.id ?? null
    }
  },
  { immediate: true },
)

const selected = computed(
  () => props.available.find((provider) => provider.id === model.value) ?? null,
)

function formatCharged(value: { amount: number; currency: string }): string {
  try {
    return new Intl.NumberFormat('en-IE', { style: 'currency', currency: value.currency }).format(
      value.amount / 100,
    )
  } catch {
    return `${(value.amount / 100).toFixed(2)} ${value.currency}`
  }
}
</script>

<template>
  <fieldset class="payment-picker shop-payment-picker" :aria-busy="props.loading || undefined">
    <legend class="visually-hidden">Choose how to pay</legend>
    <div class="payment-options">
      <template v-if="props.loading && !props.available.length">
        <div v-for="index in 2" :key="index" class="payment-option" aria-hidden="true">
          <span class="payment-option-radio"></span>
          <span class="payment-option-copy">
            <strong><SkeletonText width="5rem" /></strong>
            <small><SkeletonText width="10rem" /></small>
          </span>
        </div>
      </template>
      <label
        v-for="option in props.available"
        :key="option.id"
        class="payment-option"
        :class="{ 'is-active': model === option.id }"
      >
        <input
          v-model="model"
          type="radio"
          class="visually-hidden"
          :name="`${groupId}-provider`"
          :value="option.id"
        />
        <span class="payment-option-radio" aria-hidden="true"></span>
        <span class="payment-option-copy">
          <strong>{{ option.name || providerName(option.id) }}</strong>
          <small>{{ PROVIDER_COPY[option.id]?.tagline ?? 'Secure hosted checkout' }}</small>
        </span>
        <span class="payment-option-amount">
          <template v-if="option.estimate">
            <template v-if="props.currency && option.estimate.currency !== props.currency"
              >≈
            </template>
            {{ formatCharged(option.estimate) }}
          </template>
          <template v-else>{{ option.currency }}</template>
        </span>
      </label>
    </div>
    <p v-if="selected" class="payment-flow" aria-live="polite">
      <i class="pi pi-lock" aria-hidden="true"></i>
      <span
        >You’ll pay on {{ selected.name || providerName(selected.id) }}’s secure page. The final
        amount is set there.</span
      >
    </p>
    <p v-else-if="!props.loading && !props.available.length" class="payment-flow">
      <i class="pi pi-info-circle" aria-hidden="true"></i>
      <span>Online payment isn’t available right now. Placing your order doesn’t charge you.</span>
    </p>
  </fieldset>
</template>
