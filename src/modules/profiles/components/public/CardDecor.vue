<script setup lang="ts">
/**
 * The soft accent shapes on the profile and company cards: a rounded block in the top-right
 * corner (profile card only) and two layered waves rising to the bottom-right. Colours come from
 * the card's --bc-* tokens, so they follow the card tone and style. Purely decorative.
 */
withDefaults(defineProps<{ corner?: boolean }>(), { corner: true })
</script>

<template>
  <span class="bc-decor" aria-hidden="true">
    <span v-if="corner" class="bc-decor-corner"></span>
    <svg class="bc-decor-waves" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
      <path class="bc-wave-back" d="M40 100 C 60 94, 80 74, 100 44 L 100 100 Z" />
      <path class="bc-wave-front" d="M60 100 C 76 95, 90 82, 100 64 L 100 100 Z" />
    </svg>
  </span>
</template>
