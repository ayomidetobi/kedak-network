<script setup lang="ts">
/** Move-up / move-down pair for ordered lists (links, media). `label` names the item for screen readers. */
const props = withDefaults(
  defineProps<{ index: number; count: number; label: string; horizontal?: boolean }>(),
  { horizontal: false },
)
defineEmits<{ move: [delta: number] }>()
</script>

<template>
  <span class="profiles-reorder" role="group" :aria-label="`Reorder ${props.label}`">
    <button
      type="button"
      class="profiles-icon-button"
      :disabled="props.index === 0"
      :aria-label="`Move ${props.label} ${props.horizontal ? 'left' : 'up'}`"
      @click="$emit('move', -1)"
    >
      <i :class="props.horizontal ? 'pi pi-arrow-left' : 'pi pi-arrow-up'" aria-hidden="true"></i>
    </button>
    <button
      type="button"
      class="profiles-icon-button"
      :disabled="props.index >= props.count - 1"
      :aria-label="`Move ${props.label} ${props.horizontal ? 'right' : 'down'}`"
      @click="$emit('move', 1)"
    >
      <i
        :class="props.horizontal ? 'pi pi-arrow-right' : 'pi pi-arrow-down'"
        aria-hidden="true"
      ></i>
    </button>
  </span>
</template>
