<script setup lang="ts">
import { ref, watch } from 'vue'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import { useToast } from 'primevue/usetoast'
import { useRegisterCard } from '../../../queries/sharing'
import {
  MAX_CARD_LABEL,
  normaliseSerial,
  validateCardLabel,
  validateSerial,
} from '../../../services/cards'
import { errorMessage, fieldError } from '../../../services/errors'
import type { NfcCard, Profile } from '../../../types/network'
import ProfilePicker from './ProfilePicker.vue'

/** Register a card by the serial printed on its back, name it and choose the profile it opens. */
const props = withDefaults(defineProps<{ profiles: Profile[]; loading?: boolean }>(), {
  loading: false,
})
const emit = defineEmits<{ registered: [card: NfcCard] }>()
const toast = useToast()
const register = useRegisterCard()

const serial = ref('')
const label = ref('')
const profileId = ref<string | null>(null)
const errors = ref<{ serial?: string; label?: string; form?: string }>({})

watch(
  () => props.profiles,
  (list) => {
    if (profileId.value === null && list.length) profileId.value = list[0]!.id
  },
  { immediate: true },
)

function validate(): boolean {
  errors.value = {
    serial: validateSerial(serial.value) || undefined,
    label: validateCardLabel(label.value) || undefined,
  }
  return !errors.value.serial && !errors.value.label
}

async function submit() {
  if (!validate()) return
  try {
    const card = await register.mutateAsync({
      serial: normaliseSerial(serial.value),
      label: label.value,
      profileId: profileId.value,
    })
    toast.add({ severity: 'success', summary: 'Card registered', detail: card.serial, life: 2400 })
    serial.value = ''
    label.value = ''
    errors.value = {}
    emit('registered', card)
  } catch (error) {
    errors.value = {
      serial: fieldError(error, 'serial') || undefined,
      label: fieldError(error, 'label') || undefined,
      form:
        fieldError(error, 'serial') || fieldError(error, 'label') ? undefined : errorMessage(error),
    }
  }
}
</script>

<template>
  <form class="sharing-form" novalidate @submit.prevent="submit">
    <div class="people-field">
      <FloatLabel class="checkout-float-label" variant="in">
        <InputText
          id="card-serial"
          v-model="serial"
          :invalid="Boolean(errors.serial)"
          autocomplete="off"
          spellcheck="false"
          maxlength="16"
          aria-describedby="card-serial-help"
          @blur="serial && (serial = normaliseSerial(serial))"
        />
        <label for="card-serial">Serial number</label>
      </FloatLabel>
      <small v-if="errors.serial" class="ops-field-error" role="alert">{{ errors.serial }}</small>
      <small v-else id="card-serial-help" class="sharing-help"
        >On the back of the card, like KD-NFC-048213.</small
      >
    </div>
    <div class="people-field">
      <FloatLabel class="checkout-float-label" variant="in">
        <InputText
          id="card-label"
          v-model="label"
          :invalid="Boolean(errors.label)"
          :maxlength="MAX_CARD_LABEL + 10"
        />
        <label for="card-label">Card name (optional)</label>
      </FloatLabel>
      <small v-if="errors.label" class="ops-field-error" role="alert">{{ errors.label }}</small>
    </div>
    <ProfilePicker
      v-model="profileId"
      :profiles="profiles"
      :loading="loading"
      label="Opens profile"
      input-id="card-profile"
      allow-none
    />
    <p v-if="errors.form" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errors.form }}
    </p>
    <Button
      type="submit"
      class="kedak-action"
      icon="pi pi-plus"
      label="Register card"
      :loading="register.isPending.value"
    />
  </form>
</template>
