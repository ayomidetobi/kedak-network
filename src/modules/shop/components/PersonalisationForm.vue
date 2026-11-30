<script setup lang="ts">
import { ref, useId } from 'vue'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import ActionButton from '../../../components/ActionButton.vue'
import { errorMessage } from '../../../services/errors'
import { formatBytes } from '../../../utils/format'
import {
  NAME_MAX,
  PROFILE_FIELD_MAX,
  PROFILE_URL_MAX,
  type PersonalisationDraft,
} from '../personalisation'
import { useUploadLogo } from '../queries'
import { LOGO_MAX_BYTES, LOGO_TYPES } from '../services/checkout'
import type { PersonalisationType } from '../types'

/**
 * The personalisation fields for a product's type:
 *   name-logo  name (≤ 22, printed/engraved) and/or a logo (POST /uploads/artwork)
 *   profile    full name (required), job title, company, profile link
 *   none       nothing (not rendered)
 * Validation lives in personalisation.ts; `errors` comes from the page.
 */
const props = withDefaults(
  defineProps<{ type: PersonalisationType; errors?: Record<string, string>; disabled?: boolean }>(),
  { errors: () => ({}), disabled: false },
)
const draft = defineModel<PersonalisationDraft>({ required: true })

const id = useId()
const input = ref<HTMLInputElement | null>(null)
const upload = useUploadLogo()
const uploadError = ref('')

async function onFile(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  target.value = ''
  if (!file) return
  uploadError.value = ''
  if (!LOGO_TYPES.includes(file.type)) {
    uploadError.value = 'Use a PNG, JPEG or WebP image.'
    return
  }
  if (file.size > LOGO_MAX_BYTES) {
    uploadError.value = `That file is ${formatBytes(file.size)}. The limit is 5 MB.`
    return
  }
  try {
    draft.value = { ...draft.value, logo: await upload.mutateAsync(file) }
  } catch (error) {
    uploadError.value = errorMessage(error, 'The logo couldn’t upload. Please try again.')
  }
}
</script>

<template>
  <fieldset v-if="props.type !== 'none'" class="shop-personalise" :disabled="props.disabled">
    <legend class="shop-personalise-title">
      {{ props.type === 'profile' ? 'Your details on the card' : 'Personalise it' }}
    </legend>

    <template v-if="props.type === 'name-logo'">
      <p class="settings-note shop-personalise-note">
        Add a name, a logo or both. We print exactly what you enter.
      </p>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="`${id}-name`"
            v-model="draft.name"
            :maxlength="NAME_MAX"
            autocomplete="name"
            :invalid="Boolean(props.errors.name)"
          />
          <label :for="`${id}-name`">Name (optional, up to {{ NAME_MAX }} characters)</label>
        </FloatLabel>
        <small v-if="props.errors.name" class="ops-field-error">{{ props.errors.name }}</small>
      </div>

      <div class="shop-logo-field">
        <span :id="`${id}-logo-label`" class="people-label">Logo (optional)</span>
        <div class="shop-logo-row">
          <span class="shop-logo-preview" :class="{ 'is-empty': !draft.logo }">
            <img v-if="draft.logo" :src="draft.logo.url" :alt="`${draft.logo.name} preview`" />
            <i v-else class="pi pi-image" aria-hidden="true"></i>
          </span>
          <div class="shop-logo-actions">
            <input
              :id="`${id}-logo`"
              ref="input"
              type="file"
              :accept="LOGO_TYPES.join(',')"
              class="visually-hidden"
              :aria-labelledby="`${id}-logo-label`"
              tabindex="-1"
              @change="onFile"
            />
            <Button
              type="button"
              class="kedak-outline-action shop-logo-button"
              severity="secondary"
              outlined
              :icon="draft.logo ? 'pi pi-refresh' : 'pi pi-upload'"
              :label="draft.logo ? 'Replace logo' : 'Upload logo'"
              :loading="upload.isPending.value"
              :disabled="props.disabled"
              @click="input?.click()"
            />
            <ActionButton
              v-if="draft.logo"
              kind="delete"
              label="Remove"
              compact
              class="person-danger-soft"
              :disabled="upload.isPending.value || props.disabled"
              @click="draft = { ...draft, logo: null }"
            />
          </div>
        </div>
        <small class="profiles-hint"
          >PNG, JPEG or WebP, up to 5 MB. A transparent PNG works best.</small
        >
        <p v-if="uploadError" class="upload-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ uploadError }}</span>
        </p>
      </div>
    </template>

    <template v-else-if="props.type === 'profile'">
      <div class="shop-fields-grid">
        <div class="people-field">
          <FloatLabel class="checkout-float-label" variant="in">
            <InputText
              :id="`${id}-full-name`"
              v-model="draft.fullName"
              :maxlength="PROFILE_FIELD_MAX"
              autocomplete="name"
              :invalid="Boolean(props.errors.fullName)"
            />
            <label :for="`${id}-full-name`">Full name</label>
          </FloatLabel>
          <small v-if="props.errors.fullName" class="ops-field-error">{{
            props.errors.fullName
          }}</small>
        </div>
        <div class="people-field">
          <FloatLabel class="checkout-float-label" variant="in">
            <InputText
              :id="`${id}-job`"
              v-model="draft.jobTitle"
              :maxlength="PROFILE_FIELD_MAX"
              autocomplete="organization-title"
              :invalid="Boolean(props.errors.jobTitle)"
            />
            <label :for="`${id}-job`">Job title (optional)</label>
          </FloatLabel>
          <small v-if="props.errors.jobTitle" class="ops-field-error">{{
            props.errors.jobTitle
          }}</small>
        </div>
        <div class="people-field">
          <FloatLabel class="checkout-float-label" variant="in">
            <InputText
              :id="`${id}-company`"
              v-model="draft.company"
              :maxlength="PROFILE_FIELD_MAX"
              autocomplete="organization"
              :invalid="Boolean(props.errors.company)"
            />
            <label :for="`${id}-company`">Company (optional)</label>
          </FloatLabel>
          <small v-if="props.errors.company" class="ops-field-error">{{
            props.errors.company
          }}</small>
        </div>
        <div class="people-field">
          <FloatLabel class="checkout-float-label" variant="in">
            <InputText
              :id="`${id}-url`"
              v-model="draft.profileUrl"
              type="url"
              inputmode="url"
              :maxlength="PROFILE_URL_MAX"
              :invalid="Boolean(props.errors.profileUrl)"
            />
            <label :for="`${id}-url`">Profile link (optional)</label>
          </FloatLabel>
          <small v-if="props.errors.profileUrl" class="ops-field-error">{{
            props.errors.profileUrl
          }}</small>
        </div>
      </div>
    </template>

    <p v-if="props.errors.form" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i
      ><span>{{ props.errors.form }}</span>
    </p>
  </fieldset>
</template>
