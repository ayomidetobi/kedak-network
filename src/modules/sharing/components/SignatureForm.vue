<script setup lang="ts">
import { computed } from 'vue'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import type { SignatureFields } from '../../../services/sharing'
import { isHexColour } from '../../../services/sharing'
import type { Profile } from '../../../types/network'
import {
  SIGNATURE_FONTS,
  SIGNATURE_TEMPLATES,
  SOCIAL_LABELS,
  type SignatureDesign,
} from '../utils/signature'
import SignatureImageField from './SignatureImageField.vue'

/**
 * Signature details (prefilled from the profile, all editable) and design options. `brand`
 * (Pro and Team) puts the brand colour first among the accents.
 */
const props = withDefaults(
  defineProps<{
    profile: Profile | null
    errors?: Record<string, string>
    disabled?: boolean
    brand?: string | null
  }>(),
  { errors: () => ({}), disabled: false, brand: null },
)
const fields = defineModel<SignatureFields>('fields', { required: true })
const design = defineModel<SignatureDesign>('design', { required: true })

const BASE_ACCENTS = ['#c4622d', '#171719', '#1f3a5f', '#2f6b4f', '#6b3fa0']
const accents = computed(() =>
  props.brand
    ? [
        { value: props.brand, label: 'Brand colour' },
        ...BASE_ACCENTS.filter((value) => value !== props.brand).map((value) => ({
          value,
          label: value,
        })),
      ]
    : BASE_ACCENTS.map((value) => ({ value, label: value })),
)

const textFields: {
  key: 'fullName' | 'jobTitle' | 'company' | 'phone' | 'email' | 'website'
  label: string
  type?: string
  autocomplete?: string
}[] = [
  { key: 'fullName', label: 'Name', autocomplete: 'name' },
  { key: 'jobTitle', label: 'Job title', autocomplete: 'organization-title' },
  { key: 'company', label: 'Company', autocomplete: 'organization' },
  { key: 'phone', label: 'Phone', type: 'tel', autocomplete: 'tel' },
  { key: 'email', label: 'Email', type: 'email', autocomplete: 'email' },
  { key: 'website', label: 'Website', type: 'url', autocomplete: 'url' },
]

function setField(key: (typeof textFields)[number]['key'], value: string) {
  fields.value = { ...fields.value, [key]: value }
}

const photoUrl = computed({
  get: () => fields.value.photoUrl,
  set: (photoUrl) => (fields.value = { ...fields.value, photoUrl }),
})
const logoUrl = computed({
  get: () => fields.value.logoUrl,
  set: (logoUrl) => (fields.value = { ...fields.value, logoUrl }),
})

function toggleSocial(id: string, enabled: boolean) {
  fields.value = {
    ...fields.value,
    socials: fields.value.socials.map((social) =>
      social.id === id ? { ...social, enabled } : social,
    ),
  }
}
</script>

<template>
  <fieldset class="sharing-options" :disabled="disabled">
    <legend class="visually-hidden">Signature options</legend>

    <div class="sharing-option">
      <span id="sig-template-label" class="people-label">Layout</span>
      <div class="signature-templates" role="radiogroup" aria-labelledby="sig-template-label">
        <button
          v-for="template in SIGNATURE_TEMPLATES"
          :key="template.key"
          type="button"
          role="radio"
          class="signature-template"
          :class="[{ 'is-active': design.template === template.key }, `is-${template.key}`]"
          :aria-checked="design.template === template.key"
          @click="design = { ...design, template: template.key }"
        >
          <span class="signature-template-art" aria-hidden="true"><i></i><b></b><b></b></span>
          <strong>{{ template.label }}</strong>
          <small>{{ template.description }}</small>
        </button>
      </div>
    </div>

    <div class="signature-design-row">
      <div class="sharing-option">
        <span id="sig-accent-label" class="people-label">Accent colour</span>
        <div class="signature-accents" role="radiogroup" aria-labelledby="sig-accent-label">
          <button
            v-for="accent in accents"
            :key="accent.value"
            type="button"
            role="radio"
            class="signature-accent"
            :class="{ 'is-active': design.accent.toLowerCase() === accent.value }"
            :style="{ background: accent.value }"
            :aria-checked="design.accent.toLowerCase() === accent.value"
            :aria-label="accent.label"
            :title="accent.label"
            @click="design = { ...design, accent: accent.value }"
          ></button>
          <input
            type="color"
            class="sharing-colour-input"
            :value="isHexColour(design.accent) ? design.accent : '#c4622d'"
            aria-label="Custom accent colour"
            @input="design = { ...design, accent: ($event.target as HTMLInputElement).value }"
          />
        </div>
        <small v-if="errors.accent" class="ops-field-error" role="alert">{{ errors.accent }}</small>
      </div>
      <div class="people-field">
        <label for="sig-font" class="people-label">Font</label>
        <Select
          :model-value="design.font"
          input-id="sig-font"
          :options="SIGNATURE_FONTS"
          option-label="label"
          option-value="key"
          class="kedak-select"
          @update:model-value="design = { ...design, font: $event }"
        />
      </div>
    </div>

    <div class="signature-fields">
      <div v-for="field in textFields" :key="field.key" class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="`sig-${field.key}`"
            :model-value="fields[field.key]"
            :type="field.type ?? 'text'"
            :autocomplete="field.autocomplete"
            :invalid="Boolean(errors[field.key])"
            @update:model-value="setField(field.key, String($event ?? ''))"
          />
          <label :for="`sig-${field.key}`">{{ field.label }}</label>
        </FloatLabel>
        <small v-if="errors[field.key]" class="ops-field-error" role="alert">{{
          errors[field.key]
        }}</small>
      </div>
    </div>

    <div class="signature-images">
      <SignatureImageField
        v-model="photoUrl"
        label="Photo"
        input-id="sig-photo"
        :profile-image="profile?.photoUrl"
        round
      />
      <SignatureImageField
        v-model="logoUrl"
        label="Company logo"
        input-id="sig-logo"
        :profile-image="profile?.branding.logoUrl ?? profile?.companyProfile.logoUrl"
      />
    </div>

    <div class="sharing-option">
      <span class="people-label">Social links</span>
      <p v-if="!fields.socials.length" class="settings-note sharing-note-tight">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>Add social links to your profile to show them here.</span>
      </p>
      <div v-else class="signature-socials">
        <label v-for="social in fields.socials" :key="social.id" class="people-check">
          <input
            type="checkbox"
            :checked="social.enabled"
            @change="toggleSocial(social.id, ($event.target as HTMLInputElement).checked)"
          />
          <span>
            <strong>{{ SOCIAL_LABELS[social.platform] }}</strong>
            <small>{{ social.value }}</small>
          </span>
        </label>
      </div>
    </div>

    <div class="sharing-option">
      <label class="people-check">
        <input
          type="checkbox"
          :checked="fields.showProfileLink"
          @change="
            fields = { ...fields, showProfileLink: ($event.target as HTMLInputElement).checked }
          "
        />
        <span>
          <strong>Kedak profile button</strong>
          <small>Links to your profile with <code>?src=email-signature</code>.</small>
        </span>
      </label>
      <div v-if="fields.showProfileLink" class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            id="sig-button"
            :model-value="fields.buttonText"
            maxlength="40"
            :invalid="Boolean(errors.buttonText)"
            @update:model-value="fields = { ...fields, buttonText: String($event ?? '') }"
          />
          <label for="sig-button">Button text</label>
        </FloatLabel>
        <small v-if="errors.buttonText" class="ops-field-error" role="alert">{{
          errors.buttonText
        }}</small>
      </div>
    </div>
  </fieldset>
</template>
