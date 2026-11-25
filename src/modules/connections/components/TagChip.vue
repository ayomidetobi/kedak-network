<script setup lang="ts">
import type { TagColour } from '../../../types/network'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'

/**
 * A tag pill in its palette colour (copper, ink, blue, green, purple, red), light and dark.
 * `as="button"` makes it a toggle (`pressed`); `removable` adds an × that emits `remove`.
 * `loading` keeps the pill's shape with a placeholder inside.
 */
const props = withDefaults(
  defineProps<{
    name?: string
    colour?: TagColour
    as?: 'span' | 'button' | 'router-link'
    to?: string | Record<string, unknown>
    pressed?: boolean
    removable?: boolean
    loading?: boolean
    size?: 'small' | 'medium'
  }>(),
  {
    name: '',
    colour: 'ink',
    as: 'span',
    to: undefined,
    pressed: undefined,
    removable: false,
    loading: false,
    size: 'small',
  },
)
defineEmits<{ remove: [] }>()
</script>

<template>
  <span v-if="props.loading" class="conn-tag is-skeleton" :class="`is-${props.size}`">
    <SkeletonText width="3.5rem" />
  </span>
  <component
    :is="props.as === 'router-link' ? 'RouterLink' : props.as"
    v-else
    class="conn-tag"
    :class="[
      `is-${props.colour}`,
      `is-${props.size}`,
      { 'is-toggle': props.as === 'button', 'is-pressed': props.pressed },
    ]"
    :type="props.as === 'button' ? 'button' : undefined"
    :to="props.as === 'router-link' ? props.to : undefined"
    :aria-pressed="props.as === 'button' ? Boolean(props.pressed) : undefined"
  >
    <i v-if="props.as === 'button' && props.pressed" class="pi pi-check" aria-hidden="true"></i>
    <span v-else class="conn-tag-dot" aria-hidden="true"></span>
    <span class="conn-tag-name">{{ props.name }}</span>
    <button
      v-if="props.removable"
      type="button"
      class="conn-tag-remove"
      :aria-label="`Remove tag ${props.name}`"
      @click.stop.prevent="$emit('remove')"
    >
      <i class="pi pi-times" aria-hidden="true"></i>
    </button>
  </component>
</template>
