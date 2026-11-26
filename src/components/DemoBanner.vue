<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import NoticePanel from './NoticePanel.vue'
import MailLink from '../marketing/teams/MailLink.vue'
import { demoEnded } from '../services/demoStatus'
import { useAuthStore } from '../stores/auth'
import { formatDate } from '../utils/format'

/**
 * Shown on every workspace page during a read-only demo session (the API refuses every change
 * with 403 demo_read_only; App.vue shows the toast). "Get started" ends the demo and opens
 * sign-up; "Talk to us" emails Kedak. When the API says the demo is over (401 demo_ended),
 * the browser is signed out and sent to /demo?ended=1.
 */
const auth = useAuthStore()
const router = useRouter()
// Same address as the help center (modules/help/content SUPPORT_EMAIL; not imported: it pulls every article).
const TALK_URL = `mailto:support@kedak.site?subject=${encodeURIComponent('Kedak Connect demo')}`

const endsOn = computed(() => formatDate(auth.demoEndsAt))
const leaving = ref(false)

async function leaveDemo() {
  try {
    await auth.signOut()
  } catch {
    // The demo session may already be over on the server: the local session still ends.
  }
}

watch(demoEnded, async (ended) => {
  if (!ended || !auth.isDemo) return
  await leaveDemo()
  await router.push({ name: 'demo-request', query: { ended: '1' } })
})

async function getStarted() {
  if (leaving.value) return
  leaving.value = true
  await leaveDemo()
  leaving.value = false
  await router.push({ name: 'signup' })
}
</script>

<template>
  <NoticePanel
    v-if="auth.isDemo"
    data-demo-allow
    class="connect-demo-banner"
    tone="info"
    icon="pi pi-eye"
    :title="`You’re viewing a read-only demo · ends ${endsOn}`"
  >
    Look around freely: this is a sample workspace, and changes aren’t saved.
    <template #actions>
      <Button class="kedak-action" label="Get started" :loading="leaving" @click="getStarted" />
      <MailLink :href="TALK_URL">Talk to us</MailLink>
    </template>
  </NoticePanel>
</template>
