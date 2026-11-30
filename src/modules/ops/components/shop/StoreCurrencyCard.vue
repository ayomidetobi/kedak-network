<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Select from 'primevue/select'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../../components/ActionButton.vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { errorMessage } from '../../../../services/errors'
import { confirmAction, formatDateTime } from '../../../../utils/format'
import { useSetStoreCurrency, useStoreCurrency } from '../../queries/shop'

/**
 * Store currency (Ops → Shop → Products). One currency for the Kedak shop and the card conversion
 * storefront, and for new orders. Admins change it; ops see it. Prices are not converted.
 */
const NAMES: Record<string, string> = {
  USD: 'US dollar',
  EUR: 'Euro',
  GBP: 'British pound',
  NGN: 'Nigerian naira',
  GHS: 'Ghanaian cedi',
  KES: 'Kenyan shilling',
  ZAR: 'South African rand',
}

const toast = useToast()
const query = useStoreCurrency()
const save = useSetStoreCurrency()
const data = computed(() => query.data.value ?? null)
const choice = ref('')
watch(
  () => data.value?.currency,
  (value) => (choice.value = value ?? ''),
  { immediate: true },
)
const options = computed(() =>
  (data.value?.supported ?? []).map((code) => ({
    value: code,
    label: NAMES[code] ? `${code} · ${NAMES[code]}` : code,
  })),
)
const error = ref('')

async function submit() {
  if (!data.value || choice.value === data.value.currency) return
  const ok = confirmAction(
    `Change the store currency from ${data.value.currency} to ${choice.value}?\n\n` +
      'Prices are NOT converted: every product and card finish keeps its number in the new ' +
      'currency, so review prices straight after. It also applies to the card conversion shop. ' +
      'Orders already placed keep their currency.',
  )
  if (!ok) {
    choice.value = data.value.currency
    return
  }
  error.value = ''
  try {
    await save.mutateAsync(choice.value)
    toast.add({
      severity: 'success',
      summary: `Store currency is now ${choice.value}`,
      detail: 'Review your prices.',
      life: 4000,
    })
  } catch (err) {
    error.value = errorMessage(err, 'The currency couldn’t be changed.')
  }
}
</script>

<template>
  <section class="info-card ops-panel ops-shop-currency" aria-labelledby="ops-shop-currency-title">
    <div class="ops-panel-head">
      <h2 id="ops-shop-currency-title">Store currency</h2>
    </div>
    <p class="settings-note">
      <i class="pi pi-info-circle" aria-hidden="true"></i>
      <span
        >Used for every price in the shop (and the card conversion shop) and for new orders.
        Changing it doesn’t convert prices.</span
      >
    </p>
    <p v-if="query.isError.value" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i
      ><span>{{ errorMessage(query.error.value, 'The currency couldn’t load.') }}</span>
    </p>
    <div v-else-if="!data" class="ops-shop-currency-row">
      <strong><SkeletonText width="9rem" /></strong>
    </div>
    <form
      v-else-if="data.canEdit"
      class="ops-shop-currency-row"
      novalidate
      @submit.prevent="submit"
    >
      <Select
        v-model="choice"
        class="kedak-select ops-shop-currency-select"
        :options="options"
        option-label="label"
        option-value="value"
        aria-label="Store currency"
      />
      <ActionButton
        kind="save"
        type="submit"
        label="Change currency"
        :loading="save.isPending.value"
        :disabled="choice === data.currency"
      />
    </form>
    <div v-else class="ops-shop-currency-row">
      <strong>{{ options.find((o) => o.value === data?.currency)?.label ?? data.currency }}</strong>
      <small>Only an administrator can change it.</small>
    </div>
    <p v-if="data?.updatedAt" class="ops-panel-meta">
      Store settings last changed {{ formatDateTime(data.updatedAt) }}
    </p>
    <p v-if="error" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ error }}</span>
    </p>
  </section>
</template>
