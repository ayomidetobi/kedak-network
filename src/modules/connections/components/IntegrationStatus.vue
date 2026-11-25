<script setup lang="ts">
import { computed } from 'vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { IntegrationDetail } from '../../../services/integrations'

/**
 * Honest status badge: "Available now" (works offline), "Planned", "Configured (not connected)"
 * or "Not connected". Never "Connected" until the API reports it.
 */
const props = withDefaults(
  defineProps<{ integration?: IntegrationDetail | null; loading?: boolean }>(),
  {
    integration: null,
    loading: false,
  },
)
const badge = computed(() => {
  const value = props.integration
  if (!value) return null
  if (value.worksOffline) return { tone: 'is-ok', icon: 'pi pi-check', text: 'Available now' }
  if (value.status === 'connected') return { tone: 'is-ok', icon: 'pi pi-check', text: 'Connected' }
  if (value.status === 'error')
    return { tone: 'conn-badge-error', icon: 'pi pi-exclamation-triangle', text: 'Needs attention' }
  if (value.status === 'planned') return { tone: 'is-warn', icon: 'pi pi-clock', text: 'Planned' }
  if (value.savedAt) return { tone: '', icon: 'pi pi-sliders-h', text: 'Configured, not connected' }
  return { tone: '', icon: 'pi pi-circle', text: 'Not connected' }
})
</script>

<template>
  <span v-if="props.loading" class="settings-badge is-skeleton"><SkeletonText width="5rem" /></span>
  <span v-else-if="badge" class="settings-badge conn-integration-badge" :class="badge.tone">
    <i :class="badge.icon" aria-hidden="true"></i> {{ badge.text }}
  </span>
</template>
