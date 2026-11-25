<script setup lang="ts">
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { TeamRoleKey } from '../../../types/network'
import { ROLE_META } from '../meta'

/** A member's role as a small pill (owner in solid copper, admin outlined copper). */
withDefaults(defineProps<{ role?: TeamRoleKey; loading?: boolean }>(), {
  role: 'member',
  loading: false,
})
</script>

<template>
  <span v-if="loading" class="people-role team-role is-loading"
    ><SkeletonText width="3.6rem"
  /></span>
  <span v-else class="people-role team-role" :class="`is-${role}`">
    <i :class="ROLE_META[role].icon" aria-hidden="true"></i>{{ ROLE_META[role].label }}
  </span>
</template>
