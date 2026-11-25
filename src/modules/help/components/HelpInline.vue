<script setup lang="ts">
import { computed } from 'vue'
import { parseInline } from '../utils/text'

/** Renders **bold** and `code` as real elements. Everything else is plain text. */
const props = defineProps<{ text: string }>()
const segments = computed(() => parseInline(props.text))
</script>

<template>
  <template v-for="(segment, index) in segments" :key="index"
    ><strong v-if="segment.kind === 'bold'">{{ segment.text }}</strong
    ><code v-else-if="segment.kind === 'code'" class="help-code">{{ segment.text }}</code
    ><template v-else>{{ segment.text }}</template></template
  >
</template>
