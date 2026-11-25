<script setup lang="ts">
import { ref } from 'vue'
import FloatLabel from 'primevue/floatlabel'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useAddNote, useDeleteNote } from '../../../queries/contacts'
import { errorMessage, fieldError } from '../../../services/errors'
import type { ContactNote } from '../../../types/network'
import { confirmAction, formatDateTime, formatRelative } from '../../../utils/format'

/** Private notes on a contact: add (validated by the service), list with times, delete. */
const props = withDefaults(
  defineProps<{ contactId: string; notes?: ContactNote[]; loading?: boolean }>(),
  { notes: () => [], loading: false },
)
const toast = useToast()
const addNote = useAddNote()
const deleteNote = useDeleteNote()
const body = ref('')
const error = ref<unknown>(null)
const deletingId = ref<string | null>(null)

async function add() {
  error.value = null
  try {
    await addNote.mutateAsync({ contactId: props.contactId, body: body.value })
    body.value = ''
    toast.add({ severity: 'success', summary: 'Note added', life: 2400 })
  } catch (problem) {
    error.value = problem
  }
}

async function remove(note: ContactNote) {
  if (!confirmAction('Delete this note? This can’t be undone.')) return
  deletingId.value = note.id
  try {
    await deleteNote.mutateAsync({ contactId: props.contactId, noteId: note.id })
    toast.add({ severity: 'success', summary: 'Note deleted', life: 2400 })
  } catch (problem) {
    error.value = problem
  } finally {
    deletingId.value = null
  }
}
</script>

<template>
  <section class="info-card ops-panel" aria-labelledby="notes-title">
    <div class="connect-card-head">
      <h2 id="notes-title">Private notes</h2>
      <span class="conn-muted"><i class="pi pi-lock" aria-hidden="true"></i> Only you</span>
    </div>
    <form class="conn-note-form" novalidate @submit.prevent="add">
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <Textarea
            id="note-body"
            v-model="body"
            rows="3"
            auto-resize
            maxlength="2000"
            :disabled="props.loading"
            :invalid="Boolean(fieldError(error, 'body'))"
          />
          <label for="note-body">Add a note (where you met, what to follow up…)</label>
        </FloatLabel>
        <small v-if="fieldError(error, 'body')" class="ops-field-error" role="alert">
          {{ fieldError(error, 'body') }}
        </small>
        <p v-else-if="error" class="upload-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errorMessage(error) }}
        </p>
      </div>
      <ActionButton
        kind="save"
        label="Add note"
        icon="pi pi-plus"
        compact
        :loading="addNote.isPending.value"
        :disabled="props.loading"
      />
    </form>

    <ul class="conn-notes">
      <SkeletonRows v-if="props.loading" :rows="2" label="Loading notes">
        <li class="conn-note">
          <p><SkeletonText width="16rem" /></p>
          <small><SkeletonText width="7rem" /></small>
        </li>
      </SkeletonRows>
      <li v-for="note in props.notes" v-else :key="note.id" class="conn-note">
        <p>{{ note.body }}</p>
        <div class="conn-note-meta">
          <small :title="formatDateTime(note.createdAt)">{{
            formatRelative(note.createdAt)
          }}</small>
          <button
            type="button"
            class="conn-icon-danger"
            :class="{ 'is-loading': deletingId === note.id }"
            :aria-label="`Delete note from ${formatDateTime(note.createdAt)}`"
            @click="remove(note)"
          >
            <i class="pi pi-trash" aria-hidden="true"></i>
          </button>
        </div>
      </li>
    </ul>
    <p v-if="!props.loading && !props.notes.length" class="conn-muted conn-empty-line">
      No notes yet.
    </p>
  </section>
</template>
