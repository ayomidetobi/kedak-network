<script setup lang="ts">
import type { HelpCategory } from '../types'

/** A topic on the help home: icon tile, name, description and article count. */
defineProps<{ category: HelpCategory }>()
</script>

<template>
  <RouterLink
    class="help-topic"
    :to="{ name: 'help-category', params: { category: category.slug } }"
  >
    <span class="help-topic-icon" aria-hidden="true"><i :class="category.icon"></i></span>
    <strong class="help-topic-name">{{ category.name }}</strong>
    <span class="help-topic-text">{{ category.description }}</span>
    <span class="help-topic-count">
      {{ category.articles.length }} articles
      <i class="pi pi-arrow-right" aria-hidden="true"></i>
    </span>
  </RouterLink>
</template>
