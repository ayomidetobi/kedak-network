<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import { errorMessage } from '../../../services/errors'
import { usePaymentProviders, useStartPayment } from '../queries'
import { providerName } from '../services/checkout'
import { stashForPaymentRedirect } from '../services/orderAccess'
import type { Order, PaymentProviderId } from '../types'
import { formatMoney } from '../utils'
import PaymentPicker from './PaymentPicker.vue'

/**
 * "Complete your payment" for an unpaid shop order (cancelled or failed payment, or no
 * redirect at checkout). Shown only while the order can still be paid.
 */
const props = defineProps<{ order: Order }>()

const provider = ref<PaymentProviderId | null>(null)
const providers = usePaymentProviders(() => props.order.total.amount)
const available = computed(() => providers.data.value ?? [])
const chosen = computed(() => available.value.find((item) => item.id === provider.value) ?? null)
const start = useStartPayment()

function pay() {
  if (!chosen.value || start.isPending.value) return
  stashForPaymentRedirect(props.order.id, '')
  start.mutate({ orderId: props.order.id, provider: chosen.value.id })
}
</script>

<template>
  <section
    v-if="providers.isPending.value || available.length"
    class="info-card ops-panel shop-pay-now"
    aria-labelledby="shop-pay-now-title"
  >
    <h2 id="shop-pay-now-title">Complete your payment</h2>
    <p class="settings-note">
      This order hasn’t been paid yet. Pay {{ formatMoney(props.order.total) }} to confirm it. We
      keep unpaid orders for 30 days.
    </p>
    <PaymentPicker
      v-model="provider"
      :available="available"
      :loading="providers.isPending.value"
      :currency="props.order.total.currency"
    />
    <p v-if="start.error.value" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
      <span>{{ errorMessage(start.error.value, 'We couldn’t start the payment.') }}</span>
    </p>
    <Button
      class="kedak-action shop-pay-button"
      :label="chosen ? `Pay with ${chosen.name || providerName(chosen.id)}` : 'Pay now'"
      icon="pi pi-lock"
      :loading="start.isPending.value || start.isSuccess.value"
      :disabled="!chosen || start.isPending.value || start.isSuccess.value"
      @click="pay"
    />
  </section>
</template>
