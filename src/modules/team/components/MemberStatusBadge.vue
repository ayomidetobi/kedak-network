<script setup lang="ts">
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { MemberStatus } from '../../../types/network'
import { STATUS_META } from '../meta'

/** Active / Invited / Suspended, with an icon so the state never relies on colour alone. */
withDefaults(defineProps<{ status?: MemberStatus; loading?: boolean }>(), {
  status: 'active',
  loading: false,
})
</script>

<template>
  <span v-if="loading" class="people-state"><SkeletonText width="4.5rem" /></span>
  <span v-else class="people-state" :class="`is-${STATUS_META[status].tone}`">
    <i :class="STATUS_META[status].icon" aria-hidden="true"></i>{{ STATUS_META[status].label }}
  </span>
</template>
