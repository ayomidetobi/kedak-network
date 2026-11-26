<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import NoticePanel from '../components/NoticePanel.vue'
import TextLink from '../components/TextLink.vue'
import { isDeadDemoLink } from '../services/demo'
import { errorMessage } from '../services/errors'
import { useAuthStore } from '../stores/auth'

/**
 * /demo/:token: the one-time link in a demo approval email. Nothing happens until the visitor
 * presses "Open the demo" (email link scanners open links too and would use up the token). The
 * POST starts a read-only demo session that replaces any current one. A used, expired or
 * revoked link shows a friendly page with "Request a new demo".
 */
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const token = computed(() => String(route.params.token ?? ''))
const opening = ref(false)
const dead = ref(false)
const failure = ref('')
const signedInElsewhere = computed(() => auth.isSignedIn && !auth.isDemo)

async function open() {
  if (opening.value) return
  opening.value = true
  failure.value = ''
  try {
    await auth.startDemo(token.value)
    await router.replace({ name: 'dashboard' })
  } catch (error) {
    if (isDeadDemoLink(error)) dead.value = true
    else failure.value = errorMessage(error, 'The demo couldn’t open. Please try again.')
  } finally {
    opening.value = false
  }
}
</script>

<template>
  <main class="journey-main">
    <NoticePanel
      v-if="dead"
      tone="warning"
      icon="pi pi-link"
      title="This demo link can’t be used."
      :level="1"
    >
      Demo links work once, expire after 72 hours, and stop working when the demo ends or is closed.
      Ask for a new one and we’ll get back to you.
      <template #actions>
        <Button
          as="router-link"
          :to="{ name: 'demo-request' }"
          class="kedak-action"
          label="Request a new demo"
        />
        <TextLink :to="{ name: 'landing' }">Back to Kedak Connect</TextLink>
      </template>
    </NoticePanel>

    <NoticePanel
      v-else
      icon="pi pi-eye"
      title="Your Kedak Connect demo."
      :level="1"
      class="connect-demo-start"
    >
      <p>
        Explore a sample team workspace: profiles, contacts, leads, cards and analytics. The demo is
        read-only, so nothing you do is saved, and it stays open for 7 days from now.
      </p>
      <p v-if="signedInElsewhere" class="settings-note">
        You’re signed in as {{ auth.account?.email }}. Opening the demo signs you out of that
        account in this browser.
      </p>
      <p v-if="failure" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ failure }}</span>
      </p>
      <template #actions>
        <Button class="kedak-action" label="Open the demo" :loading="opening" @click="open" />
        <TextLink :to="{ name: 'landing' }">About Kedak Connect</TextLink>
      </template>
    </NoticePanel>
  </main>
</template>
