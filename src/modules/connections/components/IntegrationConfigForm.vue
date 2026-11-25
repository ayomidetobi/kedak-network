<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import ActionButton from '../../../components/ActionButton.vue'
import { errorMessage, fieldError } from '../../../services/errors'
import type { IntegrationDetail, IntegrationField } from '../../../services/integrations'

/**
 * Settings form generated from an integration's field list (text, URL, email, checkbox groups,
 * read-only API values). Validation messages come from the service.
 */
const props = withDefaults(
  defineProps<{
    integration: IntegrationDetail
    saving?: boolean
    error?: unknown
    disabled?: boolean
  }>(),
  { saving: false, error: undefined, disabled: false },
)
const emit = defineEmits<{ save: [config: Record<string, string | boolean>] }>()

const values = reactive<Record<string, string | boolean>>({})
watch(
  () => props.integration,
  (integration) => {
    for (const field of integration.fields) {
      values[field.key] = integration.config[field.key] ?? (field.type === 'checkbox' ? false : '')
    }
  },
  { immediate: true },
)

const inputs = computed(() =>
  props.integration.fields.filter((field) => !field.group && field.type !== 'readonly'),
)
const groups = computed(() => {
  const map = new Map<string, IntegrationField[]>()
  for (const field of props.integration.fields) {
    if (!field.group) continue
    map.set(field.group, [...(map.get(field.group) ?? []), field])
  }
  return [...map.entries()]
})
const readonly = computed(() =>
  props.integration.fields.filter((field) => field.type === 'readonly'),
)
const groupError = (fields: IntegrationField[]) =>
  fields.map((field) => fieldError(props.error, field.key)).find(Boolean) ?? ''
const fieldId = (key: string) => `integration-${key.replace(/\./g, '-')}`
</script>

<template>
  <form class="conn-stack-form" novalidate @submit.prevent="emit('save', { ...values })">
    <div v-for="field in inputs" :key="field.key" class="people-field">
      <FloatLabel class="checkout-float-label" variant="in">
        <InputText
          :id="fieldId(field.key)"
          v-model="values[field.key] as string"
          :type="field.type === 'url' ? 'url' : field.type === 'email' ? 'email' : 'text'"
          :disabled="props.disabled"
          :invalid="Boolean(fieldError(props.error, field.key))"
          :aria-describedby="`${fieldId(field.key)}-help`"
        />
        <label :for="fieldId(field.key)">{{ field.label }}</label>
      </FloatLabel>
      <small v-if="fieldError(props.error, field.key)" class="ops-field-error" role="alert">{{
        fieldError(props.error, field.key)
      }}</small>
      <small v-else-if="field.help" :id="`${fieldId(field.key)}-help`" class="conn-help">{{
        field.help
      }}</small>
    </div>

    <fieldset v-for="[group, fields] in groups" :key="group" class="conn-fieldset">
      <legend class="people-label">{{ group }}</legend>
      <label v-for="field in fields" :key="field.key" class="people-check">
        <input v-model="values[field.key]" type="checkbox" :disabled="props.disabled" />
        <span>
          <strong :class="{ 'conn-code': group === 'Events' }">{{ field.label }}</strong>
          <small v-if="field.help">{{ field.help }}</small>
        </span>
      </label>
      <small v-if="groupError(fields)" class="ops-field-error" role="alert">{{
        groupError(fields)
      }}</small>
    </fieldset>

    <div v-for="field in readonly" :key="field.key" class="people-field">
      <span class="people-label">{{ field.label }}</span>
      <p class="conn-readonly-value">
        <i class="pi pi-lock" aria-hidden="true"></i> Created by the Kedak Connect API
      </p>
      <small v-if="field.help" class="conn-help">{{ field.help }}</small>
    </div>

    <p v-if="props.error" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errorMessage(props.error) }}
    </p>
    <div v-if="inputs.length || groups.length" class="conn-row-actions">
      <ActionButton
        kind="save"
        label="Save settings"
        :loading="props.saving"
        :disabled="props.disabled"
      />
    </div>
  </form>
</template>
