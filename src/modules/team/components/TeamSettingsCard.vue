<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import PendingIntegration from '../../../components/PendingIntegration.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useChangePlan, useUpdateTeam } from '../../../queries/team'
import { errorMessage, fieldError, isPending } from '../../../services/errors'
import type { Team } from '../../../types/network'
import { PLAN_LABELS } from '../meta'
import LockedNote from './LockedNote.vue'

/** Rename the team, see seats, and request a plan change (billing needs the server). */
const props = withDefaults(
  defineProps<{ team?: Team | null; seatsUsed?: number; canManage?: boolean; loading?: boolean }>(),
  {
    team: null,
    seatsUsed: 0,
    canManage: false,
    loading: false,
  },
)

const toast = useToast()
const update = useUpdateTeam()
const changePlan = useChangePlan()
const name = ref(props.team?.name ?? '')
watch(
  () => props.team?.name,
  (value) => (name.value = value ?? ''),
)
const plan = ref<Team['plan']>(props.team?.plan ?? 'starter')
watch(
  () => props.team?.plan,
  (value) => (plan.value = value ?? 'starter'),
)
const planOptions = (Object.keys(PLAN_LABELS) as Team['plan'][]).map((value) => ({
  value,
  label: PLAN_LABELS[value],
}))
const nameError = computed(
  () =>
    fieldError(update.error.value, 'name') ||
    (update.error.value ? errorMessage(update.error.value) : ''),
)

async function rename() {
  const team = await update.mutateAsync({ name: name.value }).catch(() => null)
  if (team) toast.add({ severity: 'success', summary: 'Team name saved', life: 2400 })
}

function requestPlan() {
  changePlan.reset()
  changePlan.mutate(plan.value)
}
</script>

<template>
  <section class="info-card ops-panel" aria-labelledby="team-settings-title">
    <h2 id="team-settings-title">Team settings</h2>
    <form class="connect-form-row" novalidate @submit.prevent="rename">
      <div class="people-field">
        <FloatLabel class="checkout-float-label" variant="in">
          <InputText
            id="team-settings-name"
            v-model="name"
            :disabled="!canManage || loading"
            :invalid="Boolean(nameError)"
          />
          <label for="team-settings-name">Team name</label>
        </FloatLabel>
        <small v-if="nameError" class="ops-field-error" role="alert">{{ nameError }}</small>
      </div>
      <ActionButton
        v-if="canManage"
        kind="save"
        :loading="update.isPending.value"
        :disabled="name.trim() === team?.name"
      />
    </form>

    <dl class="team-facts">
      <div>
        <dt>Seats</dt>
        <dd>
          <SkeletonText v-if="loading || !team" width="5rem" />
          <template v-else>{{ seatsUsed }} of {{ team.seats }} used</template>
        </dd>
      </div>
      <div>
        <dt>Plan</dt>
        <dd>
          <SkeletonText v-if="loading || !team" width="4rem" />
          <template v-else>{{ PLAN_LABELS[team.plan] }}</template>
        </dd>
      </div>
    </dl>

    <div v-if="canManage" class="team-plan-row">
      <div class="people-field">
        <span id="team-plan-label" class="people-label">Change plan</span>
        <Select
          v-model="plan"
          :options="planOptions"
          option-label="label"
          option-value="value"
          class="kedak-select"
          aria-labelledby="team-plan-label"
        />
      </div>
      <ActionButton
        kind="edit"
        icon="pi pi-arrow-right-arrow-left"
        label="Request change"
        :loading="changePlan.isPending.value"
        :disabled="plan === team?.plan"
        @click="requestPlan"
      />
    </div>
    <PendingIntegration
      v-if="isPending(changePlan.error.value)"
      feature="Plan changes"
      doc="team"
      compact
    >
      Plans and seats are billed through Kedak, so changes happen on the server once the API is
      live. Your team stays on {{ team ? PLAN_LABELS[team.plan] : 'its plan' }} for now.
    </PendingIntegration>
    <p v-else-if="changePlan.error.value" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i
      >{{ errorMessage(changePlan.error.value) }}
    </p>
    <LockedNote v-if="!canManage && !loading"
      >Only the team owner can rename the team or change its plan.</LockedNote
    >
  </section>
</template>
