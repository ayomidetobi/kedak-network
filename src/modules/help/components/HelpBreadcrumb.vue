<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

/** Breadcrumb trail. The last item is the current page. */
defineProps<{ items: { label: string; to?: RouteLocationRaw }[] }>()
</script>

<template>
  <nav class="help-breadcrumb" aria-label="Breadcrumb">
    <ol>
      <li v-for="(item, index) in items" :key="index">
        <RouterLink v-if="item.to && index < items.length - 1" :to="item.to">{{
          item.label
        }}</RouterLink>
        <span v-else aria-current="page">{{ item.label }}</span>
        <i v-if="index < items.length - 1" class="pi pi-angle-right" aria-hidden="true"></i>
      </li>
    </ol>
  </nav>
</template>
