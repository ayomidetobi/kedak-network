<script setup lang="ts">
import { computed, ref } from 'vue'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import { errorMessage, ServiceError } from '../../../services/errors'
import { formatDateTime } from '../../../utils/format'
import { useResendGiftEmail } from '../queries'
import { GIFT_ORDER_ERROR_COPY, giftErrorCopy } from '../services/gifting'
import { GIFT_RESEND_LIMIT, type Order } from '../types'
import { resendsLeft } from '../utils'

/**
 * The gift of a digital order (gift subscription): who it's for, the email it went to and when,
 * the message, and "Resend email" with the resends left (paid orders whose code isn't redeemed
 * yet; max 3, 409 resend_limit). Staff (`staff`) see the same facts without the button.
 */
const props = withDefaults(defineProps<{ order: Order; staff?: boolean; titleId?: string }>(), {
  staff: false,
  titleId: 'shop-digital-gift-title',
})
const toast = useToast()
const resend = useResendGiftEmail()
const error = ref('')
/** Set after a 409 resend_limit when the order doesn't say so itself. */
const limitReached = ref(false)

const gift = computed(() => props.order.gift ?? null)
const paid = computed(() => props.order.payment.status === 'paid')
const sentAt = computed(() => props.order.gift?.emailSentAt ?? null)
const sent = computed(
  () => paid.value && (Boolean(sentAt.value) || props.order.status === 'delivered'),
)
const code = computed(() => props.order.giftCodes?.[0] ?? null)
const left = computed(() => (limitReached.value ? 0 : resendsLeft(props.order, GIFT_RESEND_LIMIT)))
const resent = computed(() => props.order.gift?.emailResends ?? 0)
const canResend = computed(
  () =>
    !props.staff &&
    paid.value &&
    Boolean(gift.value?.recipientEmail) &&
    (!code.value || code.value.status === 'issued') &&
    props.order.status !== 'cancelled' &&
    props.order.status !== 'refunded',
)
const leftLabel = computed(() =>
  left.value === 0 ? 'No resends left' : `${left.value} resend${left.value === 1 ? '' : 's'} left`,
)

/** "Sent 3 Dec, 11:02 · resent 2 times (last 3 Dec, 12:00)". */
const sentText = computed(() => {
  const parts = [sentAt.value ? `Sent ${formatDateTime(sentAt.value)}` : 'Sent']
  if (resent.value) parts.push(`resent ${resent.value} time${resent.value === 1 ? '' : 's'}`)
  return parts.join(' · ')
})

async function onResend() {
  error.value = ''
  try {
    await resend.mutateAsync(props.order.id)
    toast.add({
      severity: 'success',
      summary: `Gift email sent again to ${gift.value?.recipientEmail}`,
      life: 2400,
    })
  } catch (err) {
    if (err instanceof ServiceError && err.code === 'resend_limit') limitReached.value = true
    const code = err instanceof ServiceError ? err.code : ''
    error.value =
      GIFT_ORDER_ERROR_COPY[code] ||
      giftErrorCopy(err) ||
      errorMessage(err, 'The email couldn’t be sent. Please try again later.')
  }
}
</script>

<template>
  <section
    v-if="gift"
    class="info-card ops-panel shop-gift-card shop-digital-gift"
    :aria-labelledby="props.titleId"
  >
    <div class="ops-panel-head">
      <h2 :id="props.titleId">Gift</h2>
      <span class="shop-gift-badge"
        ><i class="pi pi-envelope" aria-hidden="true"></i><span>By email</span></span
      >
    </div>
    <dl class="ops-facts shop-gift-facts">
      <div>
        <dt>For</dt>
        <dd>{{ gift.recipientName }}</dd>
      </div>
      <div>
        <dt>Email</dt>
        <dd>
          {{ gift.recipientEmail }}
          <small class="shop-gift-fact-note">
            <template v-if="sent">{{ sentText }}</template>
            <template v-else-if="paid">Sending now.</template>
            <template v-else>Sent as soon as the order is paid.</template>
          </small>
        </dd>
      </div>
    </dl>
    <blockquote v-if="gift.message" class="shop-gift-message">
      <p>{{ gift.message }}</p>
    </blockquote>
    <p v-else class="settings-note">No message.</p>

    <div v-if="canResend" class="shop-gift-resend">
      <ActionButton
        kind="edit"
        icon="pi pi-send"
        label="Resend email"
        full
        :loading="resend.isPending.value"
        :disabled="left === 0"
        @click="onResend"
      />
      <small class="shop-field-hint">{{ leftLabel }}. Check their spam folder first.</small>
    </div>
    <p v-else-if="!props.staff && code?.status === 'redeemed'" class="settings-note">
      <i class="pi pi-check-circle" aria-hidden="true"></i>
      <span>They’ve redeemed it.</span>
    </p>
    <p v-if="error" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ error }}</span>
    </p>
  </section>
</template>
