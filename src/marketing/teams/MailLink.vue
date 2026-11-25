<script setup lang="ts">
/** TextLink look (underline, copper arrow) for plain hrefs such as mailto: links. */
defineProps<{ href: string }>()
</script>

<template>
  <a :href="href" class="text-link text-link--forward">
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
  </a>
</template>
