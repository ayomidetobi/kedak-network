<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import Dialog from 'primevue/dialog'
import FloatLabel from 'primevue/floatlabel'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import ActionButton from '../../../components/ActionButton.vue'
import { errorMessage, fieldError } from '../../../services/errors'
import { useCancelOrder } from '../queries'
import { newIdempotencyKey } from '../services/orders'
import { CANCEL_REASONS, REASON_NEEDING_DETAILS, type CancelReason, type Order } from '../types'
import { formatMoney } from '../utils'

/**
 * Cancel a confirmed shop order: a reason (details when "Something else"), then
 * POST /orders/{id}/cancellation with an Idempotency-Key. The API decides eligibility.
 */
const props = defineProps<{ order: Order }>()
const emit = defineEmits<{ cancelled: [order: Order] }>()
const visible = defineModel<boolean>('visible', { default: false })

const id = useId()
const reason = ref<CancelReason | null>(null)
const details = ref('')
const error = ref('')
let idempotencyKey = newIdempotencyKey()
const cancel = useCancelOrder(() => props.order.id)
const needsDetails = computed(() => reason.value === REASON_NEEDING_DETAILS)
const paid = computed(() => props.order.payment.status === 'paid')
const options = CANCEL_REASONS.map((value) => ({ value, label: value }))

watch(visible, (open) => {
  if (!open) return
  reason.value = null
  details.value = ''
  error.value = ''
  cancel.reset()
  idempotencyKey = newIdempotencyKey()
})

async function submit() {
  if (cancel.isPending.value) return
  error.value = ''
  if (!reason.value) {
    error.value = 'Choose a reason.'
    return
  }
  if (needsDetails.value && details.value.trim().length < 3) {
    error.value = 'Tell us a little more (at least 3 characters).'
    return
  }
  try {
    const updated = await cancel.mutateAsync({
      reason: reason.value,
      details: details.value.trim().slice(0, 500),
      idempotencyKey,
    })
    visible.value = false
    emit('cancelled', updated)
  } catch (cause) {
    error.value =
      fieldError(cause, 'details') ||
      fieldError(cause, 'reason') ||
      errorMessage(cause, 'The order couldn’t be cancelled. Please try again.')
  }
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Cancel this order?"
    class="profiles-dialog ops-confirm-dialog"
    :style="{ width: 'min(480px, calc(100vw - 32px))' }"
    :draggable="false"
  >
    <form class="profiles-dialog-form" novalidate @submit.prevent="submit">
      <p class="ops-confirm-copy">
        <template v-if="paid"
          >You’ll get a full refund of {{ formatMoney(props.order.total) }} to your original payment
          method.</template
        >
        <template v-else>No payment has been taken, so there’s nothing to refund.</template>
        The order can’t be restarted; you can place a new one any time.
      </p>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <Select
            v-model="reason"
            :input-id="`${id}-reason`"
            :options="options"
            option-label="label"
            option-value="value"
            class="kedak-select"
          />
          <label :for="`${id}-reason`">Reason</label>
        </FloatLabel>
      </div>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <Textarea :id="`${id}-details`" v-model="details" rows="2" auto-resize maxlength="500" />
          <label :for="`${id}-details`">Details{{ needsDetails ? '' : ' (optional)' }}</label>
        </FloatLabel>
      </div>
      <p v-if="error" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ error }}</span>
      </p>
      <div class="profiles-dialog-actions">
        <ActionButton
          kind="delete"
          type="submit"
          icon="pi pi-times-circle"
          label="Cancel order"
          :loading="cancel.isPending.value"
        />
        <button type="button" class="settings-link" @click="visible = false">Keep my order</button>
      </div>
    </form>
  </Dialog>
</template>
