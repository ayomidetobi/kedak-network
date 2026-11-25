<script setup lang="ts">
import { useId } from 'vue'
import Select from 'primevue/select'
import type { Profile } from '../../../../types/network'
import { COMPANY_SIZES, INDUSTRIES } from '../../utils'
import ImageUploadField from '../ImageUploadField.vue'
import ProfileField from '../ProfileField.vue'

/** Company profile: shown as its own section on the public profile when it has a name or description. */
const props = defineProps<{ errors: Record<string, string> }>()
const model = defineModel<Profile>({ required: true })
const id = useId()

function copyFromDetails() {
  const company = model.value.companyProfile
  if (!company.name) company.name = model.value.company
  if (!company.website) company.website = model.value.website
  if (!company.industry) company.industry = model.value.industry
}
</script>

<template>
  <div class="connect-stack">
    <section class="info-card ops-panel" aria-labelledby="company-info">
      <div class="connect-card-head">
        <h2 id="company-info">Company profile</h2>
        <button
          v-if="model.company && !model.companyProfile.name"
          type="button"
          class="settings-link"
          @click="copyFromDetails"
        >
          Use “{{ model.company }}” from Details
        </button>
      </div>
      <p class="profiles-section-intro">
        Tell visitors about the company you represent. Leave the name and description empty to hide
        this section.
      </p>
      <div class="profiles-form-grid">
        <ProfileField
          v-model="model.companyProfile.name"
          label="Company name"
          autocomplete="organization"
          :maxlength="80"
        />
        <ProfileField
          v-model="model.companyProfile.website"
          label="Company website"
          type="url"
          :error="props.errors['companyProfile.website']"
        />
        <div class="people-field">
          <label :for="`${id}-industry`" class="people-label">Industry</label>
          <Select
            v-model="model.companyProfile.industry"
            :input-id="`${id}-industry`"
            :options="INDUSTRIES"
            placeholder="Choose"
            class="kedak-select"
            show-clear
          />
        </div>
        <div class="people-field">
          <label :for="`${id}-size`" class="people-label">Company size</label>
          <Select
            v-model="model.companyProfile.size"
            :input-id="`${id}-size`"
            :options="COMPANY_SIZES"
            placeholder="Choose"
            class="kedak-select"
            show-clear
          />
        </div>
        <ProfileField
          v-model="model.companyProfile.description"
          class="is-wide"
          label="About the company"
          multiline
          counter
          :maxlength="600"
        />
        <ProfileField
          v-model="model.companyProfile.address"
          class="is-wide"
          label="Address"
          autocomplete="street-address"
          :maxlength="160"
        />
      </div>
    </section>
    <section class="info-card ops-panel" aria-labelledby="company-logo">
      <h2 id="company-logo">Company logo</h2>
      <ImageUploadField
        v-model="model.companyProfile.logoUrl"
        label="Logo"
        purpose="company-logo"
        shape="square"
        hint="A square PNG with a transparent background works best."
      />
    </section>
  </div>
</template>
