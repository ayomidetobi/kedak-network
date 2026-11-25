<script setup lang="ts">
import { TAG_COLOURS } from '../../../services/contacts'
import type { TagColour } from '../../../types/network'

/** Colour swatches for a tag (radio group). */
const model = defineModel<TagColour>({ required: true })
withDefaults(defineProps<{ label?: string }>(), { label: 'Colour' })
</script>

<template>
  <div class="conn-colour-picker" role="radiogroup" :aria-label="label">
    <button
      v-for="colour in TAG_COLOURS"
      :key="colour"
      type="button"
      role="radio"
      class="conn-colour-swatch"
      :class="[`is-${colour}`, { 'is-selected': model === colour }]"
      :aria-checked="model === colour"
      :aria-label="colour"
      :title="colour"
      @click="model = colour"
    >
      <i v-if="model === colour" class="pi pi-check" aria-hidden="true"></i>
    </button>
  </div>
</template>
