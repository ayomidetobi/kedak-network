<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import FloatLabel from 'primevue/floatlabel'
import Textarea from 'primevue/textarea'
import ActionButton from '../../../../components/ActionButton.vue'

/**
 * Confirm dialog for staff actions that record a reason in the audit log (suspend, unpublish a
 * profile, hide it from people search...). The dialog is the confirmation: nothing happens until
 * the person presses the action button. `required` blocks the button until a reason is typed.
 * Close it yourself on success; on failure pass `error` (or `fieldError`) and it stays open.
 */
const props = withDefaults(
  defineProps<{
    title: string
    actionLabel: string
    actionIcon?: string
    /** Red action (suspend, unpublish) instead of the solid copper one. */
    danger?: boolean
    required?: boolean
    reasonLabel?: string
    loading?: boolean
    error?: string
    fieldError?: string
  }>(),
  {
    actionIcon: 'pi pi-check',
    danger: false,
    required: true,
    reasonLabel: 'Reason (kept in the audit log)',
    loading: false,
    error: '',
    fieldError: '',
  },
)
const emit = defineEmits<{ confirm: [reason: string] }>()
const visible = defineModel<boolean>('visible', { default: false })

const reason = ref('')
const touched = ref(false)
const inputId = useId()
watch(visible, (open) => {
  if (open) {
    reason.value = ''
    touched.value = false
  }
})
const missing = computed(() => props.required && !reason.value.trim())
const shownFieldError = computed(
  () => props.fieldError || (touched.value && missing.value ? 'Add a reason.' : ''),
)

function submit() {
  touched.value = true
  if (missing.value || props.loading) return
  emit('confirm', reason.value.trim())
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="props.title"
    class="profiles-dialog ops-confirm-dialog"
    :style="{ width: 'min(500px, calc(100vw - 32px))' }"
    :draggable="false"
  >
    <form class="profiles-dialog-form" novalidate @submit.prevent="submit">
      <div class="ops-confirm-copy"><slot /></div>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <Textarea
            :id="inputId"
            v-model="reason"
            rows="3"
            maxlength="500"
            auto-resize
            :invalid="Boolean(shownFieldError)"
          />
          <label :for="inputId"
            >{{ props.reasonLabel }}{{ props.required ? '' : ' (optional)' }}</label
          >
        </FloatLabel>
        <small v-if="shownFieldError" class="ops-field-error">{{ shownFieldError }}</small>
      </div>
      <p v-if="props.error" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ props.error }}</span>
      </p>
      <div class="profiles-dialog-actions">
        <ActionButton
          v-if="props.danger"
          kind="delete"
          type="submit"
          :icon="props.actionIcon"
          :label="props.actionLabel"
          :loading="props.loading"
        />
        <Button
          v-else
          type="submit"
          class="kedak-action"
          :icon="props.actionIcon"
          :label="props.actionLabel"
          :loading="props.loading"
        />
        <ActionButton kind="cancel" type="button" @click="visible = false" />
      </div>
    </form>
  </Dialog>
</template>
