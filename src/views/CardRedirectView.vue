<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import BarsLoader from '../components/BarsLoader.vue'
import NoticePanel from '../components/NoticePanel.vue'
import { resolveCard, type CardRedirect } from '../services/cards'
import { errorMessage } from '../services/errors'

/**
 * A tapped Kedak card opens /c/{serial} (fixed on the card). This sends the visitor to the
 * profile chosen for that card, tagged ?src=nfc for analytics. The API will do this as a 302.
 */
const route = useRoute()
const router = useRouter()
const problem = ref<Extract<CardRedirect, { kind: 'unavailable' }>['reason'] | 'error' | null>(null)
const detail = ref('')

const MESSAGES: Record<string, { title: string; text: string }> = {
  unknown: {
    title: 'This card isn’t registered yet.',
    text: 'Its owner can register it in Kedak Connect.',
  },
  unassigned: {
    title: 'This card isn’t linked to a profile yet.',
    text: 'Its owner can choose a profile for it in Kedak Connect.',
  },
  lost: {
    title: 'This card was reported lost.',
    text: 'If you found it, thank you. It no longer opens a profile.',
  },
  deactivated: { title: 'This card is switched off.', text: 'Its owner has deactivated it.' },
  error: { title: 'This card couldn’t open its profile.', text: '' },
}

onMounted(async () => {
  try {
    const result = await resolveCard(String(route.params.serial))
    if (result.kind === 'profile') {
      await router.replace({
        name: 'public-profile',
        params: { slug: result.slug },
        query: { src: 'nfc' },
      })
      return
    }
    problem.value = result.reason
  } catch (error) {
    problem.value = 'error'
    detail.value = errorMessage(error)
  }
})
</script>

<template>
  <main class="journey-main" :class="{ 'page-loader': !problem }" :aria-busy="!problem">
    <BarsLoader v-if="!problem" size="large" label="Opening profile" />
    <NoticePanel v-else :title="MESSAGES[problem]!.title" icon="pi pi-credit-card" :level="1">
      {{ detail || MESSAGES[problem]!.text }}
      <template #actions>
        <Button
          as="router-link"
          :to="{ name: 'landing' }"
          class="kedak-action"
          label="About Kedak Connect"
        />
      </template>
    </NoticePanel>
  </main>
</template>
