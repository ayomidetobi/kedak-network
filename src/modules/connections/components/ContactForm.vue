<script setup lang="ts">
import { reactive, watch } from 'vue'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Button from 'primevue/button'
import ActionButton from '../../../components/ActionButton.vue'
import { errorMessage, fieldError } from '../../../services/errors'
import type { Contact, ContactInput, Tag } from '../../../types/network'
import TagPicker from './TagPicker.vue'

/**
 * Add / edit a contact. Validation messages come from the service (ServiceError.fields), so
 * the API's 422 errors will show in the same places.
 */
const props = withDefaults(
  defineProps<{
    contact?: Contact | null
    /** New contact only: details to start from (card scanner). */
    draft?: ContactInput | null
    tags: Tag[]
    tagsLoading?: boolean
    saving?: boolean
    error?: unknown
    submitLabel?: string
  }>(),
  {
    contact: null,
    draft: null,
    tagsLoading: false,
    saving: false,
    error: undefined,
    submitLabel: 'Save contact',
  },
)
const emit = defineEmits<{ submit: [input: ContactInput]; cancel: [] }>()

const form = reactive({
  fullName: '',
  email: '',
  phone: '',
  company: '',
  jobTitle: '',
  website: '',
  location: '',
  tagIds: [] as string[],
  favourite: false,
})

watch(
  () => props.contact,
  (contact) => {
    if (!contact) return
    Object.assign(form, {
      fullName: contact.fullName,
      email: contact.email,
      phone: contact.phone,
      company: contact.company,
      jobTitle: contact.jobTitle,
      website: contact.website,
      location: contact.location,
      tagIds: [...contact.tagIds],
      favourite: contact.favourite,
    })
  },
  { immediate: true },
)

watch(
  () => props.draft,
  (draft) => {
    if (!draft || props.contact) return
    for (const key of [
      'fullName',
      'email',
      'phone',
      'company',
      'jobTitle',
      'website',
      'location',
    ] as const) {
      form[key] = draft[key] ?? ''
    }
  },
  { immediate: true },
)

const fields: {
  key: 'fullName' | 'email' | 'phone' | 'company' | 'jobTitle' | 'website' | 'location'
  label: string
  type?: string
  autocomplete: string
  span?: boolean
}[] = [
  { key: 'fullName', label: 'Full name', autocomplete: 'off', span: true },
  { key: 'email', label: 'Email', type: 'email', autocomplete: 'off' },
  { key: 'phone', label: 'Phone', type: 'tel', autocomplete: 'off' },
  { key: 'company', label: 'Company', autocomplete: 'off' },
  { key: 'jobTitle', label: 'Job title', autocomplete: 'off' },
  { key: 'website', label: 'Website (https://…)', type: 'url', autocomplete: 'off' },
  { key: 'location', label: 'Location', autocomplete: 'off' },
]

function submit() {
  emit('submit', { ...form, tagIds: [...form.tagIds] })
}
</script>

<template>
  <form class="conn-contact-form" novalidate @submit.prevent="submit">
    <section class="info-card ops-panel" aria-labelledby="contact-form-details">
      <h2 id="contact-form-details">Details</h2>
      <div class="conn-form-grid">
        <div
          v-for="field in fields"
          :key="field.key"
          class="people-field"
          :class="{ 'conn-span': field.span }"
        >
          <FloatLabel class="checkout-float-label" variant="in">
            <InputText
              :id="`contact-${field.key}`"
              v-model="form[field.key]"
              :type="field.type ?? 'text'"
              :autocomplete="field.autocomplete"
              :invalid="Boolean(fieldError(props.error, field.key))"
              :aria-describedby="
                fieldError(props.error, field.key) ? `contact-${field.key}-error` : undefined
              "
            />
            <label :for="`contact-${field.key}`">{{ field.label }}</label>
          </FloatLabel>
          <small
            v-if="fieldError(props.error, field.key)"
            :id="`contact-${field.key}-error`"
            class="ops-field-error"
            role="alert"
          >
            {{ fieldError(props.error, field.key) }}
          </small>
        </div>
        <label class="people-check conn-span">
          <input v-model="form.favourite" type="checkbox" />
          <span>
            <strong>Favourite</strong>
            <small>Pin to the favourites filter on your contact list.</small>
          </span>
        </label>
      </div>
    </section>

    <section class="info-card ops-panel" aria-labelledby="contact-form-tags">
      <h2 id="contact-form-tags">Tags</h2>
      <TagPicker
        v-model="form.tagIds"
        :tags="props.tags"
        :loading="props.tagsLoading"
        id-prefix="contact-form-tag"
      />
    </section>

    <p v-if="props.error" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errorMessage(props.error) }}
    </p>

    <div class="conn-row-actions conn-form-actions">
      <Button
        type="submit"
        class="kedak-action conn-auto-button"
        icon="pi pi-check"
        :label="props.submitLabel"
        :loading="props.saving"
      />
      <ActionButton kind="cancel" @click="emit('cancel')" />
    </div>
  </form>
</template>
