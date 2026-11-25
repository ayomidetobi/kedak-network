<script setup lang="ts">
import { computed } from 'vue'
import { highlightParts } from '../utils/search'

/** Text with the matching search words wrapped in <mark>. */
const props = defineProps<{ text: string; tokens?: string[] }>()
const parts = computed(() => highlightParts(props.text, props.tokens ?? []))
</script>

<template>
  <template v-for="(part, index) in parts" :key="index"
    ><mark v-if="part.match" class="help-mark">{{ part.text }}</mark
    ><template v-else>{{ part.text }}</template></template
  >
</template>
