<script setup lang="ts">
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { PlanKey } from '../types'
import { PLAN_LABELS } from './statuses'

/** Plan pill: Free (plain), Pro and Team (copper). `<PlanBadge :plan="account.plan" />`. */
const props = withDefaults(defineProps<{ plan?: PlanKey; loading?: boolean }>(), {
  plan: 'free',
  loading: false,
})
</script>

<template>
  <span v-if="props.loading" class="ops-plan-badge" aria-hidden="true">
    <SkeletonText width="2.6rem" />
  </span>
  <span v-else class="ops-plan-badge" :class="`is-${props.plan}`">{{
    PLAN_LABELS[props.plan]
  }}</span>
</template>
