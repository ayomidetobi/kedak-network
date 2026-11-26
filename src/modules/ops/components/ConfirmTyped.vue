<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import Dialog from 'primevue/dialog'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import ActionButton from '../../../components/ActionButton.vue'

/**
 * Type-to-confirm dialog for deletes and other irreversible actions: the action button only
 * enables once the person types `phrase` exactly (an email, a serial, a team name…).
 *
 *   <ConfirmTyped v-model:visible="confirming" title="Delete this card?"
 *     :phrase="card.serial" action-label="Delete card" :loading="remove.isPending.value"
 *     :error="removeError" @confirm="remove.mutate(card.id)">
 *     This removes {{ card.serial }} from the inventory. It can't be undone.
 *   </ConfirmTyped>
 *
 * Close it yourself on success (`confirming = false`); on failure pass `error` and it stays open.
 */
const props = withDefaults(
  defineProps<{
    title: string
    /** What the person must type, shown in the label. */
    phrase: string
    actionLabel?: string
    loading?: boolean
    error?: string
  }>(),
  { actionLabel: 'Delete', loading: false, error: '' },
)
const emit = defineEmits<{ confirm: [] }>()
const visible = defineModel<boolean>('visible', { default: false })

const typed = ref('')
const inputId = useId()
watch(visible, (open) => {
  if (open) typed.value = ''
})
const matches = computed(() => typed.value.trim() === props.phrase.trim())

function submit() {
  if (matches.value && !props.loading) emit('confirm')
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
          <InputText :id="inputId" v-model="typed" autocomplete="off" spellcheck="false" />
          <label :for="inputId">Type {{ props.phrase }} to confirm</label>
        </FloatLabel>
      </div>
      <p v-if="props.error" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ props.error }}</span>
      </p>
      <div class="profiles-dialog-actions">
        <ActionButton
          kind="delete"
          type="submit"
          :label="props.actionLabel"
          :disabled="!matches"
          :loading="props.loading"
        />
        <ActionButton kind="cancel" type="button" @click="visible = false" />
      </div>
    </form>
  </Dialog>
</template>
