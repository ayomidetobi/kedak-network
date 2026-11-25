<script setup lang="ts">
import { computed } from 'vue'
import Dialog from 'primevue/dialog'
import type { GalleryImage } from '../../../types/network'

/** Full-size gallery viewer: previous / next buttons and arrow keys; Escape closes (Dialog). */
const props = defineProps<{ images: GalleryImage[] }>()
const index = defineModel<number | null>('index', { required: true })

const visible = computed({
  get: () => index.value !== null,
  set: (open: boolean) => {
    if (!open) index.value = null
  },
})
const image = computed(() => (index.value === null ? null : (props.images[index.value] ?? null)))

function step(delta: number) {
  if (index.value === null || !props.images.length) return
  index.value = (index.value + delta + props.images.length) % props.images.length
}
function onKey(event: KeyboardEvent) {
  if (event.key === 'ArrowRight') step(1)
  if (event.key === 'ArrowLeft') step(-1)
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    dismissable-mask
    :header="image ? `Photo ${(index ?? 0) + 1} of ${images.length}` : 'Photo'"
    class="profiles-dialog profiles-lightbox"
    :style="{ width: 'min(920px, calc(100vw - 24px))' }"
    :draggable="false"
    @keydown="onKey"
  >
    <figure v-if="image" class="profiles-lightbox-figure">
      <img :src="image.url" :alt="image.caption || `Photo ${(index ?? 0) + 1}`" />
      <figcaption v-if="image.caption">{{ image.caption }}</figcaption>
    </figure>
    <div v-if="images.length > 1" class="profiles-lightbox-nav">
      <button
        type="button"
        class="profiles-icon-button"
        aria-label="Previous photo"
        @click="step(-1)"
      >
        <i class="pi pi-angle-left" aria-hidden="true"></i>
      </button>
      <button type="button" class="profiles-icon-button" aria-label="Next photo" @click="step(1)">
        <i class="pi pi-angle-right" aria-hidden="true"></i>
      </button>
    </div>
  </Dialog>
</template>
