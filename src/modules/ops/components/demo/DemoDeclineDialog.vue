<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import Checkbox from 'primevue/checkbox'
import Dialog from 'primevue/dialog'
import FloatLabel from 'primevue/floatlabel'
import Textarea from 'primevue/textarea'
import ActionButton from '../../../../components/ActionButton.vue'
import { errorMessage, fieldError } from '../../../../services/errors'
import { DECLINE_NOTE_MAX } from '../../services/demoRequests'

/**
 * Decline a demo request. The note is kept on the request (staff only); it is emailed to the
 * requester only when "Send a short note" is ticked (off by default: emails cost money).
 * Emits `confirm`; close it yourself on success, pass `error` on failure.
 */
const props = withDefaults(defineProps<{ email: string; loading?: boolean; error?: unknown }>(), {
  loading: false,
  error: undefined,
})
const emit = defineEmits<{ confirm: [input: { note: string; sendNote: boolean }] }>()
const visible = defineModel<boolean>('visible', { default: false })

const noteId = useId()
const sendId = useId()
const note = ref('')
const sendNote = ref(false)
const local = ref('')
watch(visible, (open) => {
  if (open) {
    note.value = ''
    sendNote.value = false
    local.value = ''
  }
})
const noteError = computed(() => local.value || fieldError(props.error, 'note'))
const formError = computed(() =>
  props.error && !fieldError(props.error, 'note') ? errorMessage(props.error) : '',
)

function submit() {
  local.value = ''
  if (sendNote.value && !note.value.trim()) {
    local.value = 'Write the note to send.'
    return
  }
  if (note.value.length > DECLINE_NOTE_MAX) {
    local.value = `Keep the note under ${DECLINE_NOTE_MAX} characters.`
    return
  }
  if (!props.loading) emit('confirm', { note: note.value.trim(), sendNote: sendNote.value })
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Decline this request?"
    class="profiles-dialog ops-confirm-dialog"
    :style="{ width: 'min(520px, calc(100vw - 32px))' }"
    :draggable="false"
  >
    <form class="profiles-dialog-form" novalidate @submit.prevent="submit">
      <p class="ops-confirm-copy">
        {{ props.email }} won’t get a demo. Nothing is emailed unless you send a note.
      </p>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <Textarea
            :id="noteId"
            v-model="note"
            rows="3"
            auto-resize
            :maxlength="DECLINE_NOTE_MAX"
            :invalid="Boolean(noteError)"
          />
          <label :for="noteId">Note (optional)</label>
        </FloatLabel>
        <small v-if="noteError" class="ops-field-error">{{ noteError }}</small>
      </div>
      <label class="people-check" :for="sendId">
        <Checkbox v-model="sendNote" :input-id="sendId" binary />
        <span>Send a short note to {{ props.email }}</span>
      </label>
      <p v-if="formError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
      </p>
      <div class="profiles-dialog-actions">
        <ActionButton
          kind="delete"
          type="submit"
          icon="pi pi-times-circle"
          :label="sendNote ? 'Decline and send' : 'Decline'"
          :loading="props.loading"
        />
        <ActionButton kind="cancel" type="button" @click="visible = false" />
      </div>
    </form>
  </Dialog>
</template>
