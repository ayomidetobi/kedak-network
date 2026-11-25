<script setup lang="ts">
import { ref } from 'vue'
import { YEARLY_DISCOUNT_PERCENT, type BillingInterval } from '../../features/plans'

/** Monthly / Yearly segmented control (radiogroup, arrow keys move the selection). */
const model = defineModel<BillingInterval>({ required: true })

const options: { value: BillingInterval; label: string }[] = [
  { value: 'month', label: 'Monthly' },
  { value: 'year', label: 'Yearly' },
]
const buttons = ref<HTMLButtonElement[]>([])

function onKey(event: KeyboardEvent, index: number) {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
  event.preventDefault()
  const next = (index + 1) % options.length
  model.value = options[next]!.value
  buttons.value[next]?.focus()
}
</script>

<template>
  <div class="mk-billing" role="radiogroup" aria-label="Billing period">
    <button
      v-for="(option, index) in options"
      :key="option.value"
      ref="buttons"
      type="button"
      role="radio"
      class="mk-billing-option"
      :class="{ 'is-active': model === option.value }"
      :aria-checked="model === option.value"
      :tabindex="model === option.value ? 0 : -1"
      @click="model = option.value"
      @keydown="onKey($event, index)"
    >
      {{ option.label }}
      <span v-if="option.value === 'year'" class="mk-billing-save">
        Save {{ YEARLY_DISCOUNT_PERCENT }}%
      </span>
    </button>
  </div>
</template>
