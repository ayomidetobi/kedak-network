<script setup lang="ts">
import type { HelpEntry } from '../types'
import HelpHighlight from './HelpHighlight.vue'

/** One article in a list: optional number or category chip, title, summary and reading time. */
withDefaults(
  defineProps<{
    entry: HelpEntry
    showCategory?: boolean
    tokens?: string[]
    /** Replaces the summary, e.g. a search snippet. */
    snippet?: string
    /** Shows a step-like number in front of the title. */
    number?: number
  }>(),
  { showCategory: false, tokens: () => [], snippet: undefined, number: undefined },
)
</script>

<template>
  <RouterLink
    class="help-row"
    :to="{
      name: 'help-article',
      params: { category: entry.category.slug, article: entry.article.slug },
    }"
  >
    <span v-if="number !== undefined" class="help-row-number" aria-hidden="true">{{
      String(number).padStart(2, '0')
    }}</span>
    <span class="help-row-copy">
      <span v-if="showCategory" class="help-chip-label">
        <i :class="entry.category.icon" aria-hidden="true"></i>{{ entry.category.name }}
      </span>
      <strong class="help-row-title"
        ><HelpHighlight :text="entry.article.title" :tokens="tokens"
      /></strong>
      <span class="help-row-summary"
        ><HelpHighlight :text="snippet ?? entry.article.summary" :tokens="tokens"
      /></span>
    </span>
    <span class="help-row-meta">{{ entry.minutes }} min read</span>
    <svg
      class="help-row-arrow"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  </RouterLink>
</template>
