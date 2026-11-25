<script setup lang="ts">
import { computed } from 'vue'
import Skeleton from 'primevue/skeleton'
import { initialsOf } from '../utils/format'

/** A person's photo, or their initials on the copper tile. `loading` keeps the same circle. */
const props = withDefaults(
  defineProps<{ name?: string; photoUrl?: string | null; size?: 'small' | 'medium' | 'large'; loading?: boolean }>(),
  { name: '', photoUrl: null, size: 'medium', loading: false },
)
const pixels = computed(() => ({ small: 32, medium: 40, large: 64 })[props.size])
</script>

<template>
  <Skeleton v-if="props.loading" shape="circle" :size="`${pixels}px`" class="connect-avatar-skeleton" />
  <img
    v-else-if="props.photoUrl"
    :src="props.photoUrl"
    :alt="props.name"
    class="connect-avatar is-photo"
    :class="`is-${props.size}`"
  />
  <span v-else class="connect-avatar" :class="`is-${props.size}`" aria-hidden="true">
    {{ initialsOf(props.name) }}
  </span>
</template>
