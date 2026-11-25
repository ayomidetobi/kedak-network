<script setup lang="ts">
import { CATEGORY_LABELS, STATUS_LABELS, type MarketingIntegration } from '../integrations'
import BrandLogo from './BrandLogo.vue'

/** One integration: logo tile, name, category, description and an honest status badge. */
withDefaults(defineProps<{ item: MarketingIntegration; detailed?: boolean }>(), {
  detailed: false,
})
</script>

<template>
  <article class="mk-integration">
    <div class="mk-integration-top">
      <BrandLogo :logo="item.logo" :name="item.name" />
      <span class="mk-status" :class="`is-${item.status}`">{{ STATUS_LABELS[item.status] }}</span>
    </div>
    <h3>{{ item.name }}</h3>
    <p class="mk-integration-category">{{ CATEGORY_LABELS[item.category] }}</p>
    <p class="mk-integration-text">{{ detailed ? item.detail : item.text }}</p>
  </article>
</template>
