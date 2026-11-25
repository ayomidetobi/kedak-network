<script setup lang="ts">
import { computed, reactive, useId } from 'vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import EmptyState from '../../../components/EmptyState.vue'
import { LINKS_MAX, validateSocialValue } from '../../../services/profiles'
import type { SocialLink, SocialPlatform } from '../../../types/network'
import { confirmAction } from '../../../utils/format'
import { moveItem, newId, platformMeta, SOCIAL_PLATFORMS, socialUrl } from '../utils'
import ReorderButtons from './ReorderButtons.vue'

/** Social profiles: platform + handle or URL, edited in place, reorderable. */
const props = withDefaults(defineProps<{ errors?: Record<string, string> }>(), {
  errors: () => ({}),
})
const model = defineModel<SocialLink[]>({ required: true })

const id = useId()
/** Local checks shown once a row has been touched; server errors always show. */
const touched = reactive(new Set<string>())

function problem(link: SocialLink) {
  const local = touched.has(link.id) ? validateSocialValue(link.platform, link.value) : ''
  return local || props.errors[`socialLinks.${link.id}`] || ''
}

const nextPlatform = computed<SocialPlatform>(
  () =>
    SOCIAL_PLATFORMS.find((item) => !model.value.some((link) => link.platform === item.value))
      ?.value ?? 'linkedin',
)

function add() {
  model.value = [...model.value, { id: newId('soc'), platform: nextPlatform.value, value: '' }]
}

function remove(link: SocialLink) {
  if (link.value.trim() && !confirmAction(`Remove your ${platformMeta(link.platform).label} link?`))
    return
  model.value = model.value.filter((item) => item.id !== link.id)
}

function move(index: number, delta: number) {
  model.value = moveItem(model.value, index, delta)
}
</script>

<template>
  <div class="profiles-editor-list">
    <EmptyState
      v-if="!model.length"
      icon="pi pi-share-alt"
      title="No social profiles yet"
      text="Add LinkedIn, Instagram, WhatsApp and more. Visitors see them as tiles."
    />
    <ul v-else class="profiles-rows">
      <li v-for="(link, index) in model" :key="link.id" class="profiles-row">
        <span class="icon-tile icon-tile--small" aria-hidden="true"
          ><i :class="platformMeta(link.platform).icon"></i
        ></span>
        <div class="profiles-row-fields is-social">
          <div class="people-field">
            <label :for="`${id}-${link.id}-platform`" class="visually-hidden">Platform</label>
            <Select
              v-model="link.platform"
              :input-id="`${id}-${link.id}-platform`"
              :options="SOCIAL_PLATFORMS"
              option-label="label"
              option-value="value"
              class="kedak-select"
              aria-label="Platform"
            />
          </div>
          <div class="people-field">
            <label :for="`${id}-${link.id}-value`" class="visually-hidden"
              >{{ platformMeta(link.platform).label }} username or link</label
            >
            <InputText
              :id="`${id}-${link.id}-value`"
              v-model="link.value"
              :placeholder="platformMeta(link.platform).placeholder"
              :invalid="Boolean(problem(link))"
              autocomplete="off"
              @blur="touched.add(link.id)"
            />
            <small v-if="problem(link)" class="ops-field-error" role="alert">{{
              problem(link)
            }}</small>
            <small v-else-if="link.value.trim()" class="profiles-hint profiles-url-hint">{{
              socialUrl(link.platform, link.value)
            }}</small>
          </div>
        </div>
        <div class="profiles-row-tools">
          <ReorderButtons
            :index="index"
            :count="model.length"
            :label="platformMeta(link.platform).label"
            @move="move(index, $event)"
          />
          <button
            type="button"
            class="profiles-icon-button is-danger"
            :aria-label="`Remove ${platformMeta(link.platform).label}`"
            @click="remove(link)"
          >
            <i class="pi pi-trash" aria-hidden="true"></i>
          </button>
        </div>
      </li>
    </ul>
    <small v-if="props.errors.links" class="ops-field-error" role="alert">{{
      props.errors.links
    }}</small>
    <Button
      type="button"
      class="kedak-outline-action profiles-add-button"
      severity="secondary"
      outlined
      icon="pi pi-plus"
      label="Add social link"
      :disabled="model.length >= LINKS_MAX"
      @click="add"
    />
  </div>
</template>
