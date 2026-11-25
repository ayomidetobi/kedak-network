<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import CopyButton from '../../../components/CopyButton.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import StatTile from '../../../components/StatTile.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useCard, useRemoveCard, useSetCardStatus, useUpdateCard } from '../../../queries/sharing'
import {
  cardActions,
  cardUrl,
  MAX_CARD_LABEL,
  validateCardLabel,
  type CardAction,
} from '../../../services/cards'
import { NotFoundError, errorMessage, fieldError } from '../../../services/errors'
import { confirmAction, formatDate, formatNumber, formatRelative } from '../../../utils/format'
import CardVisual from '../components/CardVisual.vue'
import ProfilePicker from '../components/ProfilePicker.vue'
import { useCardAssignee } from '../composables/useCardAssignee'
import { CARD_ACTIONS, CARD_STATUS } from '../utils/cards'

/** One smart card: rename, choose the profile it opens, lose / deactivate / reactivate, remove. */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const id = computed(() => String(route.params.id ?? ''))
const query = useCard(id)
const card = computed(() => query.data.value ?? null)
const loading = computed(() => query.isPending.value)
const { profileOf, memberOf, profiles } = useCardAssignee()

const sortedProfiles = computed(() =>
  [...(profiles.data.value ?? [])].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary)),
)
/** Team cards (held by a member, no personal profile) are managed in Team cards. */
const isTeamCard = computed(() => Boolean(card.value?.memberId && !card.value.profileId))
const member = computed(() => (card.value ? memberOf(card.value) : null))
const assignedProfile = computed(() => (card.value ? profileOf(card.value) : null))
const teamCardsRoute = computed(() =>
  router.hasRoute('team-cards') ? { name: 'team-cards' } : null,
)

// Rename
const label = ref('')
const labelError = ref('')
const renaming = ref(false)
watch(card, (value) => value && !renaming.value && (label.value = value.label), { immediate: true })
const update = useUpdateCard()

async function saveLabel() {
  if (!card.value) return
  labelError.value =
    validateCardLabel(label.value) || (label.value.trim() ? '' : 'Enter a name for the card.')
  if (labelError.value) return
  renaming.value = true
  try {
    await update.mutateAsync({ id: card.value.id, patch: { label: label.value } })
    toast.add({ severity: 'success', summary: 'Card renamed', life: 2400 })
  } catch (error) {
    labelError.value = fieldError(error, 'label') || errorMessage(error)
  } finally {
    renaming.value = false
  }
}

// Assigned profile (saves on change)
const profileError = ref('')
const savingProfile = ref(false)
const profileModel = computed<string | null>({
  get: () => card.value?.profileId ?? null,
  set: (value) => void assignProfile(value),
})

async function assignProfile(profileId: string | null) {
  if (!card.value || profileId === card.value.profileId) return
  if (
    !profileId &&
    !confirmAction(
      'Unassign this card? Taps will show a “card not set up yet” page until you choose a profile.',
    )
  ) {
    return
  }
  savingProfile.value = true
  profileError.value = ''
  try {
    await update.mutateAsync({ id: card.value.id, patch: { profileId } })
    toast.add({
      severity: 'success',
      summary: profileId ? 'Card now opens this profile' : 'Card unassigned',
      life: 2400,
    })
  } catch (error) {
    profileError.value = errorMessage(error)
  } finally {
    savingProfile.value = false
  }
}

// Status
const setStatus = useSetCardStatus()
const statusError = ref('')
const working = ref<CardAction | null>(null)
async function changeStatus(action: CardAction) {
  if (!card.value || !confirmAction(CARD_ACTIONS[action].confirm)) return
  working.value = action
  statusError.value = ''
  try {
    await setStatus.mutateAsync({ id: card.value.id, action })
    toast.add({ severity: 'success', summary: CARD_ACTIONS[action].done, life: 2400 })
  } catch (error) {
    statusError.value = errorMessage(error)
  } finally {
    working.value = null
  }
}

// Remove
const remove = useRemoveCard()
async function removeCard() {
  if (!card.value) return
  if (
    !confirmAction(
      `Remove ${card.value.label} (${card.value.serial}) from your account? Its taps stop counting and you can register it again later.`,
    )
  ) {
    return
  }
  try {
    await remove.mutateAsync(card.value.id)
    toast.add({ severity: 'success', summary: 'Card removed', life: 2400 })
    await router.push({ name: 'nfc-cards' })
  } catch (error) {
    statusError.value = errorMessage(error)
  }
}

const fixedUrl = computed(() => (card.value ? cardUrl(card.value.serial) : ''))
const notFound = computed(() => query.error.value instanceof NotFoundError)
</script>

<template>
  <main class="journey-main ops-main connect-page sharing-page">
    <TextLink :to="{ name: 'nfc-cards' }" direction="back" class="sharing-back">All cards</TextLink>
    <PageHeader
      eyebrow="KEDAK CONNECT / SHARE / SMART CARDS"
      :title="card ? `${card.label}.` : notFound ? 'Card not found.' : 'Smart card.'"
      :intro="card ? `${card.finish} card · ${card.serial}` : undefined"
    />

    <NoticePanel
      v-if="notFound"
      title="This card isn’t on your account."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      It may have been removed. Go back to your cards to see the ones you have.
      <template #actions>
        <TextLink :to="{ name: 'nfc-cards' }">All cards</TextLink>
      </template>
    </NoticePanel>
    <NoticePanel
      v-else-if="query.error.value"
      title="This card couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(query.error.value) }}
    </NoticePanel>

    <template v-else>
      <div class="nfc-hero">
        <CardVisual
          size="large"
          :finish="card?.finish"
          :label="card?.label"
          :serial="card?.serial"
          :loading="loading"
          :dimmed="card?.status === 'lost' || card?.status === 'deactivated'"
        />
        <div class="ops-stats nfc-hero-stats">
          <StatTile
            icon="pi pi-wifi"
            label="Taps"
            :value="card ? formatNumber(card.taps) : null"
            :loading="loading"
            :interactive="false"
          />
          <StatTile
            icon="pi pi-clock"
            label="Last tap"
            :value="card ? (card.lastTapAt ? formatRelative(card.lastTapAt) : 'Never') : null"
            value-width="5rem"
            :loading="loading"
            :interactive="false"
          />
          <StatTile
            icon="pi pi-calendar"
            label="Registered"
            :value="card ? formatDate(card.registeredAt) : null"
            value-width="6rem"
            :loading="loading"
            :interactive="false"
          />
        </div>
      </div>

      <div class="order-layout sharing-layout">
        <div class="order-primary">
          <section class="info-card ops-panel" aria-labelledby="card-opens">
            <div class="connect-card-head">
              <h2 id="card-opens">What this card opens</h2>
              <span v-if="loading" class="settings-badge sharing-status is-skeleton"
                ><SkeletonText width="3.5rem"
              /></span>
              <span
                v-else-if="card"
                class="settings-badge sharing-status"
                :class="CARD_STATUS[card.status].tone"
              >
                {{ CARD_STATUS[card.status].label }}
              </span>
            </div>

            <template v-if="isTeamCard">
              <div class="connect-mini-row">
                <span class="icon-tile icon-tile--small" aria-hidden="true"
                  ><i class="pi pi-briefcase"></i
                ></span>
                <span>
                  <strong>{{ member?.fullName ?? `Team member ${card?.memberId}` }}</strong>
                  <small>{{
                    member
                      ? [member.jobTitle, member.email].filter(Boolean).join(' · ')
                      : 'Team card'
                  }}</small>
                </span>
              </div>
              <p class="settings-note">
                <i class="pi pi-info-circle" aria-hidden="true"></i>
                <span>This is a team card. Its holder and profile are managed in Team cards.</span>
              </p>
              <TextLink v-if="teamCardsRoute" :to="teamCardsRoute">Manage in Team cards</TextLink>
            </template>

            <template v-else>
              <ProfilePicker
                v-model="profileModel"
                :profiles="sortedProfiles"
                :loading="loading || profiles.isPending.value"
                label="Opens profile"
                input-id="card-detail-profile"
                allow-none
              />
              <p v-if="savingProfile" class="settings-note sharing-note-tight" role="status">
                <span class="bars-loader" aria-hidden="true"></span> Saving…
              </p>
              <p v-if="profileError" class="upload-error" role="alert">
                <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ profileError }}
              </p>
              <p v-if="member && assignedProfile" class="settings-note sharing-note-tight">
                <i class="pi pi-user" aria-hidden="true"></i>
                <span>Held by {{ member.fullName }} on your team.</span>
              </p>
              <div v-if="assignedProfile" class="connect-inline-actions sharing-gap-top">
                <RouterLink
                  v-if="router.hasRoute('profile-edit')"
                  :to="{ name: 'profile-edit', params: { id: assignedProfile.id } }"
                  class="text-link text-link--forward"
                >
                  <span class="text-link-label">Edit this profile</span>
                  <svg
                    class="text-link-arrow"
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path d="M3 8h10M9 4l4 4-4 4" />
                  </svg>
                </RouterLink>
              </div>
            </template>

            <div class="sharing-fixed-url">
              <span class="people-label">Link on the card</span>
              <code
                ><SkeletonText v-if="loading" width="14rem" /><template v-else>{{
                  fixedUrl
                }}</template></code
              >
              <CopyButton v-if="card" :text="fixedUrl" label="Copy" compact />
            </div>
            <p class="settings-note">
              <i class="pi pi-lock" aria-hidden="true"></i>
              <span>
                This link is written on the card at production and never changes. It redirects to
                the profile chosen here (with <code>?src=nfc</code>), so switching profiles needs no
                reprogramming.
              </span>
            </p>
          </section>
        </div>

        <aside class="order-secondary">
          <section class="info-card ops-panel" aria-labelledby="card-name">
            <h2 id="card-name">Card name</h2>
            <form class="connect-form-row" novalidate @submit.prevent="saveLabel">
              <div class="people-field">
                <FloatLabel class="checkout-float-label" variant="in">
                  <InputText
                    id="card-label-edit"
                    v-model="label"
                    :disabled="loading"
                    :invalid="Boolean(labelError)"
                    :maxlength="MAX_CARD_LABEL + 10"
                  />
                  <label for="card-label-edit">Name</label>
                </FloatLabel>
                <small v-if="labelError" class="ops-field-error" role="alert">{{
                  labelError
                }}</small>
              </div>
              <ActionButton
                kind="save"
                :loading="renaming"
                :disabled="loading || label.trim() === card?.label"
              />
            </form>
          </section>

          <section class="info-card ops-panel" aria-labelledby="card-status">
            <h2 id="card-status">Status</h2>
            <div class="person-actions">
              <template v-if="card">
                <button
                  v-for="action in cardActions(card)"
                  :key="action"
                  type="button"
                  class="person-action"
                  :class="{
                    'is-loading': working === action,
                    'person-danger-soft': action === 'lose',
                  }"
                  :disabled="Boolean(working)"
                  @click="changeStatus(action)"
                >
                  <i :class="CARD_ACTIONS[action].icon" aria-hidden="true"></i>
                  <span>
                    <strong>{{ CARD_ACTIONS[action].label }}</strong>
                    <small>{{ CARD_ACTIONS[action].text }}</small>
                  </span>
                </button>
              </template>
              <div v-else class="person-action" aria-hidden="true">
                <i class="pi pi-circle"></i>
                <span
                  ><strong><SkeletonText width="7rem" /></strong
                  ><small><SkeletonText width="12rem" /></small
                ></span>
              </div>
            </div>
            <p v-if="statusError" class="upload-error" role="alert">
              <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ statusError }}
            </p>
            <div class="sharing-gap-top">
              <ActionButton
                kind="delete"
                label="Remove card"
                class="person-danger-soft"
                :loading="remove.isPending.value"
                :disabled="!card"
                @click="removeCard"
              />
            </div>
          </section>
        </aside>
      </div>
    </template>
  </main>
</template>
