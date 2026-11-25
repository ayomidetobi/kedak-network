<script setup lang="ts">
import type { Profile } from '../../../../types/network'
import FilesEditor from '../FilesEditor.vue'
import GalleryEditor from '../GalleryEditor.vue'
import VideoEditor from '../VideoEditor.vue'

/** Media: photo gallery, embedded videos and downloadable files. */
defineProps<{ errors: Record<string, string> }>()
const model = defineModel<Profile>({ required: true })
</script>

<template>
  <div class="connect-stack">
    <section class="info-card ops-panel" aria-labelledby="media-gallery">
      <h2 id="media-gallery">Photo gallery</h2>
      <GalleryEditor v-model="model.gallery" :errors="errors" />
    </section>
    <section class="info-card ops-panel" aria-labelledby="media-videos">
      <h2 id="media-videos">Videos</h2>
      <VideoEditor v-model="model.videos" :errors="errors" />
    </section>
    <section class="info-card ops-panel" aria-labelledby="media-files">
      <h2 id="media-files">Files</h2>
      <FilesEditor v-model="model.files" />
    </section>
  </div>
</template>
