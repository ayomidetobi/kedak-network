<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import ActionButton from '../../../../components/ActionButton.vue'
import type { CardImage, PrintCardDesign, SideKey } from '../../utils/printCard/design'

/** "Upload your own": a background image for the selected side, how it fits, and an overlay. */
const props = defineProps<{
  design: PrintCardDesign
  side: SideKey
  uploading: boolean
  error: string
}>()
const emit = defineEmits<{
  'select-side': [side: SideKey]
  upload: [file: File]
  change: [patch: Partial<CardImage>]
  remove: []
}>()

const input = ref<HTMLInputElement | null>(null)
const image = computed(() => props.design[props.side].image)
const sideName = computed(() => (props.side === 'front' ? 'front' : 'back'))

function onFile(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  target.value = ''
  if (file) emit('upload', file)
}

const fits = [
  { value: 'cover', label: 'Fill' },
  { value: 'contain', label: 'Fit' },
] as const
const positions = [
  { value: 'center', label: 'Centre' },
  { value: 'top', label: 'Top' },
  { value: 'bottom', label: 'Bottom' },
  { value: 'left', label: 'Left' },
  { value: 'right', label: 'Right' },
] as const
const overlays = [
  { value: 'none', label: 'None' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
] as const
</script>

<template>
  <div class="print-panel-stack">
    <div
      class="ops-tabs sharing-tabs print-side-switch"
      role="radiogroup"
      aria-label="Side for the image"
    >
      <button
        v-for="option in ['front', 'back'] as const"
        :key="option"
        type="button"
        role="radio"
        class="ops-tab"
        :class="{ 'is-active': side === option }"
        :aria-checked="side === option"
        @click="emit('select-side', option)"
      >
        {{ option === 'front' ? 'Front' : 'Back' }}
      </button>
    </div>

    <input
      ref="input"
      type="file"
      accept="image/png,image/jpeg,image/webp,image/gif"
      class="visually-hidden"
      tabindex="-1"
      aria-hidden="true"
      @change="onFile"
    />
    <Button
      class="kedak-action"
      icon="pi pi-upload"
      :label="image ? `Replace the ${sideName} image` : `Upload an image for the ${sideName}`"
      :loading="uploading"
      data-demo-write
      @click="input?.click()"
    />
    <p v-if="error" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ error }}
    </p>
    <p class="settings-note sharing-note-tight">
      <i class="pi pi-info-circle" aria-hidden="true"></i>
      <span
        >PNG, JPG or WebP up to 5 MB. Use at least 2200 px wide for sharp print. Your text and QR
        code stay on top.</span
      >
    </p>

    <template v-if="image">
      <div class="sharing-option">
        <span id="print-image-fit" class="people-label">Image size</span>
        <div class="ops-tabs sharing-tabs" role="radiogroup" aria-labelledby="print-image-fit">
          <button
            v-for="option in fits"
            :key="option.value"
            type="button"
            role="radio"
            class="ops-tab"
            :class="{ 'is-active': image.fit === option.value }"
            :aria-checked="image.fit === option.value"
            @click="emit('change', { fit: option.value })"
          >
            {{ option.label }}
          </button>
        </div>
      </div>
      <div class="sharing-option">
        <span id="print-image-position" class="people-label">Position</span>
        <div class="ops-tabs sharing-tabs" role="radiogroup" aria-labelledby="print-image-position">
          <button
            v-for="option in positions"
            :key="option.value"
            type="button"
            role="radio"
            class="ops-tab"
            :class="{ 'is-active': image.position === option.value }"
            :aria-checked="image.position === option.value"
            @click="emit('change', { position: option.value })"
          >
            {{ option.label }}
          </button>
        </div>
      </div>
      <div class="sharing-option">
        <span id="print-image-overlay" class="people-label">Overlay for readability</span>
        <div class="ops-tabs sharing-tabs" role="radiogroup" aria-labelledby="print-image-overlay">
          <button
            v-for="option in overlays"
            :key="option.value"
            type="button"
            role="radio"
            class="ops-tab"
            :class="{ 'is-active': image.overlay === option.value }"
            :aria-checked="image.overlay === option.value"
            @click="emit('change', { overlay: option.value })"
          >
            {{ option.label }}
          </button>
        </div>
      </div>
      <ActionButton
        kind="delete"
        class="person-danger-soft"
        :label="`Remove the ${sideName} image`"
        full
        @click="emit('remove')"
      />
    </template>
  </div>
</template>
