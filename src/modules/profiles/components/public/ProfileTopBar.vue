<script setup lang="ts">
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { SHOP_URL } from './platformStyles'

/** Top row of the public profile: "{first name}'s profile" and the dark "Get Card" button. */
const props = withDefaults(defineProps<{ name: string | null; loading?: boolean }>(), {
  loading: false,
})

function firstName(full: string): string {
  return full.trim().split(/\s+/)[0] || full
}
</script>

<template>
  <div class="pp-top">
    <p class="pp-top-label">
      <SkeletonText v-if="props.loading || !props.name" width="7rem" />
      <template v-else>{{ firstName(props.name) }}’s profile</template>
    </p>
    <div class="pp-top-actions">
      <slot name="tools" />
      <a :href="SHOP_URL" class="pp-get-card" target="_blank" rel="noopener">
        <i class="pi pi-credit-card" aria-hidden="true"></i> Get Card
      </a>
    </div>
  </div>
</template>
