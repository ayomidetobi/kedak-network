<script setup lang="ts">
import { computed } from 'vue'
import { textContrastWarning } from '../../utils/printCard/color'
import type { CardColors } from '../../utils/printCard/design'
import { COLOR_PRESETS, brandCardColors } from '../../utils/printCard/templates'
import ColourField from './ColourField.vue'

/**
 * Background (solid or gradient), text and accent colours: presets plus custom hex. `brand`
 * (Pro and Team) adds a "Brand colour" preset first.
 */
const props = withDefaults(defineProps<{ colors: CardColors; brand?: string | null }>(), {
  brand: null,
})
const presets = computed(() =>
  props.brand
    ? [{ label: 'Brand colour', colors: brandCardColors(props.brand) }, ...COLOR_PRESETS]
    : COLOR_PRESETS,
)
const emit = defineEmits<{ change: [patch: Partial<CardColors>, group: string | null] }>()

const isPreset = (preset: CardColors) =>
  preset.background === props.colors.background &&
  preset.text === props.colors.text &&
  preset.accent === props.colors.accent &&
  preset.gradient === props.colors.gradient &&
  (!preset.gradient || preset.background2 === props.colors.background2)

const swatch = (colors: CardColors) =>
  colors.gradient
    ? `linear-gradient(135deg, ${colors.background}, ${colors.background2})`
    : colors.background

const warning = computed(() =>
  textContrastWarning(
    props.colors.text,
    props.colors.gradient
      ? [props.colors.background, props.colors.background2]
      : [props.colors.background],
  ),
)
</script>

<template>
  <div class="print-panel-stack">
    <div class="sharing-option">
      <span id="print-presets" class="people-label">Presets</span>
      <div class="print-presets" role="radiogroup" aria-labelledby="print-presets">
        <button
          v-for="preset in presets"
          :key="preset.label"
          type="button"
          role="radio"
          class="print-preset"
          :class="{ 'is-active': isPreset(preset.colors) }"
          :aria-checked="isPreset(preset.colors)"
          :aria-label="preset.label"
          :title="preset.label"
          :style="{ '--preset-bg': swatch(preset.colors) }"
          @click="emit('change', { ...preset.colors }, null)"
        >
          <span class="print-preset-chip" aria-hidden="true">
            <span :style="{ color: preset.colors.text }">Aa</span>
            <i :style="{ background: preset.colors.accent }"></i>
          </span>
          <small>{{ preset.label }}</small>
        </button>
      </div>
    </div>

    <label class="people-check">
      <input
        type="checkbox"
        :checked="colors.gradient"
        @change="emit('change', { gradient: ($event.target as HTMLInputElement).checked }, null)"
      />
      <span>
        <strong>Gradient background</strong>
        <small>Blend from the background colour to a second colour.</small>
      </span>
    </label>

    <ColourField
      id="print-colour-background"
      :label="colors.gradient ? 'Background, start (hex)' : 'Background (hex)'"
      :model-value="colors.background"
      @update:model-value="emit('change', { background: $event }, 'background')"
    />
    <ColourField
      v-if="colors.gradient"
      id="print-colour-background2"
      label="Background, end (hex)"
      :model-value="colors.background2"
      @update:model-value="emit('change', { background2: $event }, 'background2')"
    />
    <ColourField
      id="print-colour-text"
      label="Text (hex)"
      :model-value="colors.text"
      @update:model-value="emit('change', { text: $event }, 'text')"
    />
    <ColourField
      id="print-colour-accent"
      label="Accent (hex)"
      :model-value="colors.accent"
      @update:model-value="emit('change', { accent: $event }, 'accent')"
    />
    <p v-if="warning" class="settings-note print-warning" role="status">
      <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
      <span>{{ warning }}</span>
    </p>
  </div>
</template>
