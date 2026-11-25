<script setup lang="ts">
import { ref } from 'vue'
import ActionButton from './ActionButton.vue'
import { copyText } from '../utils/clipboard'

/** Copies `text` and confirms with "Copied" for two seconds (subtle info-blue action). */
const props = withDefaults(
  defineProps<{ text: string; label?: string; copiedLabel?: string; compact?: boolean; full?: boolean }>(),
  { label: 'Copy', copiedLabel: 'Copied', compact: false, full: false },
)
const emit = defineEmits<{ copied: [] }>()

const copied = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

async function copy() {
  await copyText(props.text)
  copied.value = true
  emit('copied')
  clearTimeout(timer)
  timer = setTimeout(() => (copied.value = false), 2000)
}
</script>

<template>
  <ActionButton
    kind="edit"
    :icon="copied ? 'pi pi-check' : 'pi pi-copy'"
    :label="copied ? copiedLabel : label"
    :compact="compact"
    :full="full"
    @click="copy"
  />
</template>
