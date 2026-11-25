<script setup lang="ts">
import { ref } from 'vue'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import ActionButton from '../../../components/ActionButton.vue'
import { useCreateTag } from '../../../queries/contacts'
import { errorMessage, fieldError } from '../../../services/errors'
import { TAG_COLOURS } from '../../../services/contacts'
import type { Tag, TagColour } from '../../../types/network'
import TagChip from './TagChip.vue'
import TagColourPicker from './TagColourPicker.vue'

/**
 * Choose tags: every tag is a toggle pill; "New tag" creates one inline and selects it.
 * v-model is the selected tag ids. `busy` disables toggles while the parent saves.
 */
const selected = defineModel<string[]>({ required: true })
const props = withDefaults(
  defineProps<{ tags: Tag[]; loading?: boolean; busy?: boolean; idPrefix?: string }>(),
  { loading: false, busy: false, idPrefix: 'tag-picker' },
)

function toggle(id: string) {
  if (props.busy) return
  selected.value = selected.value.includes(id)
    ? selected.value.filter((tagId) => tagId !== id)
    : [...selected.value, id]
}

const creating = ref(false)
const name = ref('')
const colour = ref<TagColour>('copper')
const error = ref<unknown>(null)
const createTag = useCreateTag()

function openCreate() {
  creating.value = true
  name.value = ''
  colour.value = TAG_COLOURS[props.tags.length % TAG_COLOURS.length]!
  error.value = null
}

async function create() {
  error.value = null
  try {
    const tag = await createTag.mutateAsync({ name: name.value, colour: colour.value })
    selected.value = [...selected.value, tag.id]
    creating.value = false
  } catch (problem) {
    error.value = problem
  }
}
</script>

<template>
  <div class="conn-tag-picker">
    <div class="conn-tag-list" role="group" aria-label="Tags">
      <template v-if="props.loading">
        <TagChip v-for="index in 3" :key="index" loading />
      </template>
      <template v-else>
        <TagChip
          v-for="tag in props.tags"
          :key="tag.id"
          as="button"
          :name="tag.name"
          :colour="tag.colour"
          :pressed="selected.includes(tag.id)"
          :disabled="props.busy"
          @click="toggle(tag.id)"
        />
        <button
          v-if="!creating"
          type="button"
          class="conn-tag-add"
          :aria-expanded="creating"
          @click="openCreate"
        >
          <i class="pi pi-plus" aria-hidden="true"></i> New tag
        </button>
      </template>
    </div>
    <p v-if="!props.loading && !props.tags.length && !creating" class="settings-note">
      <i class="pi pi-info-circle" aria-hidden="true"></i>
      <span>No tags yet. Create one to group contacts (e.g. Client, Event, Follow up).</span>
    </p>

    <div
      v-if="creating"
      class="conn-tag-create"
      role="group"
      aria-label="New tag"
      @keydown.enter.prevent="create"
    >
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="`${props.idPrefix}-name`"
            v-model="name"
            maxlength="24"
            :invalid="Boolean(fieldError(error, 'name'))"
            autofocus
          />
          <label :for="`${props.idPrefix}-name`">Tag name</label>
        </FloatLabel>
        <small v-if="fieldError(error, 'name')" class="ops-field-error" role="alert">
          {{ fieldError(error, 'name') }}
        </small>
      </div>
      <TagColourPicker v-model="colour" label="Tag colour" />
      <p v-if="error && !fieldError(error, 'name')" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errorMessage(error) }}
      </p>
      <div class="conn-row-actions">
        <ActionButton
          kind="save"
          type="button"
          label="Create tag"
          compact
          :loading="createTag.isPending.value"
          @click="create"
        />
        <ActionButton kind="cancel" compact @click="creating = false" />
      </div>
    </div>
  </div>
</template>
