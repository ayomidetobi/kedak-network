<script setup lang="ts">
import { computed } from 'vue'
import { LEAD_STATUSES } from '../../../services/leads'
import type { LeadStatus } from '../../../types/network'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'

/** Lead status pill: icon + label (never colour alone). */
const props = withDefaults(defineProps<{ status?: LeadStatus | null; loading?: boolean }>(), {
  status: null,
  loading: false,
})
const ICONS: Record<LeadStatus, string> = {
  new: 'pi pi-circle-fill',
  contacted: 'pi pi-send',
  qualified: 'pi pi-star',
  converted: 'pi pi-check',
  archived: 'pi pi-box',
}
const label = computed(() => LEAD_STATUSES.find((item) => item.value === props.status)?.label ?? '')
</script>

<template>
  <span v-if="props.loading" class="conn-status is-skeleton"><SkeletonText width="4rem" /></span>
  <span v-else-if="props.status" class="conn-status" :class="`is-${props.status}`">
    <i :class="ICONS[props.status]" aria-hidden="true"></i>{{ label }}
  </span>
</template>
