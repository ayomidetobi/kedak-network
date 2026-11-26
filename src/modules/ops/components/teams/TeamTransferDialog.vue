<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import FloatLabel from 'primevue/floatlabel'
import Textarea from 'primevue/textarea'
import { errorMessage, fieldError } from '../../../../services/errors'
import type { OpsTeam } from '../../types'

/** Admin: make another active member the owner (the old owner stays as admin). */
const props = withDefaults(defineProps<{ team: OpsTeam; loading?: boolean; error?: unknown }>(), {
  loading: false,
  error: undefined,
})
const emit = defineEmits<{ confirm: [input: { accountId: string; reason: string }] }>()
const visible = defineModel<boolean>('visible', { default: false })

const id = useId()
const selected = ref<string | null>(null)
const reason = ref('')
const local = ref('')
watch(visible, (open) => {
  if (!open) return
  selected.value = null
  reason.value = ''
  local.value = ''
})

const candidates = computed(() =>
  props.team.members.filter((m) => m.role !== 'owner' && m.status === 'active'),
)
const accountError = computed(() => local.value || fieldError(props.error, 'accountId'))
const formError = computed(() =>
  props.error && !fieldError(props.error, 'accountId') ? errorMessage(props.error) : '',
)

function submit() {
  local.value = ''
  if (!selected.value) {
    local.value = 'Choose the new owner.'
    return
  }
  if (props.loading) return
  emit('confirm', { accountId: selected.value, reason: reason.value.trim() })
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Transfer ownership"
    class="profiles-dialog ops-team-dialog"
    :style="{ width: 'min(480px, calc(100vw - 32px))' }"
    :draggable="false"
  >
    <form class="profiles-dialog-form" novalidate @submit.prevent="submit">
      <p class="ops-confirm-copy">
        The new owner manages the team and its billing. {{ props.team.owner.name }} stays on the
        team as an admin.
      </p>
      <fieldset class="ops-account-options">
        <legend class="people-label">New owner</legend>
        <label
          v-for="member in candidates"
          :key="member.id"
          class="people-check"
          :class="{ 'is-active': selected === member.id }"
        >
          <input v-model="selected" type="radio" :value="member.id" :name="`${id}-owner`" />
          <span
            ><strong>{{ member.name }}</strong
            ><small>{{ member.email }} · {{ member.role }}</small></span
          >
        </label>
      </fieldset>
      <small v-if="accountError" class="ops-field-error" role="alert">{{ accountError }}</small>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <Textarea :id="`${id}-reason`" v-model="reason" rows="2" auto-resize maxlength="300" />
          <label :for="`${id}-reason`">Reason (optional)</label>
        </FloatLabel>
      </div>
      <p v-if="formError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
      </p>
      <div class="profiles-dialog-actions">
        <Button
          type="submit"
          class="kedak-action"
          icon="pi pi-arrow-right-arrow-left"
          label="Transfer ownership"
          :loading="props.loading"
        />
        <button type="button" class="settings-link" @click="visible = false">Cancel</button>
      </div>
    </form>
  </Dialog>
</template>
