<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Select from 'primevue/select'
import { useCreateProfile } from '../../../queries/profiles'
import { errorMessage, fieldError, ServiceError } from '../../../services/errors'
import { LABEL_MAX } from '../../../services/profiles'
import type { Profile } from '../../../types/network'
import ProfileField from './ProfileField.vue'

/** New profile: a label, an optional name, and blank or copied from an existing profile. */
const props = defineProps<{ profiles: Profile[] }>()
const visible = defineModel<boolean>('visible', { required: true })
const emit = defineEmits<{ created: [profile: Profile] }>()

const id = useId()
const create = useCreateProfile()
const label = ref('')
const fullName = ref('')
const start = ref<'blank' | 'copy'>('blank')
const copyFromId = ref<string | null>(null)
const error = ref<unknown>(null)
const localErrors = ref<Record<string, string>>({})

watch(visible, (open) => {
  if (!open) return
  label.value = ''
  fullName.value = ''
  start.value = 'blank'
  copyFromId.value =
    props.profiles.find((profile) => profile.isPrimary)?.id ?? props.profiles[0]?.id ?? null
  error.value = null
  localErrors.value = {}
})

const options = computed(() =>
  props.profiles.map((profile) => ({
    value: profile.id,
    label: `${profile.label} · ${profile.fullName}`,
  })),
)
const err = (field: string) => localErrors.value[field] || fieldError(error.value, field)

async function submit() {
  localErrors.value = {}
  error.value = null
  if (!label.value.trim()) localErrors.value.label = 'Give the profile a label, e.g. Speaking.'
  if (start.value === 'copy' && !copyFromId.value)
    localErrors.value.copyFromId = 'Choose a profile to copy.'
  if (Object.keys(localErrors.value).length) return
  try {
    const profile = await create.mutateAsync({
      label: label.value,
      fullName: fullName.value.trim() || undefined,
      copyFromId: start.value === 'copy' ? (copyFromId.value ?? undefined) : undefined,
    })
    visible.value = false
    emit('created', profile)
  } catch (caught) {
    error.value = caught
  }
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="New profile"
    class="profiles-dialog"
    :style="{ width: 'min(520px, calc(100vw - 32px))' }"
    :draggable="false"
  >
    <form class="profiles-dialog-form" novalidate @submit.prevent="submit">
      <ProfileField
        v-model="label"
        :label="`Label (e.g. Work, Speaking)`"
        :maxlength="LABEL_MAX"
        :error="err('label')"
      />
      <ProfileField
        v-model="fullName"
        label="Name on this profile (optional)"
        autocomplete="name"
        :maxlength="80"
        :error="err('fullName')"
      />
      <fieldset class="profiles-start-options">
        <legend class="people-label">Start from</legend>
        <label class="people-check" :class="{ 'is-active': start === 'blank' }">
          <input v-model="start" type="radio" value="blank" :name="`${id}-start`" />
          <span><strong>Blank profile</strong><small>Just your name and email.</small></span>
        </label>
        <label class="people-check" :class="{ 'is-active': start === 'copy' }">
          <input v-model="start" type="radio" value="copy" :name="`${id}-start`" />
          <span
            ><strong>Copy an existing profile</strong
            ><small>Links, media, branding and settings.</small></span
          >
        </label>
      </fieldset>
      <div v-if="start === 'copy'" class="people-field">
        <label :for="`${id}-copy`" class="people-label">Profile to copy</label>
        <Select
          v-model="copyFromId"
          :input-id="`${id}-copy`"
          :options="options"
          option-label="label"
          option-value="value"
          class="kedak-select"
          :invalid="Boolean(err('copyFromId'))"
        />
        <small v-if="err('copyFromId')" class="ops-field-error" role="alert">{{
          err('copyFromId')
        }}</small>
      </div>
      <p
        v-if="error && !(error instanceof ServiceError && Object.keys(error.fields).length)"
        class="upload-error"
        role="alert"
      >
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i
        ><span>{{ errorMessage(error) }}</span>
      </p>
      <div class="profiles-dialog-actions">
        <Button
          type="submit"
          class="kedak-action"
          icon="pi pi-plus"
          label="Create profile"
          :loading="create.isPending.value"
        />
        <button type="button" class="settings-link" @click="visible = false">Cancel</button>
      </div>
    </form>
  </Dialog>
</template>
