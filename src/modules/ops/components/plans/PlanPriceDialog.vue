<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import { errorMessage, fieldError } from '../../../../services/errors'
import { formatMoney, parseMoneyInput } from '../../format'
import { MAX_PLAN_PRICE, MAX_YEARLY_DISCOUNT, yearlyPrices } from '../../services/plans'
import type { OpsPlan } from '../../types'

/**
 * Admin: a paid plan's monthly price (euros, two decimals) and the yearly discount every paid
 * plan shares (0–50%), with the resulting prices shown live. Emits `confirm` with the new
 * values (minor units / percent); the page asks for confirmation and saves.
 */
const props = withDefaults(
  defineProps<{ plan: OpsPlan; discount: number; loading?: boolean; error?: unknown }>(),
  { loading: false, error: undefined },
)
const emit = defineEmits<{ confirm: [input: { monthly: number; discount: number }] }>()
const visible = defineModel<boolean>('visible', { default: false })

const id = useId()
const price = ref('')
const percent = ref('')
const local = ref<Record<string, string>>({})
// Fill from the plan each time it opens (immediate: the page mounts the dialog already open).
watch(
  visible,
  (open) => {
    if (!open) return
    price.value = (props.plan.monthly.amount / 100).toFixed(2)
    percent.value = String(props.discount)
    local.value = {}
  },
  { immediate: true },
)

// Typing clears that field's old message.
watch(price, () => delete local.value.monthlyPrice)
watch(percent, () => delete local.value.yearlyDiscountPercent)

const seat = computed(() => (props.plan.perMember ? ' per seat' : ''))
const unit = computed(() => (props.plan.perMember ? 'per seat / month' : '/ month'))

function parsePercent(text: string): number | null {
  const clean = text.trim().replace(/%$/, '').trim()
  return /^\d{1,3}$/.test(clean) ? Number(clean) : null
}

/** Live preview: null when an input isn't valid yet. */
const preview = computed(() => {
  const monthly = parseMoneyInput(price.value)
  const discount = parsePercent(percent.value)
  if (monthly === null || monthly <= 0 || monthly > MAX_PLAN_PRICE) return null
  if (discount === null || discount > MAX_YEARLY_DISCOUNT) return null
  const yearly = yearlyPrices(monthly, discount)
  const eur = (amount: number) => formatMoney({ amount, currency: props.plan.monthly.currency })
  return {
    monthly: eur(monthly),
    perMonth: eur(yearly.perMonth),
    perYear: eur(yearly.perYear),
    discount,
  }
})

const err = (field: string) => local.value[field] || fieldError(props.error, field)
const formError = computed(() =>
  props.error &&
  !fieldError(props.error, 'monthlyPrice') &&
  !fieldError(props.error, 'yearlyDiscountPercent')
    ? errorMessage(props.error)
    : '',
)

function submit() {
  local.value = {}
  const monthly = parseMoneyInput(price.value)
  const discount = parsePercent(percent.value)
  if (monthly === null) local.value.monthlyPrice = 'Enter a price in euros, like 8 or 8.50.'
  else if (monthly <= 0) local.value.monthlyPrice = 'Enter a price above €0.'
  else if (monthly > MAX_PLAN_PRICE) local.value.monthlyPrice = 'At most €999.99 per month.'
  if (discount === null || discount > MAX_YEARLY_DISCOUNT)
    local.value.yearlyDiscountPercent = `Enter a whole number from 0 to ${MAX_YEARLY_DISCOUNT}.`
  if (Object.keys(local.value).length || props.loading) return
  emit('confirm', { monthly: monthly!, discount: discount! })
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="`Edit ${props.plan.name} prices`"
    class="profiles-dialog ops-plan-dialog"
    :style="{ width: 'min(480px, calc(100vw - 32px))' }"
    :draggable="false"
  >
    <form class="profiles-dialog-form" novalidate @submit.prevent="submit">
      <div class="ops-plan-dialog-fields">
        <div class="people-field">
          <FloatLabel class="checkout-float-label" variant="in">
            <InputText
              :id="`${id}-price`"
              v-model="price"
              inputmode="decimal"
              autocomplete="off"
              :invalid="Boolean(err('monthlyPrice'))"
            />
            <label :for="`${id}-price`">Monthly price (€{{ seat }})</label>
          </FloatLabel>
          <small v-if="err('monthlyPrice')" class="ops-field-error" role="alert">{{
            err('monthlyPrice')
          }}</small>
        </div>
        <div class="people-field">
          <FloatLabel class="checkout-float-label" variant="in">
            <InputText
              :id="`${id}-discount`"
              v-model="percent"
              inputmode="numeric"
              autocomplete="off"
              :invalid="Boolean(err('yearlyDiscountPercent'))"
            />
            <label :for="`${id}-discount`">Yearly discount (%)</label>
          </FloatLabel>
          <small v-if="err('yearlyDiscountPercent')" class="ops-field-error" role="alert">{{
            err('yearlyDiscountPercent')
          }}</small>
        </div>
      </div>

      <dl class="ops-plan-preview" aria-live="polite">
        <div>
          <dt>Monthly</dt>
          <dd>
            <span class="ops-price"
              ><strong>{{ preview?.monthly ?? '—' }}</strong> <small>{{ unit }}</small></span
            >
          </dd>
        </div>
        <div>
          <dt>
            Yearly
            <span v-if="preview?.discount" class="ops-plan-save">save {{ preview.discount }}%</span>
          </dt>
          <dd>
            <span class="ops-price"
              ><strong>{{ preview?.perMonth ?? '—' }}</strong> <small>{{ unit }}</small></span
            >
            <small class="ops-plan-billed"
              >{{ preview ? `${preview.perYear}${seat} billed yearly` : 'Check the values' }}
            </small>
          </dd>
        </div>
      </dl>

      <p class="settings-note ops-plan-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>
          The yearly discount applies to every paid plan. Existing subscribers keep their current
          price until they renew or change plan; new checkouts use the new price.
        </span>
      </p>
      <p v-if="formError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
      </p>
      <div class="profiles-dialog-actions">
        <Button
          type="submit"
          class="kedak-action"
          icon="pi pi-check"
          label="Save prices"
          :loading="props.loading"
        />
        <button type="button" class="settings-link" @click="visible = false">Cancel</button>
      </div>
    </form>
  </Dialog>
</template>
