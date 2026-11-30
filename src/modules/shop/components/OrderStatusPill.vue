<script setup lang="ts">
import { computed } from 'vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { statusMeta } from '../utils'

/** Customer-facing order status pill (house `.order-status`). */
const props = withDefaults(defineProps<{ status?: string; loading?: boolean }>(), {
  status: '',
  loading: false,
})
const meta = computed(() => statusMeta(props.status))
</script>

<template>
  <span v-if="props.loading" class="order-status is-skeleton" aria-hidden="true"
    ><SkeletonText width="6rem"
  /></span>
  <span v-else class="order-status" :class="`is-${meta.tone}`">
    <i :class="meta.icon" aria-hidden="true"></i>{{ meta.label }}
  </span>
</template>
