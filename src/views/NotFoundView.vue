<script setup lang="ts">
import Button from 'primevue/button'
import NoticePanel from '../components/NoticePanel.vue'
import TextLink from '../components/TextLink.vue'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
</script>

<template>
  <main class="journey-main">
    <NoticePanel title="We couldn’t find that page." icon="pi pi-compass" :level="1">
      The link may be old or mistyped. Head back and try again.
      <template #actions>
        <Button
          as="router-link"
          :to="auth.isSignedIn ? { name: 'dashboard' } : { name: 'landing' }"
          class="kedak-action"
          :label="auth.isSignedIn ? 'Go to your workspace' : 'Go to the home page'"
        />
        <TextLink :to="{ name: 'public-profile', params: { slug: 'example' } }">See an example profile</TextLink>
      </template>
    </NoticePanel>
  </main>
</template>
