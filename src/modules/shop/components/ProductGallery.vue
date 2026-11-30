<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Skeleton from 'primevue/skeleton'
import type { ProductImage } from '../types'

/** Product photos: one large image and thumbnails to switch. `loading` = the frame only. */
const props = withDefaults(
  defineProps<{ images?: ProductImage[]; name?: string; loading?: boolean }>(),
  { images: () => [], name: '', loading: false },
)
const active = ref(0)
watch(
  () => props.images.map((image) => image.id).join(),
  () => (active.value = 0),
)
const current = computed(() => props.images[active.value] ?? props.images[0] ?? null)
</script>

<template>
  <div class="shop-gallery">
    <div class="shop-gallery-main" :class="{ 'is-empty': !current }">
      <Skeleton v-if="props.loading" width="100%" height="100%" border-radius="0" />
      <img v-else-if="current" :src="current.url" :alt="current.alt || props.name" />
      <i v-else class="pi pi-image" aria-hidden="true"></i>
    </div>
    <div v-if="props.images.length > 1" class="shop-gallery-thumbs" role="list">
      <button
        v-for="(image, index) in props.images"
        :key="image.id"
        type="button"
        role="listitem"
        class="shop-gallery-thumb"
        :class="{ 'is-active': index === active }"
        :aria-pressed="index === active"
        :aria-label="`Show photo ${index + 1}${image.alt ? `: ${image.alt}` : ''}`"
        @click="active = index"
      >
        <img :src="image.url" alt="" />
      </button>
    </div>
  </div>
</template>
