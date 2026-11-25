<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useQueryClient } from '@tanstack/vue-query'
import Button from 'primevue/button'
import BarsLoader from '../components/BarsLoader.vue'
import NoticePanel from '../components/NoticePanel.vue'
import TextLink from '../components/TextLink.vue'
import { ROLE_META } from '../modules/team/meta'
import { errorMessage, ServiceError } from '../services/errors'
import { acceptInvitation, lookupInvitation, type InvitationLookup } from '../services/team'
import { useAuthStore } from '../stores/auth'

/**
 * /invite/{token}: the link in a team invitation email. Shows who invited whom to which team;
 * signed-out visitors log in or sign up and come back here; the API only lets the invited email
 * accept (403 email_mismatch), and a used, replaced or expired link answers 410 expired.
 */
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const queryClient = useQueryClient()

const token = computed(() => String(route.params.token))
const invite = ref<InvitationLookup | null>(null)
const problem = ref<{ title: string; text: string } | null>(null)
const accepting = ref(false)
const acceptError = ref('')

const here = computed(() => ({ redirect: route.fullPath }))
const roleLabel = computed(() => (invite.value ? ROLE_META[invite.value.role].label : ''))
const emailMatches = computed(
  () =>
    !!invite.value &&
    !!auth.account &&
    auth.account.email.toLowerCase() === invite.value.email.toLowerCase(),
)

onMounted(async () => {
  try {
    invite.value = await lookupInvitation(token.value)
  } catch (error) {
    const code = error instanceof ServiceError ? error.code : ''
    problem.value =
      code === 'expired' || code === 'not_found'
        ? {
            title: 'This invitation has expired.',
            text: 'It was already used, replaced by a newer one, or is older than 7 days. Ask your team admin to send a new invitation.',
          }
        : { title: 'This invitation couldn’t be opened.', text: errorMessage(error) }
  }
})

async function accept() {
  accepting.value = true
  acceptError.value = ''
  try {
    await acceptInvitation(token.value)
    // Joining a team changes plan access and every team view: start fresh.
    await queryClient.invalidateQueries()
    await router.replace('/app/team')
  } catch (error) {
    acceptError.value =
      error instanceof ServiceError && error.code === 'email_mismatch'
        ? `This invitation is for ${invite.value?.email}. Log in with that email to accept it.`
        : errorMessage(error)
  } finally {
    accepting.value = false
  }
}

async function switchAccount() {
  await auth.signOut()
  await router.push({ path: '/login', query: here.value })
}
</script>

<template>
  <main class="journey-main" :class="{ 'page-loader': !invite && !problem }">
    <BarsLoader v-if="!invite && !problem" size="large" label="Opening invitation" />

    <NoticePanel
      v-else-if="problem"
      :title="problem.title"
      icon="pi pi-envelope"
      tone="warning"
      :level="1"
    >
      {{ problem.text }}
      <template #actions>
        <Button
          as="router-link"
          :to="auth.isSignedIn ? '/app' : { name: 'landing' }"
          class="kedak-action"
          :label="auth.isSignedIn ? 'Open workspace' : 'About Kedak Connect'"
        />
      </template>
    </NoticePanel>

    <NoticePanel
      v-else-if="invite"
      :title="`Join ${invite.teamName} on Kedak Connect.`"
      icon="pi pi-users"
      :level="1"
    >
      <p>
        {{ invite.inviterName }} invited <strong>{{ invite.email }}</strong> to join as
        {{ roleLabel.toLowerCase() }}. You’ll share the team’s plan, brand and contacts.
      </p>
      <p v-if="auth.isSignedIn && !emailMatches" class="upload-error" role="alert">
        You’re logged in as {{ auth.account?.email }}. This invitation is for {{ invite.email }}.
      </p>
      <p v-if="acceptError" class="upload-error" role="alert">{{ acceptError }}</p>

      <template #actions>
        <template v-if="!auth.isSignedIn">
          <Button
            as="router-link"
            :to="{ path: '/signup', query: here }"
            class="kedak-action"
            label="Create an account"
          />
          <TextLink :to="{ path: '/login', query: here }">I have an account</TextLink>
        </template>
        <template v-else-if="emailMatches">
          <Button
            class="kedak-action"
            :label="`Join ${invite.teamName}`"
            :loading="accepting"
            @click="accept"
          />
          <TextLink to="/app">Not now</TextLink>
        </template>
        <template v-else>
          <Button
            class="kedak-action"
            :label="`Log in as ${invite.email}`"
            @click="switchAccount"
          />
          <TextLink to="/app">Back to my workspace</TextLink>
        </template>
      </template>
    </NoticePanel>
  </main>
</template>
