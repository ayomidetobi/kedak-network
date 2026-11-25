<script setup lang="ts" generic="T extends string | number">
import { ref } from 'vue'

/** Segmented radiogroup; arrow keys move the selection. */
const model = defineModel<T>({ required: true })
const props = defineProps<{
  options: { value: T; label: string }[]
  label: string
  compact?: boolean
}>()

const buttons = ref<HTMLButtonElement[]>([])

function onKey(event: KeyboardEvent, index: number) {
  const forward = ['ArrowRight', 'ArrowDown'].includes(event.key)
  const back = ['ArrowLeft', 'ArrowUp'].includes(event.key)
  if (!forward && !back) return
  event.preventDefault()
  const count = props.options.length
  const next = (index + (forward ? 1 : count - 1)) % count
  model.value = props.options[next]!.value
  buttons.value[next]?.focus()
}
</script>

<template>
  <div class="gf-seg" :class="{ 'is-compact': compact }" role="radiogroup" :aria-label="label">
    <button
      v-for="(option, index) in options"
      :key="option.value"
      ref="buttons"
      type="button"
      role="radio"
      class="gf-seg-option"
      :class="{ 'is-active': model === option.value }"
      :aria-checked="model === option.value"
      :tabindex="model === option.value ? 0 : -1"
      @click="model = option.value"
      @keydown="onKey($event, index)"
    >
      {{ option.label }}
    </button>
  </div>
</template>
