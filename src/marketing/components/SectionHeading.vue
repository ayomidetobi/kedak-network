<script setup lang="ts">
/** Eyebrow, section title (ends with ".") and optional intro for a marketing section. */
withDefaults(
  defineProps<{
    id: string
    eyebrow: string
    title: string
    intro?: string
    center?: boolean
  }>(),
  { intro: '', center: false },
)
</script>

<template>
  <header class="mk-heading" :class="{ 'is-center': center }">
    <p class="eyebrow mk-eyebrow">{{ eyebrow }}</p>
    <h2 :id="id" class="mk-title">{{ title }}</h2>
    <p v-if="intro" class="mk-intro">{{ intro }}</p>
    <slot />
  </header>
</template>
