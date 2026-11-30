<script setup lang="ts">
import { MAX_QUANTITY } from '../cart'

/** − n + stepper (1..20). */
const props = withDefaults(defineProps<{ label?: string; disabled?: boolean; max?: number }>(), {
  label: 'Quantity',
  disabled: false,
  max: MAX_QUANTITY,
})
const model = defineModel<number>({ required: true })
</script>

<template>
  <div class="quantity-control shop-quantity" role="group" :aria-label="props.label">
    <button
      type="button"
      :disabled="props.disabled || model <= 1"
      aria-label="Decrease quantity"
      @click="model = Math.max(1, model - 1)"
    >
      <i class="pi pi-minus" aria-hidden="true"></i>
    </button>
    <output aria-live="polite">{{ model }}</output>
    <button
      type="button"
      :disabled="props.disabled || model >= props.max"
      aria-label="Increase quantity"
      @click="model = Math.min(props.max, model + 1)"
    >
      <i class="pi pi-plus" aria-hidden="true"></i>
    </button>
  </div>
</template>
