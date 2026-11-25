<script setup lang="ts">
/**
 * "Nothing here yet" inside a card or list: icon tile, title, one line of help and an optional
 * action (slot). Use for empty lists and empty search results alike.
 */
withDefaults(defineProps<{ icon?: string; title: string; text?: string }>(), {
  icon: 'pi pi-inbox',
  text: '',
})
</script>

<template>
  <div class="connect-empty">
    <span class="icon-tile" aria-hidden="true"><i :class="icon"></i></span>
    <p>
      <strong>{{ title }}</strong>
      <small v-if="text">{{ text }}</small>
    </p>
    <div v-if="$slots.default" class="connect-empty-actions"><slot /></div>
  </div>
</template>
