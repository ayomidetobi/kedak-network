<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import BarsLoader from '../components/BarsLoader.vue'
import NoticePanel from '../components/NoticePanel.vue'
import TextLink from '../components/TextLink.vue'
import ProfilePicker from '../modules/sharing/components/ProfilePicker.vue'
import { useProfiles } from '../queries/profiles'
import { useRegisterCard } from '../queries/sharing'
import {
  checkCardActivation,
  isTapToken,
  resolveCard,
  type CardActivation,
} from '../services/cards'
import { errorMessage, fieldError, NotFoundError } from '../services/errors'
import { useAuthStore } from '../stores/auth'

/**
 * /c/{token}: the private URL written on a Kedak card's chip.
 * - Active card: straight to its profile (?src=nfc for analytics).
 * - Anything else looks the same to everyone ("This card isn't active yet"), whether the token is
 *   unknown, not activated, lost or switched off. Signed out: a link to sign in (or sign up) that
 *   comes back here. Signed in: if the card is unclaimed, "Add this card to your account" (choose
 *   a profile, confirm); the claim sends the token (holding the card is the proof).
 * The token stays in the route only; it is never stored.
 */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const auth = useAuthStore()
const token = computed(() => String(route.params.token ?? ''))
const here = computed(() => ({ redirect: route.fullPath }))

type View = 'loading' | 'inactive' | 'claim' | 'yours' | 'error'
const view = ref<View>('loading')
const detail = ref('')
const activation = ref<CardActivation | null>(null)
const profiles = useProfiles(computed(() => view.value === 'claim'))
const sortedProfiles = computed(() =>
  [...(profiles.data.value ?? [])].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary)),
)
const profileId = ref<string | null>(null)
watch(sortedProfiles, (list) => {
  if (profileId.value === null && list.length) profileId.value = list[0]!.id
})
const register = useRegisterCard()
const claimError = ref('')

async function load() {
  view.value = 'loading'
  try {
    const result = isTapToken(token.value)
      ? await resolveCard(token.value)
      : ({ kind: 'unavailable' } as const)
    if (result.kind === 'profile') {
      await router.replace({
        name: 'public-profile',
        params: { slug: result.slug },
        query: { src: 'nfc' },
      })
      return
    }
    if (!auth.isSignedIn || !isTapToken(token.value)) {
      view.value = 'inactive'
      return
    }
    activation.value = await checkCardActivation(token.value)
    view.value = activation.value.state === 'ready' ? 'claim' : 'yours'
  } catch (error) {
    if (error instanceof NotFoundError) {
      view.value = 'inactive'
      return
    }
    view.value = 'error'
    detail.value = errorMessage(error)
  }
}

async function claim() {
  claimError.value = ''
  try {
    const card = await register.mutateAsync({
      tapToken: token.value,
      label: '',
      profileId: profileId.value,
    })
    toast.add({
      severity: 'success',
      summary: 'Card activated',
      detail: card.serial,
      life: 2400,
    })
    await router.replace({ name: 'nfc-card', params: { id: card.id } })
  } catch (error) {
    claimError.value = fieldError(error, 'tapToken') || errorMessage(error)
  }
}

onMounted(load)
</script>

<template>
  <main
    class="journey-main"
    :class="{ 'page-loader': view === 'loading' }"
    :aria-busy="view === 'loading'"
  >
    <BarsLoader v-if="view === 'loading'" size="large" label="Opening card" />

    <NoticePanel
      v-else-if="view === 'claim' && activation?.state === 'ready'"
      title="Add this card to your account."
      icon="pi pi-credit-card"
      :level="1"
    >
      <p>
        This {{ activation.finish }} Kedak card isn’t active yet. Choose the profile it opens when
        someone taps it. You can change this any time.
      </p>
      <div class="card-claim-form">
        <ProfilePicker
          v-model="profileId"
          :profiles="sortedProfiles"
          :loading="profiles.isPending.value"
          label="Opens profile"
          input-id="card-claim-profile"
          allow-none
        />
        <small class="sharing-help">Serial {{ activation.serial }} (for Kedak support).</small>
      </div>
      <p v-if="claimError" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ claimError }}
      </p>
      <template #actions>
        <Button
          class="kedak-action"
          icon="pi pi-check"
          label="Activate card"
          :loading="register.isPending.value"
          @click="claim"
        />
        <TextLink to="/app">Not now</TextLink>
      </template>
    </NoticePanel>

    <NoticePanel
      v-else-if="view === 'yours' && activation?.state === 'yours'"
      title="This card is already yours."
      icon="pi pi-credit-card"
      :level="1"
    >
      It doesn’t open a profile right now. Choose a profile for it, or reactivate it, in your cards.
      <template #actions>
        <Button
          as="router-link"
          :to="{ name: 'nfc-card', params: { id: activation.cardId } }"
          class="kedak-action"
          label="Open this card"
        />
        <TextLink :to="{ name: 'nfc-cards' }">All cards</TextLink>
      </template>
    </NoticePanel>

    <NoticePanel
      v-else-if="view === 'inactive'"
      title="This card isn’t active yet."
      icon="pi pi-credit-card"
      :level="1"
    >
      <template v-if="auth.isSignedIn">
        It can’t be added to your account. If you think it should open a profile, ask its owner or
        contact Kedak support.
      </template>
      <template v-else>
        If it’s your Kedak card, sign in or create an account to activate it.
      </template>
      <template #actions>
        <template v-if="!auth.isSignedIn">
          <Button
            as="router-link"
            :to="{ path: '/login', query: here }"
            class="kedak-action"
            label="Sign in to activate"
          />
          <TextLink :to="{ path: '/signup', query: here }">Create an account</TextLink>
        </template>
        <template v-else>
          <Button as="router-link" to="/app" class="kedak-action" label="Open workspace" />
          <TextLink :to="{ name: 'landing' }">About Kedak Connect</TextLink>
        </template>
      </template>
    </NoticePanel>

    <NoticePanel
      v-else
      title="This card couldn’t open."
      icon="pi pi-credit-card"
      tone="warning"
      :level="1"
    >
      {{ detail }}
      <template #actions>
        <Button class="kedak-action" label="Try again" @click="load" />
        <TextLink :to="{ name: 'landing' }">About Kedak Connect</TextLink>
      </template>
    </NoticePanel>
  </main>
</template>
