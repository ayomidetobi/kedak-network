<script setup lang="ts">
import { nextTick, ref, useId } from 'vue'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import ActionButton from '../../../components/ActionButton.vue'
import EmptyState from '../../../components/EmptyState.vue'
import { useUploadFile } from '../../../queries/profiles'
import { errorMessage } from '../../../services/errors'
import type { ProfileFile } from '../../../types/network'
import { confirmAction, formatBytes } from '../../../utils/format'
import { fileIcon, fileKind, moveItem, newId } from '../utils'
import ReorderButtons from './ReorderButtons.vue'

/** Downloadable files (brochure, CV, price list): upload, rename, reorder, delete. */
const model = defineModel<ProfileFile[]>({ required: true })

const id = useId()
const input = ref<HTMLInputElement | null>(null)
const upload = useUploadFile()
const busy = ref(false)
const problems = ref<string[]>([])
const renaming = ref<string | null>(null)
const renameValue = ref('')
const renameError = ref('')

async function onFiles(event: Event) {
  const target = event.target as HTMLInputElement
  const files = Array.from(target.files ?? [])
  target.value = ''
  problems.value = []
  busy.value = true
  for (const file of files) {
    try {
      const stored = await upload.mutateAsync(file)
      model.value = [...model.value, { id: newId('fil'), ...stored }]
    } catch (err) {
      problems.value.push(`${file.name}: ${errorMessage(err)}`)
    }
  }
  busy.value = false
}

async function startRename(file: ProfileFile) {
  renaming.value = file.id
  renameValue.value = file.name
  renameError.value = ''
  await nextTick()
  document.getElementById(`${id}-rename`)?.focus()
}

function saveRename(file: ProfileFile) {
  const name = renameValue.value.trim()
  if (!name) {
    renameError.value = 'Enter a file name.'
    return
  }
  file.name = name.slice(0, 120)
  renaming.value = null
}

function remove(file: ProfileFile) {
  if (!confirmAction(`Delete “${file.name}”? Visitors won’t be able to download it any more.`))
    return
  model.value = model.value.filter((item) => item.id !== file.id)
}
</script>

<template>
  <div class="profiles-editor-list">
    <EmptyState
      v-if="!model.length"
      icon="pi pi-file"
      title="No files yet"
      text="Share a brochure, CV, menu or price list for visitors to download."
    />
    <ul v-else class="profiles-rows">
      <li v-for="(file, index) in model" :key="file.id" class="profiles-row">
        <span class="icon-tile icon-tile--small" aria-hidden="true"
          ><i :class="fileIcon(file.type)"></i
        ></span>
        <div class="profiles-row-fields">
          <form
            v-if="renaming === file.id"
            class="profiles-rename"
            novalidate
            @submit.prevent="saveRename(file)"
          >
            <div class="people-field">
              <label :for="`${id}-rename`" class="visually-hidden">File name</label>
              <InputText
                :id="`${id}-rename`"
                v-model="renameValue"
                :invalid="Boolean(renameError)"
                @keydown.esc="renaming = null"
              />
              <small v-if="renameError" class="ops-field-error" role="alert">{{
                renameError
              }}</small>
            </div>
            <ActionButton kind="save" compact label="Rename" />
            <ActionButton kind="cancel" compact @click="renaming = null" />
          </form>
          <template v-else>
            <strong class="profiles-file-name">{{ file.name }}</strong>
            <small class="profiles-hint"
              >{{ fileKind(file.name, file.type) }} · {{ formatBytes(file.size) }}</small
            >
          </template>
        </div>
        <div v-if="renaming !== file.id" class="profiles-row-tools">
          <button
            type="button"
            class="profiles-icon-button"
            :aria-label="`Rename ${file.name}`"
            @click="startRename(file)"
          >
            <i class="pi pi-pencil" aria-hidden="true"></i>
          </button>
          <ReorderButtons
            :index="index"
            :count="model.length"
            :label="file.name"
            @move="model = moveItem(model, index, $event)"
          />
          <button
            type="button"
            class="profiles-icon-button is-danger"
            :aria-label="`Delete ${file.name}`"
            @click="remove(file)"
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
      multiple
      class="visually-hidden"
      tabindex="-1"
      aria-label="Upload files"
      @change="onFiles"
    />
    <p v-for="message in problems" :key="message" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ message }}</span>
    </p>
    <Button
      type="button"
      class="kedak-outline-action profiles-add-button"
      severity="secondary"
      outlined
      icon="pi pi-upload"
      label="Upload files"
      :loading="busy"
      :disabled="model.length >= 10"
      @click="input?.click()"
    />
    <small class="profiles-hint">Up to 10 files, 10 MB each.</small>
  </div>
</template>
