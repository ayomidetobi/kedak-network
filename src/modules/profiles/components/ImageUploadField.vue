<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import Button from 'primevue/button'
import ActionButton from '../../../components/ActionButton.vue'
import { useUploadImage } from '../../../queries/profiles'
import { errorMessage } from '../../../services/errors'
import type { ImagePurpose } from '../../../services/profiles'

/**
 * One image (photo, cover, logo): preview, upload / replace and remove. Uploads go through the
 * service (mock: validated, scaled down and stored as a data URL); its size and type messages
 * show under the field.
 */
const props = withDefaults(
  defineProps<{
    label: string
    purpose: ImagePurpose
    hint?: string
    shape?: 'circle' | 'wide' | 'square'
    /** Text shown in the empty preview (initials for a photo). */
    placeholder?: string
  }>(),
  { hint: '', shape: 'square', placeholder: '' },
)
const model = defineModel<string | null>({ required: true })

const id = useId()
const input = ref<HTMLInputElement | null>(null)
const upload = useUploadImage()
const error = ref('')
const busy = computed(() => upload.isPending.value)

async function onFile(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  target.value = ''
  if (!file) return
  error.value = ''
  try {
    model.value = await upload.mutateAsync({ file, purpose: props.purpose })
  } catch (err) {
    error.value = errorMessage(err)
  }
}
</script>

<template>
  <div class="profiles-image-field" :class="`is-${props.shape}`">
    <span :id="`${id}-label`" class="people-label">{{ props.label }}</span>
    <div class="profiles-image-row">
      <span class="profiles-image-preview" :class="{ 'is-empty': !model }">
        <img v-if="model" :src="model" :alt="`${props.label} preview`" />
        <span v-else-if="props.placeholder" aria-hidden="true">{{ props.placeholder }}</span>
        <i v-else class="pi pi-image" aria-hidden="true"></i>
      </span>
      <div class="profiles-image-actions">
        <input
          :id="`${id}-input`"
          ref="input"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          class="visually-hidden"
          :aria-labelledby="`${id}-label`"
          tabindex="-1"
          @change="onFile"
        />
        <Button
          type="button"
          class="kedak-outline-action profiles-upload-button"
          severity="secondary"
          outlined
          :icon="model ? 'pi pi-refresh' : 'pi pi-upload'"
          :label="model ? 'Replace' : 'Upload'"
          :loading="busy"
          :aria-describedby="props.hint ? `${id}-hint` : undefined"
          @click="input?.click()"
        />
        <ActionButton
          v-if="model"
          kind="delete"
          label="Remove"
          compact
          class="person-danger-soft"
          :disabled="busy"
          @click="model = null"
        />
      </div>
    </div>
    <small v-if="props.hint" :id="`${id}-hint`" class="profiles-hint">{{ props.hint }}</small>
    <p v-if="error" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ error }}</span>
    </p>
  </div>
</template>
