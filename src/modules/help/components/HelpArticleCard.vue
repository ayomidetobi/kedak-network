<script setup lang="ts">
import type { HelpEntry } from '../types'

/** An article as a card (related articles). */
defineProps<{ entry: HelpEntry }>()
</script>

<template>
  <RouterLink
    class="help-card"
    :to="{
      name: 'help-article',
      params: { category: entry.category.slug, article: entry.article.slug },
    }"
  >
    <span class="help-chip-label">
      <i :class="entry.category.icon" aria-hidden="true"></i>{{ entry.category.name }}
    </span>
    <strong class="help-card-title">{{ entry.article.title }}</strong>
    <span class="help-card-text">{{ entry.article.summary }}</span>
    <span class="help-card-foot">
      {{ entry.minutes }} min read
      <i class="pi pi-arrow-right" aria-hidden="true"></i>
    </span>
  </RouterLink>
</template>
