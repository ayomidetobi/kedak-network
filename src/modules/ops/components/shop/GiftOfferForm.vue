<script setup lang="ts">
import { computed, reactive, ref, useId, watch } from 'vue'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import ToggleSwitch from 'primevue/toggleswitch'
import ActionButton from '../../../../components/ActionButton.vue'
import { errorMessage, ServiceError } from '../../../../services/errors'
import { parseMoneyInput } from '../../format'
import {
  GIFT_OFFER_ERROR_COPY,
  GIFT_OFFER_LIMITS,
  type GiftOfferInput,
  type GiftOfferPlan,
  type StaffGiftOffer,
} from '../../services/gifting'

/**
 * Add or edit a gift subscription offer (admins), inline in the Gift subscriptions card. Plan,
 * months (1–36), price in the store currency (Team: per seat), Team seat range (2–50 by
 * default), display order and Active. An offer can't be active without a price (also 422
 * `/isActive` price_required from the API). Emits `save` with the input; the parent saves and
 * passes any error back through `error`.
 */
const props = withDefaults(
  defineProps<{
    offer?: StaffGiftOffer | null
    currency: string
    saving?: boolean
    error?: unknown
  }>(),
  { offer: null, saving: false, error: undefined },
)
const emit = defineEmits<{ save: [input: GiftOfferInput]; cancel: [] }>()
const uid = useId()

const PLANS: { value: GiftOfferPlan; label: string }[] = [
  { value: 'pro', label: 'Pro' },
  { value: 'team', label: 'Team' },
]

function majorUnits(amount: number): string {
  if (!amount) return ''
  const value = amount / 100
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}

const form = reactive({
  plan: props.offer?.plan ?? ('pro' as GiftOfferPlan),
  months: props.offer ? String(props.offer.months) : '',
  price: majorUnits(props.offer?.priceAmount ?? 0),
  minSeats: String(props.offer?.minSeats ?? GIFT_OFFER_LIMITS.seats.min),
  maxSeats: String(props.offer?.maxSeats ?? GIFT_OFFER_LIMITS.seats.max),
  displayOrder: String(props.offer?.displayOrder ?? 0),
  isActive: props.offer?.isActive ?? false,
})
const isTeam = computed(() => form.plan === 'team')
const errors = ref<Record<string, string>>({})

const whole = (value: string) => (/^\d+$/.test(value.trim()) ? Number(value.trim()) : null)

function validate(): { errors: Record<string, string>; input: GiftOfferInput | null } {
  const next: Record<string, string> = {}
  const months = whole(form.months)
  const { min, max } = GIFT_OFFER_LIMITS.months
  if (months === null || months < min || months > max)
    next.months = `A whole number of months from ${min} to ${max}.`
  const priceText = form.price.trim()
  const price = priceText ? parseMoneyInput(priceText) : 0
  if (price === null) next.priceAmount = 'Enter an amount like 49 or 49.50.'
  if (form.isActive && !price) next.isActive = 'Set a price before activating this offer.'
  let minSeats: number | null = null
  let maxSeats: number | null = null
  if (isTeam.value) {
    minSeats = whole(form.minSeats)
    maxSeats = whole(form.maxSeats)
    if (minSeats === null || minSeats < 1) next.minSeats = 'At least 1 seat.'
    if (maxSeats === null || maxSeats < 1) next.maxSeats = 'At least 1 seat.'
    else if (minSeats !== null && maxSeats < minSeats)
      next.maxSeats = 'At least the minimum number of seats.'
  }
  const order = whole(form.displayOrder)
  if (order === null) next.displayOrder = 'A whole number (0 shows first).'
  if (Object.keys(next).length) return { errors: next, input: null }
  return {
    errors: next,
    input: {
      plan: form.plan,
      months: months!,
      priceAmount: price ?? 0,
      minSeats: isTeam.value ? minSeats : null,
      maxSeats: isTeam.value ? maxSeats : null,
      isActive: form.isActive,
      displayOrder: order!,
    },
  }
}

watch(form, () => {
  if (Object.keys(errors.value).length) errors.value = validate().errors
})

function submit() {
  const result = validate()
  errors.value = result.errors
  if (result.input) emit('save', result.input)
}

/** API errors: field messages by pointer, the rest as a form error. */
const FIELD_KEYS = [
  'plan',
  'months',
  'priceAmount',
  'minSeats',
  'maxSeats',
  'displayOrder',
  'isActive',
]
const serverFields = computed<Record<string, string>>(() => {
  const error = props.error
  if (!(error instanceof ServiceError)) return {}
  return Object.fromEntries(
    Object.entries(error.fields).filter(([key]) => FIELD_KEYS.includes(key)),
  )
})
const formError = computed(() => {
  if (!props.error || Object.keys(serverFields.value).length) return ''
  const code = props.error instanceof ServiceError ? props.error.code : ''
  return GIFT_OFFER_ERROR_COPY[code] ?? errorMessage(props.error, 'The offer couldn’t be saved.')
})
const fieldMessage = (key: string) => errors.value[key] || serverFields.value[key] || ''

const priceLabel = computed(() =>
  isTeam.value ? `Price per seat (${props.currency})` : `Price (${props.currency})`,
)
</script>

<template>
  <form class="ops-gift-offer-form" novalidate @submit.prevent="submit">
    <h3 class="ops-gift-offer-form-title">
      {{ props.offer ? 'Edit offer' : 'New offer' }}
    </h3>
    <div class="ops-gift-offer-fields">
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <Select
            v-model="form.plan"
            :input-id="`${uid}-plan`"
            :options="PLANS"
            option-label="label"
            option-value="value"
            class="kedak-select"
            :disabled="Boolean(props.offer?.orderCount)"
            :invalid="Boolean(fieldMessage('plan'))"
          />
          <label :for="`${uid}-plan`">Plan</label>
        </FloatLabel>
        <small v-if="fieldMessage('plan')" class="ops-field-error">{{
          fieldMessage('plan')
        }}</small>
      </div>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="`${uid}-months`"
            v-model="form.months"
            inputmode="numeric"
            maxlength="2"
            :disabled="Boolean(props.offer?.orderCount)"
            :invalid="Boolean(fieldMessage('months'))"
          />
          <label :for="`${uid}-months`">Months</label>
        </FloatLabel>
        <small v-if="fieldMessage('months')" class="ops-field-error">{{
          fieldMessage('months')
        }}</small>
      </div>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="`${uid}-price`"
            v-model="form.price"
            inputmode="decimal"
            maxlength="12"
            :invalid="Boolean(fieldMessage('priceAmount'))"
          />
          <label :for="`${uid}-price`">{{ priceLabel }}</label>
        </FloatLabel>
        <small v-if="fieldMessage('priceAmount')" class="ops-field-error">{{
          fieldMessage('priceAmount')
        }}</small>
        <small v-else class="ops-field-hint">{{
          isTeam ? 'The buyer pays this for each seat.' : 'One payment for the whole period.'
        }}</small>
      </div>
      <template v-if="isTeam">
        <div class="people-field">
          <FloatLabel class="checkout-float-label" variant="in">
            <InputText
              :id="`${uid}-min`"
              v-model="form.minSeats"
              inputmode="numeric"
              maxlength="3"
              :invalid="Boolean(fieldMessage('minSeats'))"
            />
            <label :for="`${uid}-min`">Fewest seats</label>
          </FloatLabel>
          <small v-if="fieldMessage('minSeats')" class="ops-field-error">{{
            fieldMessage('minSeats')
          }}</small>
        </div>
        <div class="people-field">
          <FloatLabel class="checkout-float-label" variant="in">
            <InputText
              :id="`${uid}-max`"
              v-model="form.maxSeats"
              inputmode="numeric"
              maxlength="3"
              :invalid="Boolean(fieldMessage('maxSeats'))"
            />
            <label :for="`${uid}-max`">Most seats</label>
          </FloatLabel>
          <small v-if="fieldMessage('maxSeats')" class="ops-field-error">{{
            fieldMessage('maxSeats')
          }}</small>
        </div>
      </template>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="`${uid}-order`"
            v-model="form.displayOrder"
            inputmode="numeric"
            maxlength="4"
            :invalid="Boolean(fieldMessage('displayOrder'))"
          />
          <label :for="`${uid}-order`">Display order</label>
        </FloatLabel>
        <small v-if="fieldMessage('displayOrder')" class="ops-field-error">{{
          fieldMessage('displayOrder')
        }}</small>
      </div>
    </div>
    <div class="ops-gifting-toggle">
      <ToggleSwitch v-model="form.isActive" :input-id="`${uid}-active`" />
      <label :for="`${uid}-active`">
        <strong>Active</strong>
        <small>On sale on the Gift page. Needs a price.</small>
      </label>
    </div>
    <small v-if="fieldMessage('isActive')" class="ops-field-error">{{
      fieldMessage('isActive')
    }}</small>
    <p v-if="props.offer?.orderCount" class="settings-note">
      <i class="pi pi-info-circle" aria-hidden="true"></i>
      <span>Plan and months are locked: this offer has been ordered.</span>
    </p>
    <p v-if="formError" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
    </p>
    <div class="ops-form-actions">
      <ActionButton
        kind="save"
        type="submit"
        :label="props.offer ? 'Save offer' : 'Add offer'"
        :loading="props.saving"
      />
      <ActionButton kind="cancel" type="button" :disabled="props.saving" @click="emit('cancel')" />
    </div>
  </form>
</template>
