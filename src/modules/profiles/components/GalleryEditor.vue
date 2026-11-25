<script setup lang="ts">
import { ref, useId } from 'vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import EmptyState from '../../../components/EmptyState.vue'
import { useUploadImage } from '../../../queries/profiles'
import { errorMessage } from '../../../services/errors'
import { GALLERY_MAX } from '../../../services/profiles'
import type { GalleryImage } from '../../../types/network'
import { confirmAction } from '../../../utils/format'
import { moveItem, newId } from '../utils'
import ReorderButtons from './ReorderButtons.vue'

/** Photo gallery: upload several at once, caption, reorder, delete. */
const props = withDefaults(defineProps<{ errors?: Record<string, string> }>(), {
  errors: () => ({}),
})
const model = defineModel<GalleryImage[]>({ required: true })

const id = useId()
const input = ref<HTMLInputElement | null>(null)
const upload = useUploadImage()
const busy = ref(false)
const problems = ref<string[]>([])

async function onFiles(event: Event) {
  const target = event.target as HTMLInputElement
  const files = Array.from(target.files ?? [])
  target.value = ''
  if (!files.length) return
  problems.value = []
  const room = GALLERY_MAX - model.value.length
  if (files.length > room)
    problems.value.push(
      `Only ${room} more photo${room === 1 ? '' : 's'} fit (up to ${GALLERY_MAX}).`,
    )
  busy.value = true
  for (const file of files.slice(0, Math.max(0, room))) {
    try {
      const url = await upload.mutateAsync({ file, purpose: 'gallery' })
      model.value = [...model.value, { id: newId('img'), url, caption: '' }]
    } catch (err) {
      problems.value.push(`${file.name}: ${errorMessage(err)}`)
    }
  }
  busy.value = false
}

function remove(image: GalleryImage, index: number) {
  if (!confirmAction(`Delete photo ${index + 1}${image.caption ? ` (“${image.caption}”)` : ''}?`))
    return
  model.value = model.value.filter((item) => item.id !== image.id)
}
</script>

<template>
  <div class="profiles-editor-list">
    <EmptyState
      v-if="!model.length"
      icon="pi pi-images"
      title="No photos yet"
      text="Show your work, products or events. Up to 12 photos."
    />
    <ul v-else class="profiles-gallery-grid">
      <li v-for="(image, index) in model" :key="image.id" class="profiles-gallery-cell">
        <img :src="image.url" :alt="image.caption || `Photo ${index + 1}`" />
        <div class="people-field">
          <label :for="`${id}-${image.id}`" class="visually-hidden"
            >Caption for photo {{ index + 1 }}</label
          >
          <InputText
            :id="`${id}-${image.id}`"
            v-model="image.caption"
            placeholder="Caption (optional)"
            maxlength="120"
          />
        </div>
        <div class="profiles-row-tools">
          <ReorderButtons
            horizontal
            :index="index"
            :count="model.length"
            :label="`photo ${index + 1}`"
            @move="model = moveItem(model, index, $event)"
          />
          <button
            type="button"
            class="profiles-icon-button is-danger"
            :aria-label="`Delete photo ${index + 1}`"
            @click="remove(image, index)"
          >
            <i class="pi pi-trash" aria-hidden="true"></i>
          </button>
        </div>
      </li>
    </ul>
    <input
      :id="`${id}-input`"
      ref="input"
      type="file"
      accept="image/png,image/jpeg,image/webp,image/gif"
      multiple
      class="visually-hidden"
      tabindex="-1"
      aria-label="Add photos"
      @change="onFiles"
    />
    <p v-for="message in problems" :key="message" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ message }}</span>
    </p>
    <small v-if="props.errors.gallery" class="ops-field-error" role="alert">{{
      props.errors.gallery
    }}</small>
    <Button
      type="button"
      class="kedak-outline-action profiles-add-button"
      severity="secondary"
      outlined
      icon="pi pi-upload"
      label="Add photos"
      :loading="busy"
      :disabled="model.length >= GALLERY_MAX"
      @click="input?.click()"
    />
    <small class="profiles-hint">PNG, JPG or WebP up to 5 MB each. Large photos are resized.</small>
  </div>
</template>
