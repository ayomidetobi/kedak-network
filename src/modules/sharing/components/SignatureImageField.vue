<script setup lang="ts">
import { ref } from 'vue'
import ActionButton from '../../../components/ActionButton.vue'
import { errorMessage } from '../../../services/errors'
import { uploadImage } from '../../../services/profiles'

/** Photo / logo for the signature: upload, use the profile's image, or remove. */
const props = withDefaults(
  defineProps<{ label: string; inputId: string; profileImage?: string | null; round?: boolean }>(),
  { profileImage: null, round: false },
)
const model = defineModel<string | null>({ required: true })
const input = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
const error = ref('')

async function onFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  uploading.value = true
  error.value = ''
  try {
    model.value = await uploadImage(file, 'signature')
  } catch (err) {
    error.value = errorMessage(err)
  } finally {
    uploading.value = false
    if (input.value) input.value.value = ''
  }
}
</script>

<template>
  <div class="people-field signature-image">
    <span :id="`${inputId}-label`" class="people-label">{{ label }}</span>
    <div class="signature-image-row">
      <img
        v-if="model"
        :src="model"
        :alt="label"
        class="signature-image-thumb"
        :class="{ 'is-round': round }"
      />
      <span
        v-else
        class="signature-image-thumb is-empty"
        :class="{ 'is-round': round }"
        aria-hidden="true"
      >
        <i class="pi pi-image"></i>
      </span>
      <div class="signature-image-actions">
        <input
          :id="inputId"
          ref="input"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          class="visually-hidden"
          :aria-labelledby="`${inputId}-label`"
          @change="onFile"
        />
        <ActionButton
          kind="edit"
          icon="pi pi-upload"
          label="Upload"
          compact
          :loading="uploading"
          @click="input?.click()"
        />
        <ActionButton
          v-if="props.profileImage && model !== props.profileImage"
          kind="edit"
          icon="pi pi-id-card"
          label="Use profile’s"
          compact
          @click="model = props.profileImage"
        />
        <ActionButton v-if="model" kind="cancel" label="Remove" compact @click="model = null" />
      </div>
    </div>
    <small v-if="error" class="ops-field-error" role="alert">{{ error }}</small>
  </div>
</template>
