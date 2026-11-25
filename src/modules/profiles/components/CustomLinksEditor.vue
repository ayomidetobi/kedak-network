<script setup lang="ts">
import { reactive, useId } from 'vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import EmptyState from '../../../components/EmptyState.vue'
import { LINKS_MAX, normaliseWebUrl } from '../../../services/profiles'
import type { CustomLink } from '../../../types/network'
import { confirmAction } from '../../../utils/format'
import { LINK_ICONS, moveItem, newId } from '../utils'
import ReorderButtons from './ReorderButtons.vue'

/** Custom buttons (booking page, shop, portfolio): title, URL and an icon, reorderable. */
const props = withDefaults(defineProps<{ errors?: Record<string, string> }>(), {
  errors: () => ({}),
})
const model = defineModel<CustomLink[]>({ required: true })

const id = useId()
const touched = reactive(new Set<string>())

function problem(link: CustomLink) {
  if (touched.has(link.id)) {
    if (!link.title.trim()) return 'Give the link a title.'
    if (!normaliseWebUrl(link.url)) return 'Enter a valid web address, e.g. https://cal.com/you.'
  }
  return props.errors[`customLinks.${link.id}`] ?? ''
}

function add() {
  model.value = [...model.value, { id: newId('lnk'), title: '', url: '', icon: 'pi pi-link' }]
}

function remove(link: CustomLink) {
  if ((link.title || link.url) && !confirmAction(`Remove the link “${link.title || link.url}”?`))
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
      icon="pi pi-link"
      title="No links yet"
      text="Add buttons for your booking page, shop, portfolio or anything else."
    />
    <ul v-else class="profiles-rows">
      <li v-for="(link, index) in model" :key="link.id" class="profiles-row">
        <div class="profiles-row-fields is-custom">
          <div class="people-field profiles-icon-field">
            <label :for="`${id}-${link.id}-icon`" class="visually-hidden">Icon</label>
            <Select
              v-model="link.icon"
              :input-id="`${id}-${link.id}-icon`"
              :options="LINK_ICONS"
              option-label="label"
              option-value="value"
              class="kedak-select profiles-icon-select"
              aria-label="Icon"
            >
              <template #value="{ value }">
                <i :class="value || 'pi pi-link'" aria-hidden="true"></i>
                <span class="visually-hidden">{{
                  LINK_ICONS.find((item) => item.value === value)?.label
                }}</span>
              </template>
              <template #option="{ option }">
                <span class="profiles-icon-option"
                  ><i :class="option.value" aria-hidden="true"></i>{{ option.label }}</span
                >
              </template>
            </Select>
          </div>
          <div class="people-field">
            <label :for="`${id}-${link.id}-title`" class="visually-hidden">Link title</label>
            <InputText
              :id="`${id}-${link.id}-title`"
              v-model="link.title"
              placeholder="Title, e.g. Book a meeting"
              maxlength="60"
              :invalid="Boolean(problem(link)) && !link.title.trim()"
              @blur="touched.add(link.id)"
            />
          </div>
          <div class="people-field profiles-url-field">
            <label :for="`${id}-${link.id}-url`" class="visually-hidden">Link address</label>
            <InputText
              :id="`${id}-${link.id}-url`"
              v-model="link.url"
              type="url"
              inputmode="url"
              placeholder="https://"
              :invalid="Boolean(problem(link)) && Boolean(link.title.trim())"
              @blur="touched.add(link.id)"
            />
          </div>
          <small v-if="problem(link)" class="ops-field-error profiles-row-error" role="alert">{{
            problem(link)
          }}</small>
        </div>
        <div class="profiles-row-tools">
          <ReorderButtons
            :index="index"
            :count="model.length"
            :label="link.title || 'link'"
            @move="move(index, $event)"
          />
          <button
            type="button"
            class="profiles-icon-button is-danger"
            :aria-label="`Remove ${link.title || 'link'}`"
            @click="remove(link)"
          >
            <i class="pi pi-trash" aria-hidden="true"></i>
          </button>
        </div>
      </li>
    </ul>
    <Button
      type="button"
      class="kedak-outline-action profiles-add-button"
      severity="secondary"
      outlined
      icon="pi pi-plus"
      label="Add link"
      :disabled="model.length >= LINKS_MAX"
      @click="add"
    />
  </div>
</template>
