<script setup lang="ts">
import TextLink from '../../../../components/TextLink.vue'
import type { LeadCaptureSettings, Profile } from '../../../../types/network'
import LeadForm from '../LeadForm.vue'
import ProfileField from '../ProfileField.vue'
import SwitchRow from '../SwitchRow.vue'

/** Lead capture: the visitor's "Exchange contact" form and which fields it asks for. */
const props = defineProps<{ errors: Record<string, string> }>()
const model = defineModel<Profile>({ required: true })

const optionalFields: { key: keyof LeadCaptureSettings['fields']; label: string }[] = [
  { key: 'phone', label: 'Phone number' },
  { key: 'company', label: 'Company' },
  { key: 'jobTitle', label: 'Job title' },
  { key: 'message', label: 'Message' },
]
</script>

<template>
  <div class="connect-stack">
    <section class="info-card ops-panel" aria-labelledby="lead-settings">
      <div class="connect-card-head">
        <h2 id="lead-settings">Exchange contact</h2>
        <TextLink :to="{ name: 'leads' }">View leads</TextLink>
      </div>
      <SwitchRow
        v-model="model.leadCapture.enabled"
        title="Let visitors share their details"
        text="Adds an “Exchange contact” button to your profile. What they send appears in Leads."
      />
      <div class="profiles-lead-settings" :class="{ 'is-off': !model.leadCapture.enabled }">
        <ProfileField
          v-model="model.leadCapture.headline"
          label="Form headline"
          :maxlength="80"
          hint="e.g. Let’s stay in touch"
          :error="props.errors['leadCapture.headline']"
        />
        <fieldset class="profiles-checks">
          <legend class="people-label">Also ask for (name and email are always asked)</legend>
          <label v-for="field in optionalFields" :key="field.key" class="people-check">
            <input v-model="model.leadCapture.fields[field.key]" type="checkbox" />
            <span
              ><strong>{{ field.label }}</strong></span
            >
          </label>
        </fieldset>
        <SwitchRow
          v-model="model.leadCapture.autoPrompt"
          title="Open the form automatically"
          text="Shows the form a couple of seconds after someone opens your profile (once per visit)."
        />
      </div>
    </section>

    <section class="info-card ops-panel" aria-labelledby="lead-preview">
      <h2 id="lead-preview">What visitors see</h2>
      <div v-if="model.leadCapture.enabled" class="profiles-lead-preview" inert>
        <LeadForm :settings="model.leadCapture" :owner-name="model.fullName" preview />
      </div>
      <p v-else class="settings-note">
        <i class="pi pi-eye-slash" aria-hidden="true"></i>
        <span>Lead capture is off, so your profile shows only “Add to contacts”.</span>
      </p>
    </section>
  </div>
</template>
