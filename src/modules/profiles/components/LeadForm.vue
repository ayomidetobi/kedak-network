<script setup lang="ts">
import { reactive, useId } from 'vue'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import { errorMessage, fieldError, ServiceError } from '../../../services/errors'
import type { LeadCaptureSettings, LeadSubmission } from '../../../types/network'

/**
 * The visitor's "exchange contact" form: name and email always, plus the optional fields the
 * owner turned on. `preview` renders it read-only (editor). Errors come from the service
 * (field messages via fieldError).
 */
const props = withDefaults(
  defineProps<{
    settings: LeadCaptureSettings
    ownerName: string
    preview?: boolean
    submitting?: boolean
    error?: unknown
  }>(),
  { preview: false, submitting: false, error: undefined },
)
const emit = defineEmits<{ submit: [submission: LeadSubmission] }>()

const id = useId()
const form = reactive<Required<LeadSubmission>>({
  fullName: '',
  email: '',
  phone: '',
  company: '',
  jobTitle: '',
  message: '',
})

function submit() {
  if (props.preview) return
  const submission: LeadSubmission = { fullName: form.fullName, email: form.email }
  if (props.settings.fields.phone) submission.phone = form.phone
  if (props.settings.fields.company) submission.company = form.company
  if (props.settings.fields.jobTitle) submission.jobTitle = form.jobTitle
  if (props.settings.fields.message) submission.message = form.message
  emit('submit', submission)
}

function err(field: string) {
  return fieldError(props.error, field)
}
const firstName = (name: string) => name.split(' ')[0] || name
</script>

<template>
  <form
    class="profiles-lead-form"
    novalidate
    :aria-label="props.settings.headline"
    @submit.prevent="submit"
  >
    <div class="profiles-lead-head">
      <strong>{{ props.settings.headline || 'Let’s stay in touch' }}</strong>
      <small
        >Share your details with {{ firstName(props.ownerName) }}. They’ll get them straight
        away.</small
      >
    </div>
    <fieldset class="profiles-lead-fields" :disabled="props.preview || props.submitting">
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="`${id}-name`"
            v-model="form.fullName"
            autocomplete="name"
            :invalid="Boolean(err('fullName'))"
          />
          <label :for="`${id}-name`">Your name</label>
        </FloatLabel>
        <small v-if="err('fullName')" class="ops-field-error" role="alert">{{
          err('fullName')
        }}</small>
      </div>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="`${id}-email`"
            v-model="form.email"
            type="email"
            autocomplete="email"
            :invalid="Boolean(err('email'))"
          />
          <label :for="`${id}-email`">Email</label>
        </FloatLabel>
        <small v-if="err('email')" class="ops-field-error" role="alert">{{ err('email') }}</small>
      </div>
      <div v-if="props.settings.fields.phone" class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="`${id}-phone`"
            v-model="form.phone"
            type="tel"
            autocomplete="tel"
            :invalid="Boolean(err('phone'))"
          />
          <label :for="`${id}-phone`">Phone (optional)</label>
        </FloatLabel>
        <small v-if="err('phone')" class="ops-field-error" role="alert">{{ err('phone') }}</small>
      </div>
      <div v-if="props.settings.fields.company" class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText :id="`${id}-company`" v-model="form.company" autocomplete="organization" />
          <label :for="`${id}-company`">Company (optional)</label>
        </FloatLabel>
      </div>
      <div v-if="props.settings.fields.jobTitle" class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="`${id}-title`"
            v-model="form.jobTitle"
            autocomplete="organization-title"
          />
          <label :for="`${id}-title`">Job title (optional)</label>
        </FloatLabel>
      </div>
      <div v-if="props.settings.fields.message" class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <Textarea
            :id="`${id}-message`"
            v-model="form.message"
            rows="3"
            auto-resize
            :invalid="Boolean(err('message'))"
          />
          <label :for="`${id}-message`">Message (optional)</label>
        </FloatLabel>
        <small v-if="err('message')" class="ops-field-error" role="alert">{{
          err('message')
        }}</small>
      </div>
    </fieldset>
    <p
      v-if="
        props.error &&
        !(props.error instanceof ServiceError && Object.keys(props.error.fields).length)
      "
      class="upload-error"
      role="alert"
    >
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i
      ><span>{{ errorMessage(props.error) }}</span>
    </p>
    <Button
      type="submit"
      class="kedak-action profiles-lead-submit"
      icon="pi pi-send"
      label="Share my details"
      :loading="props.submitting"
      :disabled="props.preview"
    />
    <small class="profiles-lead-privacy">
      <i class="pi pi-lock" aria-hidden="true"></i> Only {{ firstName(props.ownerName) }} sees what
      you share.
      <RouterLink :to="{ name: 'legal', params: { page: 'privacy' } }" target="_blank"
        >Privacy policy</RouterLink
      >
    </small>
  </form>
</template>
