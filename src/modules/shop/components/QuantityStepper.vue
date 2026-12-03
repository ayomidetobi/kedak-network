<script setup lang="ts">
import { MAX_QUANTITY } from '../cart'

/** − n + stepper (min..max, default 1..20). `noun` names the value for the +/− buttons. */
const props = withDefaults(
  defineProps<{ label?: string; disabled?: boolean; min?: number; max?: number; noun?: string }>(),
  {
    label: 'Quantity',
    disabled: false,
    min: 1,
    max: MAX_QUANTITY,
    noun: 'quantity',
  },
)
const model = defineModel<number>({ required: true })
</script>

<template>
  <div class="quantity-control shop-quantity" role="group" :aria-label="props.label">
    <button
      type="button"
      :disabled="props.disabled || model <= props.min"
      :aria-label="`Decrease ${props.noun}`"
      @click="model = Math.max(props.min, model - 1)"
    >
      <i class="pi pi-minus" aria-hidden="true"></i>
    </button>
    <output aria-live="polite">{{ model }}</output>
    <button
      type="button"
      :disabled="props.disabled || model >= props.max"
      :aria-label="`Increase ${props.noun}`"
      @click="model = Math.min(props.max, model + 1)"
    >
      <i class="pi pi-plus" aria-hidden="true"></i>
    </button>
  </div>
</template>
