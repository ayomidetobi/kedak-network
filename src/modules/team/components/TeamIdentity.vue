<script setup lang="ts">
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { Team } from '../../../types/network'
import { initialsOf } from '../../../utils/format'
import { PLAN_LABELS } from '../meta'

/** Team logo (or initials), name, plan and seats, under the page title. */
withDefaults(defineProps<{ team?: Team | null; seatsUsed?: number; loading?: boolean }>(), {
  team: null,
  seatsUsed: 0,
  loading: false,
})
</script>

<template>
  <div class="team-identity">
    <img
      v-if="team?.logoUrl"
      :src="team.logoUrl"
      :alt="`${team.name} logo`"
      class="team-logo is-photo"
    />
    <span v-else class="team-logo" aria-hidden="true">{{ team ? initialsOf(team.name) : '' }}</span>
    <span class="team-identity-copy">
      <strong
        ><SkeletonText v-if="loading || !team" width="8rem" /><template v-else>{{
          team.name
        }}</template></strong
      >
      <span class="team-identity-meta">
        <span v-if="loading || !team" class="settings-badge"><SkeletonText width="4rem" /></span>
        <span v-else class="settings-badge is-warn"
          ><i class="pi pi-star" aria-hidden="true"></i>{{ PLAN_LABELS[team.plan] }} plan</span
        >
        <small>
          <SkeletonText v-if="loading || !team" width="6rem" />
          <template v-else>{{ seatsUsed }} of {{ team.seats }} seats used</template>
        </small>
      </span>
    </span>
  </div>
</template>
