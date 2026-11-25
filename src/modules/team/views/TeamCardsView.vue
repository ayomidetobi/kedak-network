<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import StatTile from '../../../components/StatTile.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import {
  useAssignTeamCard,
  useSetTeamCardStatus,
  useTeamCards,
  useTeamMembers,
} from '../../../queries/team'
import { errorMessage } from '../../../services/errors'
import type { CardStatus, NfcCard } from '../../../types/network'
import { confirmAction } from '../../../utils/format'
import LockedNote from '../components/LockedNote.vue'
import TeamCardRow from '../components/TeamCardRow.vue'
import TeamGate from '../components/TeamGate.vue'
import TextButton from '../components/TextButton.vue'
import { CARD_STATUS_META } from '../meta'
import { useDebounced, useOptionalRoute, useTeamAccess } from '../useTeamAccess'

/** The team's smart cards: who holds which card, and lost or deactivated cards. */
const toast = useToast()
const { hasTeam, can } = useTeamAccess()
const optionalRoute = useOptionalRoute()
const cards = useTeamCards(hasTeam)
const members = useTeamMembers({})

const search = ref('')
const q = useDebounced(search)
const status = ref<CardStatus | null>(null)
const all = computed(() => cards.data.value ?? [])
const names = computed(
  () => new Map((members.data.value ?? []).map((member) => [member.id, member.fullName])),
)
const rows = computed(() => {
  const query = q.value.trim().toLowerCase()
  return all.value.filter((card) => {
    if (status.value && card.status !== status.value) return false
    if (!query) return true
    return [card.serial, card.label, card.finish, names.value.get(card.memberId ?? '') ?? ''].some(
      (value) => value.toLowerCase().includes(query),
    )
  })
})
const countOf = (value: CardStatus) => all.value.filter((card) => card.status === value).length
const memberOptions = computed(() => [
  { value: null as string | null, label: 'Unassigned', disabled: false },
  ...(members.data.value ?? [])
    .filter((member) => member.status !== 'invited')
    .map((member) => ({
      value: member.id as string | null,
      label: member.status === 'active' ? member.fullName : member.fullName + ' (suspended)',
      disabled: member.status !== 'active',
    })),
])

const assign = useAssignTeamCard()
const setStatus = useSetTeamCardStatus()
const busyId = ref<string | null>(null)

async function assignCard(card: NfcCard, memberId: string | null) {
  if (memberId === card.memberId) return
  const current = names.value.get(card.memberId ?? '')
  if (
    current &&
    !confirmAction(
      `Move ${card.serial} away from ${current}? Their taps will stop opening their profile.`,
    )
  ) {
    return
  }
  busyId.value = card.id
  const updated = await assign.mutateAsync({ cardId: card.id, memberId }).catch(() => null)
  busyId.value = null
  if (updated) {
    toast.add({
      severity: 'success',
      summary: memberId
        ? `${card.serial} assigned to ${names.value.get(memberId)}`
        : `${card.serial} unassigned`,
      life: 2400,
    })
  }
}

async function changeStatus(card: NfcCard, next: CardStatus) {
  const label = CARD_STATUS_META[next].label.toLowerCase()
  if (
    (next === 'lost' || next === 'deactivated') &&
    !confirmAction(`Mark ${card.serial} as ${label}? Taps stop opening a profile.`)
  ) {
    return
  }
  busyId.value = card.id
  const updated = await setStatus.mutateAsync({ cardId: card.id, status: next }).catch(() => null)
  busyId.value = null
  if (updated)
    toast.add({
      severity: 'success',
      summary: `${card.serial} is ${CARD_STATUS_META[updated.status].label.toLowerCase()}`,
      life: 2400,
    })
}

const actionError = computed(() => assign.error.value ?? setStatus.error.value)
const registerRoute = computed(() => optionalRoute('nfc-cards'))
const STAT_TILES: { value: CardStatus | null; label: string; icon: string }[] = [
  { value: null, label: 'All cards', icon: 'pi pi-th-large' },
  { value: 'active', label: 'Active', icon: 'pi pi-check-circle' },
  { value: 'unassigned', label: 'Unassigned', icon: 'pi pi-inbox' },
  { value: 'lost', label: 'Lost', icon: 'pi pi-exclamation-triangle' },
  { value: 'deactivated', label: 'Deactivated', icon: 'pi pi-ban' },
]
</script>

<template>
  <main class="journey-main ops-main connect-page team-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / TEAM / CARDS"
      title="Team cards."
      intro="Every Kedak card your team holds: who it opens, and which ones are lost."
    >
      <template v-if="hasTeam && registerRoute" #actions>
        <Button
          as="router-link"
          :to="registerRoute"
          class="kedak-action"
          icon="pi pi-plus"
          label="Register a card"
        />
      </template>
    </PageHeader>

    <TeamGate>
      <div class="ops-stats connect-stats team-card-stats">
        <StatTile
          v-for="tile in STAT_TILES"
          :key="tile.label"
          :icon="tile.icon"
          :label="tile.label"
          :value="tile.value ? countOf(tile.value) : all.length"
          :loading="cards.isPending.value"
          :active="status === tile.value"
          @select="status = tile.value"
        />
      </div>

      <section class="info-card ops-panel" aria-labelledby="team-cards-title">
        <div class="ops-queue-head people-head team-list-head">
          <h2 id="team-cards-title">Cards</h2>
          <label class="ops-search">
            <i class="pi pi-search" aria-hidden="true"></i>
            <span class="visually-hidden">Search cards</span>
            <input v-model="search" type="search" placeholder="Search serial, label or member" />
          </label>
        </div>

        <p v-if="actionError" class="upload-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i>{{ errorMessage(actionError) }}
        </p>

        <NoticePanel
          v-if="cards.error.value"
          title="Cards couldn’t load."
          tone="warning"
          icon="pi pi-exclamation-triangle"
        >
          {{ errorMessage(cards.error.value) }}
        </NoticePanel>
        <div v-else class="team-table team-cards-table" role="list" aria-label="Team cards">
          <div class="team-table-head team-card-row" aria-hidden="true">
            <span>Card</span>
            <span>Finish</span>
            <span>Status</span>
            <span>Assigned to</span>
            <span class="is-numeric">Taps</span>
          </div>
          <SkeletonRows v-if="cards.isPending.value" :rows="5" label="Loading cards">
            <TeamCardRow loading />
          </SkeletonRows>
          <EmptyState
            v-else-if="!rows.length"
            icon="pi pi-credit-card"
            :title="all.length ? 'No cards match' : 'No cards registered yet'"
            :text="
              all.length
                ? 'Try another search or status.'
                : 'Register the serial printed on each card to assign it to a member.'
            "
          >
            <TextButton v-if="all.length" @click="((search = ''), (status = null))"
              >Clear filters</TextButton
            >
            <TextLink v-else-if="registerRoute" :to="registerRoute">Register a card</TextLink>
          </EmptyState>
          <template v-else>
            <TeamCardRow
              v-for="card in rows"
              :key="card.id"
              role="listitem"
              :card="card"
              :member-name="names.get(card.memberId ?? '')"
              :member-options="memberOptions"
              :can-manage="can('cards.manage')"
              :busy="busyId === card.id"
              :card-route="optionalRoute('nfc-card', { id: card.id })"
              @assign="(memberId: string | null) => assignCard(card, memberId)"
              @status="(next: CardStatus) => changeStatus(card, next)"
            />
          </template>
        </div>
        <p class="settings-note">
          <i class="pi pi-info-circle" aria-hidden="true"></i>
          <span
            >Cards are programmed with a Kedak link, so reassigning one only changes where it
            redirects. No rewrite needed.</span
          >
        </p>
        <LockedNote v-if="!can('cards.manage') && hasTeam"
          >Only admins and owners can assign cards or change their status.</LockedNote
        >
      </section>
    </TeamGate>
  </main>
</template>
