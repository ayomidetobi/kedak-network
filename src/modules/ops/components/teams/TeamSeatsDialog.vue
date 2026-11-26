<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'
import { errorMessage, fieldError } from '../../../../services/errors'
import { MAX_TEAM_SEATS } from '../../services/teams'
import type { OpsTeam } from '../../types'

/** Admin: change a team's seats (not below its members) with a reason. Emits `confirm`. */
const props = withDefaults(defineProps<{ team: OpsTeam; loading?: boolean; error?: unknown }>(), {
  loading: false,
  error: undefined,
})
const emit = defineEmits<{ confirm: [input: { seats: number; reason: string }] }>()
const visible = defineModel<boolean>('visible', { default: false })

const id = useId()
const seats = ref('')
const reason = ref('')
const local = ref<Record<string, string>>({})
watch(visible, (open) => {
  if (!open) return
  seats.value = String(props.team.seats)
  reason.value = ''
  local.value = {}
})

const err = (field: string) => local.value[field] || fieldError(props.error, field)
const formError = computed(() =>
  props.error && !fieldError(props.error, 'seats') && !fieldError(props.error, 'reason')
    ? errorMessage(props.error)
    : '',
)

function submit() {
  local.value = {}
  const wanted = Number(seats.value)
  const used = props.team.seatsUsed
  if (!Number.isInteger(wanted) || wanted < 1) local.value.seats = 'Enter a whole number of seats.'
  else if (wanted < used) local.value.seats = `The team has ${used} members: at least ${used}.`
  else if (wanted > MAX_TEAM_SEATS) local.value.seats = `At most ${MAX_TEAM_SEATS} seats.`
  if (!reason.value.trim()) local.value.reason = 'Give a reason for the audit log.'
  if (Object.keys(local.value).length || props.loading) return
  emit('confirm', { seats: wanted, reason: reason.value.trim() })
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Change seats"
    class="profiles-dialog ops-team-dialog"
    :style="{ width: 'min(460px, calc(100vw - 32px))' }"
    :draggable="false"
  >
    <form class="profiles-dialog-form" novalidate @submit.prevent="submit">
      <p class="ops-confirm-copy">
        {{ props.team.name }} uses {{ props.team.seatsUsed }} of {{ props.team.seats }} seats. The
        subscription quantity changes with it.
      </p>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            :id="`${id}-seats`"
            v-model="seats"
            inputmode="numeric"
            autocomplete="off"
            :invalid="Boolean(err('seats'))"
          />
          <label :for="`${id}-seats`">Seats (at least {{ props.team.seatsUsed }})</label>
        </FloatLabel>
        <small v-if="err('seats')" class="ops-field-error" role="alert">{{ err('seats') }}</small>
      </div>
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <Textarea
            :id="`${id}-reason`"
            v-model="reason"
            rows="2"
            auto-resize
            maxlength="300"
            :invalid="Boolean(err('reason'))"
          />
          <label :for="`${id}-reason`">Reason</label>
        </FloatLabel>
        <small v-if="err('reason')" class="ops-field-error" role="alert">{{ err('reason') }}</small>
      </div>
      <p v-if="formError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ formError }}</span>
      </p>
      <div class="profiles-dialog-actions">
        <Button
          type="submit"
          class="kedak-action"
          icon="pi pi-check"
          label="Save seats"
          :loading="props.loading"
        />
        <button type="button" class="settings-link" @click="visible = false">Cancel</button>
      </div>
    </form>
  </Dialog>
</template>
