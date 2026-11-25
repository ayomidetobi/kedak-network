<script setup lang="ts">
/**
 * The page heading used on every workspace page (house pattern: eyebrow path, title ending
 * with ".", short intro). Page-level actions go in the `actions` slot (one solid button, then
 * a TextLink for a second action).
 */
defineProps<{ eyebrow: string; title: string; intro?: string }>()
</script>

<template>
  <header class="order-header connect-page-header">
    <div>
      <p class="eyebrow">{{ eyebrow }}</p>
      <h1 class="page-title">{{ title }}</h1>
      <p v-if="intro" class="intro-copy">{{ intro }}</p>
      <slot name="below" />
    </div>
    <div v-if="$slots.actions" class="connect-page-actions"><slot name="actions" /></div>
  </header>
</template>
