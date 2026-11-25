<script setup lang="ts">
/**
 * The TextLink look (underlined, accent arrow) for an in-page action that isn't navigation,
 * e.g. "Discard changes" beside a solid Save button.
 */
withDefaults(defineProps<{ disabled?: boolean }>(), { disabled: false })
defineEmits<{ click: [] }>()
</script>

<template>
  <button
    type="button"
    class="text-link text-link--forward team-text-button"
    :disabled="disabled"
    @click="$emit('click')"
  >
    <span class="text-link-label"><slot /></span>
    <svg
      class="text-link-arrow"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  </button>
</template>
