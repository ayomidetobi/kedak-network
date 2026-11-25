<script setup lang="ts">
import Button from 'primevue/button'
import NoticePanel from '../../../components/NoticePanel.vue'
import { errorMessage } from '../../../services/errors'
import { useTeamAccess } from '../useTeamAccess'

/**
 * Wraps a team page below its heading. While the team loads, the page renders (with its own
 * skeletons); without a team it points to the create-team page; a load error shows a notice.
 */
const { team, isPending, error } = useTeamAccess()
</script>

<template>
  <NoticePanel
    v-if="error"
    title="Your team couldn’t load."
    tone="warning"
    icon="pi pi-exclamation-triangle"
  >
    {{ errorMessage(error) }}
  </NoticePanel>
  <NoticePanel
    v-else-if="!isPending && !team"
    title="You don’t have a team yet."
    icon="pi pi-briefcase"
  >
    Create a team to invite colleagues, share contacts and manage everyone’s Kedak cards in one
    place.
    <template #actions>
      <Button
        as="router-link"
        :to="{ name: 'team' }"
        class="kedak-action"
        icon="pi pi-plus"
        label="Create your team"
      />
    </template>
  </NoticePanel>
  <slot v-else />
</template>
