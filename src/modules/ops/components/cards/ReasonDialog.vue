<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import FloatLabel from 'primevue/floatlabel'
import Textarea from 'primevue/textarea'
import ActionButton from '../../../../components/ActionButton.vue'
import { errorMessage, fieldError } from '../../../../services/errors'

/**
 * Confirm an ops action with a reason for the audit log (release a card, suspend a team…).
 * `danger` makes the action the subtle red delete style; otherwise it is the solid main action.
 * Emits `confirm` with the reason; close it yourself on success, pass `error` on failure.
 */
const props = withDefaults(
  defineProps<{
    title: string
    actionLabel: string
    actionIcon?: string
    danger?: boolean
    /** Reason required (else optional). */
    required?: boolean
    loading?: boolean
    error?: unknown
  }>(),
  { actionIcon: 'pi pi-check', danger: false, required: true, loading: false, error: undefined },
)
const emit = defineEmits<{ confirm: [reason: string] }>()
const visible = defineModel<boolean>('visible', { default: false })

const id = useId()
const reason = ref('')
const local = ref('')
watch(visible, (open) => {
  if (open) {
    reason.value = ''
    local.value = ''
  }
})
const reasonError = computed(() => local.value || fieldError(props.error, 'reason'))
const formError = computed(() =>
  props.error && !fieldError(props.error, 'reason') ? errorMessage(props.error) : '',
)

function submit() {
  local.value = ''
  if (props.required && !reason.value.trim()) {
    local.value = 'Give a reason for the audit log.'
    return
  }
  if (!props.loading) emit('confirm', reason.value.trim())
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="props.title"
    class="profiles-dialog ops-confirm-dialog"
    :style="{ width: 'min(480px, calc(100vw - 32px))' }"
    :draggable="false"
  >
    <form class="profiles-dialog-form" novalidate @submit.prevent="submit">
      <p class="ops-confirm-copy"><slot /></p>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <Textarea
            :id="`${id}-reason`"
            v-model="reason"
            rows="2"
            auto-resize
            maxlength="300"
            :invalid="Boolean(reasonError)"
          />
          <label :for="`${id}-reason`">Reason{{ props.required ? '' : ' (optional)' }}</label>
        </FloatLabel>
        <small v-if="reasonError" class="ops-field-error" role="alert">{{ reasonError }}</small>
      </div>
      <p v-if="formError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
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
        <ActionButton v-if="props.danger" kind="cancel" type="button" @click="visible = false" />
        <button v-else type="button" class="settings-link" @click="visible = false">Cancel</button>
      </div>
    </form>
  </Dialog>
</template>
