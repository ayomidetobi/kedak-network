<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import InputText from 'primevue/inputtext'
import {
  QR_COPPER,
  QR_INK,
  QR_SIZES,
  isHexColour,
  type QrErrorCorrection,
  type QrStyle,
} from '../../../services/sharing'

/**
 * QR code options: colour, background, error correction, Kedak mark and download size.
 * `brand` (Pro and Team) adds "Brand colour" first; it's drawn in ink when too light to scan.
 */
const props = withDefaults(
  defineProps<{ disabled?: boolean; brand?: string | null; brandScannable?: boolean }>(),
  { disabled: false, brand: null, brandScannable: true },
)
const style = defineModel<QrStyle>({ required: true })

type ColourOption = { value: QrStyle['foreground']; label: string; swatch: string | null }
const colours = computed<ColourOption[]>(() => [
  ...(props.brand ? [{ value: 'brand' as const, label: 'Brand colour', swatch: props.brand }] : []),
  { value: 'ink', label: 'Ink', swatch: QR_INK },
  { value: 'copper', label: 'Kedak copper', swatch: QR_COPPER },
  { value: 'custom', label: 'Custom', swatch: null },
])

const levels: { value: QrErrorCorrection; label: string; hint: string }[] = [
  { value: 'L', label: 'L', hint: 'Low (7%)' },
  { value: 'M', label: 'M', hint: 'Medium (15%)' },
  { value: 'Q', label: 'Q', hint: 'Quartile (25%)' },
  { value: 'H', label: 'H', hint: 'High (30%)' },
]

// The hex field keeps what the user types; the style only takes valid colours.
const hex = ref(style.value.customColour)
const hexError = ref('')
watch(
  () => style.value.customColour,
  (value) => {
    if (value.toLowerCase() !== hex.value.toLowerCase()) hex.value = value
  },
)

function setHex(value: string) {
  const normalised = value.startsWith('#') ? value : `#${value}`
  hex.value = value
  if (isHexColour(normalised)) {
    hexError.value = ''
    update({ customColour: normalised.toLowerCase() })
  } else {
    hexError.value = 'Use a hex colour like #1F3A5F.'
  }
}

function update(patch: Partial<QrStyle>) {
  const next = { ...style.value, ...patch }
  if (next.showMark) next.errorCorrection = 'H'
  style.value = next
}

function toggleMark(on: boolean) {
  update({ showMark: on, errorCorrection: on ? 'H' : style.value.errorCorrection })
}
</script>

<template>
  <fieldset class="sharing-options" :disabled="props.disabled">
    <legend class="visually-hidden">QR code options</legend>

    <div class="sharing-option">
      <span id="qr-colour-label" class="people-label">Colour</span>
      <div class="ops-tabs sharing-tabs" role="radiogroup" aria-labelledby="qr-colour-label">
        <button
          v-for="colour in colours"
          :key="colour.value"
          type="button"
          role="radio"
          class="ops-tab"
          :class="{ 'is-active': style.foreground === colour.value }"
          :aria-checked="style.foreground === colour.value"
          @click="update({ foreground: colour.value })"
        >
          <span
            class="sharing-swatch"
            :style="{ background: colour.swatch ?? style.customColour }"
            aria-hidden="true"
          ></span>
          {{ colour.label }}
        </button>
      </div>
      <div v-if="style.foreground === 'custom'" class="sharing-hex">
        <input
          type="color"
          class="sharing-colour-input"
          :value="isHexColour(style.customColour) ? style.customColour : '#1f3a5f'"
          aria-label="Pick a colour"
          @input="setHex(($event.target as HTMLInputElement).value)"
        />
        <div class="people-field">
          <label for="qr-hex" class="visually-hidden">Hex colour</label>
          <InputText
            id="qr-hex"
            :model-value="hex"
            :invalid="Boolean(hexError)"
            maxlength="7"
            spellcheck="false"
            autocomplete="off"
            @update:model-value="setHex(String($event ?? ''))"
          />
          <small v-if="hexError" class="ops-field-error" role="alert">{{ hexError }}</small>
        </div>
      </div>
      <p
        v-if="style.foreground === 'brand' && brand && !brandScannable"
        class="settings-note sharing-note-tight"
      >
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>Your brand colour is too light to scan, so the code is drawn in ink.</span>
      </p>
      <p v-if="style.foreground === 'custom'" class="settings-note sharing-note-tight">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>Dark colours scan best. Keep strong contrast with the background.</span>
      </p>
    </div>

    <div class="sharing-option">
      <span id="qr-bg-label" class="people-label">Background</span>
      <div class="ops-tabs sharing-tabs" role="radiogroup" aria-labelledby="qr-bg-label">
        <button
          v-for="option in ['white', 'transparent'] as const"
          :key="option"
          type="button"
          role="radio"
          class="ops-tab"
          :class="{ 'is-active': style.background === option }"
          :aria-checked="style.background === option"
          @click="update({ background: option })"
        >
          <i :class="option === 'white' ? 'pi pi-stop' : 'pi pi-clone'" aria-hidden="true"></i>
          {{ option === 'white' ? 'White' : 'Transparent' }}
        </button>
      </div>
    </div>

    <div class="sharing-option">
      <span id="qr-ec-label" class="people-label">Error correction</span>
      <div class="ops-tabs sharing-tabs" role="radiogroup" aria-labelledby="qr-ec-label">
        <button
          v-for="level in levels"
          :key="level.value"
          type="button"
          role="radio"
          class="ops-tab"
          :class="{ 'is-active': style.errorCorrection === level.value }"
          :aria-checked="style.errorCorrection === level.value"
          :disabled="style.showMark && level.value !== 'H'"
          :title="level.hint"
          @click="update({ errorCorrection: level.value })"
        >
          {{ level.label }}
        </button>
      </div>
      <p class="settings-note sharing-note-tight">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span v-if="style.showMark">The Kedak mark covers part of the code, so it uses High.</span>
        <span v-else
          >Share of the code that can be damaged and still scan: L 7%, M 15%, Q 25%, H 30%. Higher
          is sturdier but denser.</span
        >
      </p>
    </div>

    <label class="people-check">
      <input
        type="checkbox"
        :checked="style.showMark"
        @change="toggleMark(($event.target as HTMLInputElement).checked)"
      />
      <span>
        <strong>Kedak mark in the centre</strong>
        <small>Adds the logo; error correction switches to High so it still scans.</small>
      </span>
    </label>

    <div class="sharing-option">
      <span id="qr-size-label" class="people-label">PNG size (px)</span>
      <div class="ops-tabs sharing-tabs" role="radiogroup" aria-labelledby="qr-size-label">
        <button
          v-for="size in QR_SIZES"
          :key="size"
          type="button"
          role="radio"
          class="ops-tab"
          :class="{ 'is-active': style.size === size }"
          :aria-checked="style.size === size"
          @click="update({ size })"
        >
          {{ size }}
        </button>
      </div>
    </div>
  </fieldset>
</template>
