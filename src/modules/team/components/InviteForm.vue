<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import ActionButton from '../../../components/ActionButton.vue'
import { useInviteMember } from '../../../queries/team'
import { errorMessage, fieldError, ServiceError } from '../../../services/errors'
import type { TeamMember, TeamRoleKey } from '../../../types/network'
import { ROLE_META } from '../meta'

/**
 * Invite a colleague: name, email and role. Checks the email format and duplicates as you
 * type (against the loaded members); the service checks again, plus the seat limit.
 */
const props = withDefaults(
  defineProps<{ members?: TeamMember[]; canAssignRoles?: boolean; seatsLeft?: number }>(),
  { members: () => [], canAssignRoles: false, seatsLeft: 1 },
)
const emit = defineEmits<{ invited: [member: TeamMember]; cancel: [] }>()

const fullName = ref('')
const email = ref('')
const role = ref<TeamRoleKey>('member')
const submitted = ref(false)
const invite = useInviteMember()

const roleOptions = computed(() =>
  (['admin', 'manager', 'member'] as TeamRoleKey[])
    .filter((key) => props.canAssignRoles || key === 'member')
    .map((key) => ({ value: key, label: ROLE_META[key].label })),
)

const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const localErrors = computed(() => {
  const errors: Record<string, string> = {}
  if (fullName.value.trim().length < 2) errors.fullName = 'Enter their name.'
  const value = email.value.trim().toLowerCase()
  if (!EMAIL_RULE.test(value)) errors.email = 'Enter a valid email address.'
  else if (props.members.some((member) => member.email.toLowerCase() === value)) {
    errors.email = 'This person is already in your team.'
  }
  return errors
})

function errorFor(field: string) {
  if (submitted.value && localErrors.value[field]) return localErrors.value[field]
  return fieldError(invite.error.value, field)
}

const formError = computed(() => {
  const error = invite.error.value
  if (!error) return ''
  if (error instanceof ServiceError && Object.keys(error.fields).length) return ''
  return errorMessage(error)
})

async function submit() {
  submitted.value = true
  if (Object.keys(localErrors.value).length) return
  const member = await invite
    .mutateAsync({ fullName: fullName.value, email: email.value, role: role.value })
    .catch(() => null)
  if (!member) return
  fullName.value = ''
  email.value = ''
  role.value = 'member'
  submitted.value = false
  emit('invited', member)
}
</script>

<template>
  <form class="team-invite-form" novalidate @submit.prevent="submit">
    <div class="people-field">
      <FloatLabel class="checkout-float-label" variant="in">
        <InputText
          id="invite-name"
          v-model="fullName"
          autocomplete="off"
          :invalid="Boolean(errorFor('fullName'))"
        />
        <label for="invite-name">Full name</label>
      </FloatLabel>
      <small v-if="errorFor('fullName')" class="ops-field-error" role="alert">{{
        errorFor('fullName')
      }}</small>
    </div>
    <div class="people-field">
      <FloatLabel class="checkout-float-label" variant="in">
        <InputText
          id="invite-email"
          v-model="email"
          type="email"
          autocomplete="off"
          :invalid="Boolean(errorFor('email'))"
        />
        <label for="invite-email">Work email</label>
      </FloatLabel>
      <small v-if="errorFor('email')" class="ops-field-error" role="alert">{{
        errorFor('email')
      }}</small>
    </div>
    <div class="people-field">
      <span id="invite-role-label" class="people-label">Role</span>
      <Select
        v-model="role"
        :options="roleOptions"
        option-label="label"
        option-value="value"
        class="kedak-select"
        aria-labelledby="invite-role-label"
        :disabled="roleOptions.length < 2"
      />
      <small v-if="errorFor('role')" class="ops-field-error" role="alert">{{
        errorFor('role')
      }}</small>
    </div>
    <p v-if="!canAssignRoles" class="settings-note people-span">
      <i class="pi pi-lock" aria-hidden="true"></i>
      <span>Your role can invite people as Members. An admin can change their role later.</span>
    </p>
    <p v-if="formError" class="upload-error people-span" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i>{{ formError }}
    </p>
    <div class="people-add-actions people-span">
      <ActionButton kind="cancel" @click="emit('cancel')" />
      <Button
        type="submit"
        class="kedak-action"
        icon="pi pi-user-plus"
        label="Invite member"
        :loading="invite.isPending.value"
        :disabled="seatsLeft <= 0"
      />
    </div>
  </form>
</template>
