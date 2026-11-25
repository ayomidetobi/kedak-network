<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import ActionButton from '../../../components/ActionButton.vue'
import EmptyState from '../../../components/EmptyState.vue'
import { parseVideoUrl } from '../../../services/profiles'
import type { EmbeddedVideo } from '../../../types/network'
import { confirmAction } from '../../../utils/format'
import { moveItem, newId } from '../utils'
import ReorderButtons from './ReorderButtons.vue'

/** Embedded YouTube / Vimeo videos: paste a link, check it parses, title, preview, reorder. */
const props = withDefaults(defineProps<{ errors?: Record<string, string> }>(), {
  errors: () => ({}),
})
const model = defineModel<EmbeddedVideo[]>({ required: true })

const id = useId()
const url = ref('')
const title = ref('')
const urlError = ref('')
const parsedDraft = computed(() => parseVideoUrl(url.value))
const previewId = ref<string | null>(null)

function add() {
  if (!parsedDraft.value) {
    urlError.value = url.value.trim()
      ? 'That isn’t a YouTube or Vimeo video link.'
      : 'Paste a YouTube or Vimeo link.'
    return
  }
  if (model.value.length >= 6) {
    urlError.value = 'Up to 6 videos.'
    return
  }
  model.value = [
    ...model.value,
    { id: newId('vid'), url: url.value.trim(), title: title.value.trim() },
  ]
  url.value = ''
  title.value = ''
  urlError.value = ''
}

function remove(video: EmbeddedVideo) {
  if (!confirmAction(`Remove the video${video.title ? ` “${video.title}”` : ''}?`)) return
  model.value = model.value.filter((item) => item.id !== video.id)
}
</script>

<template>
  <div class="profiles-editor-list">
    <form class="profiles-add-form" novalidate @submit.prevent="add">
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="`${id}-url`"
            v-model="url"
            type="url"
            inputmode="url"
            :invalid="Boolean(urlError)"
            @input="urlError = ''"
          />
          <label :for="`${id}-url`">YouTube or Vimeo link</label>
        </FloatLabel>
        <small v-if="urlError" class="ops-field-error" role="alert">{{ urlError }}</small>
        <small v-else-if="parsedDraft" class="profiles-hint">
          <i class="pi pi-check-circle" aria-hidden="true"></i>
          {{ parsedDraft.provider === 'youtube' ? 'YouTube' : 'Vimeo' }} video {{ parsedDraft.id }}
        </small>
      </div>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText :id="`${id}-title`" v-model="title" maxlength="80" />
          <label :for="`${id}-title`">Title (optional)</label>
        </FloatLabel>
      </div>
      <ActionButton kind="save" type="submit" icon="pi pi-plus" label="Add video" />
    </form>

    <EmptyState
      v-if="!model.length"
      icon="pi pi-video"
      title="No videos yet"
      text="Paste a link above to embed an intro, a talk or a product demo."
    />
    <ul v-else class="profiles-rows">
      <li v-for="(video, index) in model" :key="video.id" class="profiles-row is-video">
        <span class="profiles-video-thumb">
          <img
            v-if="parseVideoUrl(video.url)?.thumbnailUrl"
            :src="parseVideoUrl(video.url)!.thumbnailUrl!"
            alt=""
            loading="lazy"
          />
          <i v-else class="pi pi-video" aria-hidden="true"></i>
        </span>
        <div class="profiles-row-fields">
          <div class="people-field">
            <label :for="`${id}-${video.id}-title`" class="visually-hidden">Video title</label>
            <InputText
              :id="`${id}-${video.id}-title`"
              v-model="video.title"
              placeholder="Title (optional)"
              maxlength="80"
            />
          </div>
          <small class="profiles-hint profiles-url-hint">{{ video.url }}</small>
          <small v-if="props.errors[`videos.${video.id}`]" class="ops-field-error" role="alert">{{
            props.errors[`videos.${video.id}`]
          }}</small>
          <button
            type="button"
            class="settings-link profiles-preview-link"
            :aria-expanded="previewId === video.id"
            @click="previewId = previewId === video.id ? null : video.id"
          >
            {{ previewId === video.id ? 'Hide preview' : 'Preview' }}
          </button>
          <div
            v-if="previewId === video.id && parseVideoUrl(video.url)"
            class="profile-video-frame"
          >
            <iframe
              :src="parseVideoUrl(video.url)!.embedUrl"
              :title="video.title || 'Video preview'"
              allow="encrypted-media; picture-in-picture; fullscreen"
              allowfullscreen
            ></iframe>
          </div>
        </div>
        <div class="profiles-row-tools">
          <ReorderButtons
            :index="index"
            :count="model.length"
            :label="video.title || `video ${index + 1}`"
            @move="model = moveItem(model, index, $event)"
          />
          <button
            type="button"
            class="profiles-icon-button is-danger"
            :aria-label="`Remove ${video.title || `video ${index + 1}`}`"
            @click="remove(video)"
          >
            <i class="pi pi-trash" aria-hidden="true"></i>
          </button>
        </div>
      </li>
    </ul>
  </div>
</template>
