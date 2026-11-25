<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import Select from 'primevue/select'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import EmptyState from '../../../components/EmptyState.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useAssignTeamCard, useTeamCards } from '../../../queries/team'
import { errorMessage } from '../../../services/errors'
import type { TeamMember } from '../../../types/network'
import { confirmAction } from '../../../utils/format'
import { CARD_STATUS_META } from '../meta'
import { useOptionalRoute } from '../useTeamAccess'
import LockedNote from './LockedNote.vue'

/** Smart cards assigned to one member, with assign (free cards) and unassign. */
const props = withDefaults(defineProps<{ member?: TeamMember; canManage?: boolean }>(), {
  member: undefined,
  canManage: false,
})
const toast = useToast()
const cards = useTeamCards()
const assign = useAssignTeamCard()
const optionalRoute = useOptionalRoute()

const assigned = computed(() =>
  (cards.data.value ?? []).filter((card) => card.memberId === props.member?.id),
)
const free = computed(() =>
  (cards.data.value ?? [])
    .filter((card) => !card.memberId && card.status !== 'lost' && card.status !== 'deactivated')
    .map((card) => ({ value: card.id, label: `${card.serial} · ${card.finish}` })),
)
const pick = ref<string | null>(null)
const workingId = ref<string | null>(null)

async function assignCard() {
  if (!pick.value || !props.member) return
  workingId.value = pick.value
  const card = await assign
    .mutateAsync({ cardId: pick.value, memberId: props.member.id })
    .catch(() => null)
  workingId.value = null
  if (card) {
    pick.value = null
    toast.add({
      severity: 'success',
      summary: `Card assigned to ${props.member.fullName}`,
      life: 2400,
    })
  }
}

async function unassign(cardId: string, serial: string) {
  if (
    !confirmAction(
      `Unassign ${serial} from ${props.member?.fullName}? The card stops opening their profile.`,
    )
  )
    return
  workingId.value = cardId
  const card = await assign.mutateAsync({ cardId, memberId: null }).catch(() => null)
  workingId.value = null
  if (card) toast.add({ severity: 'success', summary: 'Card unassigned', life: 2400 })
}
</script>

<template>
  <section class="info-card ops-panel" aria-labelledby="member-cards-title">
    <h2 id="member-cards-title">Smart cards</h2>
    <ul v-if="cards.isPending.value || !member" class="connect-mini-list">
      <SkeletonRows :rows="1" label="Loading cards">
        <li class="connect-mini-row">
          <span class="icon-tile icon-tile--small" aria-hidden="true"
            ><i class="pi pi-credit-card"></i
          ></span>
          <span
            ><strong><SkeletonText width="8rem" /></strong
            ><small><SkeletonText width="6rem" /></small
          ></span>
        </li>
      </SkeletonRows>
    </ul>
    <p v-else-if="cards.error.value" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i
      >{{ errorMessage(cards.error.value) }}
    </p>
    <EmptyState
      v-else-if="!assigned.length"
      icon="pi pi-credit-card"
      title="No card assigned"
      :text="
        member.status === 'active'
          ? 'Assign a free card so their taps open their profile.'
          : 'Cards can be assigned once the member is active.'
      "
    />
    <ul v-else class="connect-mini-list">
      <li v-for="card in assigned" :key="card.id" class="connect-mini-row team-card-mini">
        <span class="icon-tile icon-tile--small" aria-hidden="true"
          ><i class="pi pi-credit-card"></i
        ></span>
        <span>
          <strong>
            <RouterLink
              v-if="optionalRoute('nfc-card', { id: card.id })"
              :to="optionalRoute('nfc-card', { id: card.id })!"
            >
              {{ card.serial }}
            </RouterLink>
            <template v-else>{{ card.serial }}</template>
          </strong>
          <small>{{ card.finish }} · {{ card.label }} · {{ card.taps }} taps</small>
        </span>
        <span
          class="settings-badge"
          :class="{ 'is-ok': card.status === 'active', 'is-warn': card.status === 'lost' }"
        >
          {{ CARD_STATUS_META[card.status].label }}
        </span>
        <ActionButton
          v-if="canManage"
          kind="delete"
          icon="pi pi-times"
          label="Unassign"
          compact
          class="person-danger-soft"
          :loading="workingId === card.id"
          @click="unassign(card.id, card.serial)"
        />
      </li>
    </ul>

    <form
      v-if="canManage && member?.status === 'active' && !cards.isPending.value"
      class="connect-form-row team-assign-row"
      @submit.prevent="assignCard"
    >
      <div class="people-field">
        <span id="member-card-pick" class="people-label">Assign a free card</span>
        <Select
          v-model="pick"
          :options="free"
          option-label="label"
          option-value="value"
          class="kedak-select"
          aria-labelledby="member-card-pick"
          :placeholder="free.length ? 'Choose a card' : 'No free cards'"
          :disabled="!free.length"
        />
      </div>
      <ActionButton
        kind="save"
        icon="pi pi-link"
        label="Assign"
        :disabled="!pick"
        :loading="Boolean(workingId && workingId === pick)"
      />
    </form>
    <p v-if="assign.error.value" class="upload-error" role="alert">
      <i class="pi pi-exclamation-circle" aria-hidden="true"></i
      >{{ errorMessage(assign.error.value) }}
    </p>
    <LockedNote v-if="!canManage">Only admins and owners can assign cards.</LockedNote>
  </section>
</template>
