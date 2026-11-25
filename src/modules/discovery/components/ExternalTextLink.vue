<script setup lang="ts">
/**
 * The house TextLink look (underlined, accent arrow) for a link that opens in a new tab, such
 * as a public profile. TextLink itself is a RouterLink and can't set a target.
 */
defineProps<{ href: string }>()
</script>

<template>
  <a :href="href" target="_blank" rel="noopener" class="text-link text-link--forward">
    <span class="text-link-label"><slot /></span>
    <span class="visually-hidden"> (opens in a new tab)</span>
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
  </a>
</template>
