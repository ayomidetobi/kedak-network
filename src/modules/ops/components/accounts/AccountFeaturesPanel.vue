<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../../components/ActionButton.vue'
import {
  FEATURE_CATEGORIES,
  FEATURES,
  FEATURE_KEYS,
  type FeatureKey,
} from '../../../../features/catalog'
import { errorMessage, ServiceError } from '../../../../services/errors'
import { confirmAction, formatDate } from '../../../../utils/format'
import { useRemoveFeatureOverride, useSetFeatureOverride } from '../../queries/accounts'
import type { FeatureOverrideMode, OpsAccountRecord, OpsFeatureOverride } from '../../types'
import { PLAN_LABELS } from '../statuses'
import EndDateField from './EndDateField.vue'

/**
 * Per-account feature overrides (administrators only; the page doesn't render this panel for
 * ops). Grant turns a feature on although the plan lacks it; revoke turns it off although the
 * plan has it. Global release flags still win. Features come from src/features/catalog.ts.
 */
const props = defineProps<{ account: OpsAccountRecord }>()

const toast = useToast()
const set = useSetFeatureOverride()
const remove = useRemoveFeatureOverride()

function featureLabel(key: string): string {
  return (FEATURES as Record<string, { label: string }>)[key]?.label ?? key
}
function planIncludes(key: string): boolean {
  const def = (FEATURES as Record<string, { plans: string[] }>)[key]
  return Boolean(def?.plans.includes(props.account.plan))
}
function isExpired(override: OpsFeatureOverride): boolean {
  return Boolean(override.expiresAt && Date.parse(override.expiresAt) <= Date.now())
}

// --- Add ------------------------------------------------------------------------------------
const adding = ref(false)
const feature = ref<FeatureKey | null>(null)
const mode = ref<FeatureOverrideMode>('grant')
const note = ref('')
const expiresAt = ref<string | null>(null)
const errors = ref<{
  feature?: string
  mode?: string
  note?: string
  expiresAt?: string
  form?: string
}>({})
const endField = ref<InstanceType<typeof EndDateField> | null>(null)
const featureId = useId()
const modeId = useId()
const noteId = useId()

const featureOptions = computed(() =>
  FEATURE_CATEGORIES.map((category) => ({
    label: category,
    items: FEATURE_KEYS.filter((key) => FEATURES[key].category === category).map((key) => ({
      value: key,
      label: FEATURES[key].label,
    })),
  })),
)
const modeOptions = [
  { value: 'grant', label: 'Grant (turn on)' },
  { value: 'revoke', label: 'Revoke (turn off)' },
]
const hint = computed(() => {
  if (!feature.value) return ''
  const def = FEATURES[feature.value]
  const plans = def.plans.map((p) => PLAN_LABELS[p]).join(', ')
  const included = planIncludes(feature.value)
  const flag = def.flag ? '' : ' Its release flag is off, so nobody has it until the flag is on.'
  return `Included in ${plans}. This account’s ${PLAN_LABELS[props.account.plan]} plan ${
    included ? 'has it' : 'doesn’t have it'
  }.${flag}`
})
watch(feature, (key) => {
  if (key) mode.value = planIncludes(key) ? 'revoke' : 'grant'
})

function openAdd() {
  feature.value = null
  mode.value = 'grant'
  note.value = ''
  errors.value = {}
  endField.value?.reset()
  adding.value = true
}

async function submit() {
  errors.value = {}
  if (!feature.value) errors.value.feature = 'Choose a feature.'
  if (!note.value.trim()) errors.value.note = 'Add a note (why, ticket number).'
  if (errors.value.feature || errors.value.note) return
  const existing = props.account.featureOverrides.find((o) => o.feature === feature.value)
  if (
    existing &&
    !confirmAction(`${featureLabel(feature.value!)} already has an override. Replace it?`)
  ) {
    return
  }
  try {
    await set.mutateAsync({
      id: props.account.id,
      input: {
        feature: feature.value!,
        mode: mode.value,
        note: note.value.trim(),
        expiresAt: expiresAt.value,
      },
    })
    toast.add({
      severity: 'success',
      summary: `${featureLabel(feature.value!)} ${mode.value === 'grant' ? 'granted' : 'revoked'}`,
      life: 2400,
    })
    adding.value = false
  } catch (error) {
    if (error instanceof ServiceError && Object.keys(error.fields).length) {
      errors.value = { ...error.fields }
    } else {
      errors.value = { form: errorMessage(error, 'The override couldn’t be saved.') }
    }
  }
}

// --- Remove -----------------------------------------------------------------------------------
const removing = ref<string | null>(null)
const removeError = ref('')
async function removeOverride(override: OpsFeatureOverride) {
  removeError.value = ''
  if (
    !confirmAction(
      `Remove the ${override.mode} override for ${featureLabel(override.feature)}? Access goes back to what the plan includes.`,
    )
  ) {
    return
  }
  removing.value = override.feature
  try {
    await remove.mutateAsync({ id: props.account.id, feature: override.feature })
    toast.add({ severity: 'success', summary: 'Override removed', life: 2400 })
  } catch (error) {
    removeError.value = errorMessage(error, 'The override couldn’t be removed.')
  } finally {
    removing.value = null
  }
}
</script>

<template>
  <section class="info-card ops-panel" aria-labelledby="ops-account-features">
    <div class="ops-panel-head">
      <h2 id="ops-account-features">Feature access</h2>
      <span class="settings-badge is-warn"
        ><i class="pi pi-shield" aria-hidden="true"></i> Admin only</span
      >
    </div>

    <ul v-if="props.account.featureOverrides.length" class="ops-acct-list">
      <li
        v-for="override in props.account.featureOverrides"
        :key="override.feature"
        class="ops-acct-item"
      >
        <span class="ops-acct-main">
          <strong>{{ featureLabel(override.feature) }}</strong>
          <span class="ops-acct-badges">
            <span v-if="isExpired(override)" class="ops-badge is-neutral">
              <i class="pi pi-clock" aria-hidden="true"></i>Expired
            </span>
            <span v-else-if="override.mode === 'grant'" class="ops-badge is-ok">
              <i class="pi pi-plus-circle" aria-hidden="true"></i>Granted
            </span>
            <span v-else class="ops-badge is-danger">
              <i class="pi pi-minus-circle" aria-hidden="true"></i>Revoked
            </span>
            <small class="ops-acct-dim">
              {{ override.expiresAt ? `until ${formatDate(override.expiresAt)}` : 'no end date' }}
            </small>
          </span>
          <small>
            {{ override.createdBy }} · {{ formatDate(override.createdAt)
            }}<template v-if="override.note"> · “{{ override.note }}”</template>
          </small>
        </span>
        <span class="ops-acct-actions">
          <ActionButton
            kind="delete"
            compact
            label="Remove"
            :aria-label="`Remove override for ${featureLabel(override.feature)}`"
            :loading="removing === override.feature"
            @click="removeOverride(override)"
          />
        </span>
      </li>
    </ul>
    <p v-else class="settings-note">
      No overrides: this account gets exactly what its plan includes.
    </p>
    <p v-if="removeError" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ removeError }}</span>
    </p>

    <form
      v-if="adding"
      class="ops-acct-form"
      novalidate
      aria-label="Add a feature override"
      @submit.prevent="submit"
    >
      <div class="people-field">
        <label class="people-label" :for="featureId">Feature</label>
        <Select
          v-model="feature"
          :input-id="featureId"
          :options="featureOptions"
          option-label="label"
          option-value="value"
          option-group-label="label"
          option-group-children="items"
          placeholder="Choose a feature"
          filter
          class="kedak-select"
          :invalid="Boolean(errors.feature)"
        />
        <small v-if="errors.feature" class="ops-field-error">{{ errors.feature }}</small>
        <small v-else-if="hint" class="settings-hint">{{ hint }}</small>
      </div>
      <div class="people-field">
        <label class="people-label" :for="modeId">Override</label>
        <Select
          v-model="mode"
          :input-id="modeId"
          :options="modeOptions"
          option-label="label"
          option-value="value"
          class="kedak-select"
          :invalid="Boolean(errors.mode)"
        />
        <small v-if="errors.mode" class="ops-field-error">{{ errors.mode }}</small>
      </div>
      <EndDateField
        ref="endField"
        v-model="expiresAt"
        label="Expires"
        none-label="Never (until removed)"
        :error="errors.expiresAt"
      />
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="noteId"
            v-model="note"
            maxlength="300"
            autocomplete="off"
            :invalid="Boolean(errors.note)"
          />
          <label :for="noteId">Note (why, ticket number)</label>
        </FloatLabel>
        <small v-if="errors.note" class="ops-field-error">{{ errors.note }}</small>
      </div>
      <p v-if="errors.form" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ errors.form }}</span>
      </p>
      <div class="people-add-actions">
        <ActionButton kind="cancel" type="button" @click="adding = false" />
        <Button
          type="submit"
          class="kedak-action"
          icon="pi pi-check"
          label="Save override"
          :loading="set.isPending.value"
        />
      </div>
    </form>
    <div v-else class="ops-acct-buttons">
      <ActionButton kind="edit" icon="pi pi-plus" label="Add override" @click="openAdd" />
    </div>
  </section>
</template>
