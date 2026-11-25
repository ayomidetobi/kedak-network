<script setup lang="ts">
import { ref, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import { useSubmitLead } from '../../../queries/leads'
import type { LeadSubmission, Profile } from '../../../types/network'
import LeadForm from './LeadForm.vue'

/** "Exchange contact": the visitor leaves their details for the profile owner (bottom sheet on phones). */
const props = defineProps<{ accountId: string; profile: Profile }>()
const visible = defineModel<boolean>('visible', { required: true })
const emit = defineEmits<{ sent: [] }>()

const submit = useSubmitLead()
const sent = ref(false)
const formKey = ref(0)
watch(visible, (open) => {
  if (open && !sent.value) submit.reset()
})

async function onSubmit(submission: LeadSubmission) {
  try {
    await submit.mutateAsync({ accountId: props.accountId, profile: props.profile, submission })
    sent.value = true
    emit('sent')
  } catch {
    // Shown by the form (field messages and the example-profile notice).
  }
}

function sendAnother() {
  sent.value = false
  submit.reset()
  formKey.value += 1
}
const firstName = (name: string) => name.split(' ')[0] || name
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    position="bottom"
    header="Exchange contact"
    class="profiles-dialog profiles-sheet"
    :style="{ width: 'min(460px, 100vw)' }"
    :draggable="false"
  >
    <div v-if="sent" class="profiles-sent" role="status">
      <span class="icon-tile" aria-hidden="true"><i class="pi pi-check"></i></span>
      <strong>Details sent to {{ firstName(props.profile.fullName) }}</strong>
      <small>They’ll be in touch. Save their contact too, so you have each other’s details.</small>
      <div class="profiles-dialog-actions">
        <Button class="kedak-action" label="Done" @click="visible = false" />
        <button type="button" class="settings-link" @click="sendAnother">
          Send different details
        </button>
      </div>
    </div>
    <LeadForm
      v-else
      :key="formKey"
      :settings="props.profile.leadCapture"
      :owner-name="props.profile.fullName"
      :submitting="submit.isPending.value"
      :error="submit.error.value"
      @submit="onSubmit"
    />
  </Dialog>
</template>
