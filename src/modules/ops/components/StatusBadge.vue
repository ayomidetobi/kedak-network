<script setup lang="ts">
import { computed } from 'vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { statusMeta, type StatusKind } from './statuses'

/**
 * Status pill for accounts, NFC cards and subscriptions, with one colour per meaning
 * (statuses.ts): `<StatusBadge kind="card" :status="card.status" />`. `loading` keeps the pill's
 * shape with a placeholder inside.
 */
const props = withDefaults(
  defineProps<{ kind: StatusKind; status?: string; loading?: boolean }>(),
  { status: '', loading: false },
)
const meta = computed(() => statusMeta(props.kind, props.status))
</script>

<template>
  <span v-if="props.loading" class="ops-badge is-neutral" aria-hidden="true">
    <SkeletonText width="4.5rem" />
  </span>
  <span v-else class="ops-badge" :class="`is-${meta.tone}`">
    <i :class="meta.icon" aria-hidden="true"></i>{{ meta.label }}
  </span>
</template>
