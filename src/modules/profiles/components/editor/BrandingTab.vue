<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import { isHexColour } from '../../../../services/profiles'
import FeatureGate from '../../../../features/FeatureGate.vue'
import type { CardStyle, CardTone, Profile } from '../../../../types/network'
import { ACCENT_PRESETS, expandHex, readableTextOn } from '../../utils'
import ImageUploadField from '../ImageUploadField.vue'
import CardDecor from '../public/CardDecor.vue'

/**
 * Branding: card colour and design (every plan), then accent colour, cover and logo (custom
 * branding feature). The card samples use the real public card styles (bc-* in profiles.css).
 */
const props = defineProps<{ errors: Record<string, string> }>()
const model = defineModel<Profile>({ required: true })

const id = useId()
const hex = ref(model.value.branding.accent)
watch(
  () => model.value.branding.accent,
  (value) => {
    if (expandHex(value) !== expandHex(hex.value)) hex.value = value
  },
)
const hexError = computed(() => {
  if (!hex.value.trim()) return 'Enter a hex colour like #c4622d.'
  if (!isHexColour(hex.value.startsWith('#') ? hex.value : `#${hex.value}`))
    return 'Use a hex colour like #c4622d.'
  return props.errors['branding.accent'] ?? ''
})

function onHex(value: string | undefined) {
  hex.value = (value ?? '').trim()
  const candidate = hex.value.startsWith('#') ? hex.value : `#${hex.value}`
  if (isHexColour(candidate)) model.value.branding.accent = expandHex(candidate)
}

function pick(value: string) {
  model.value.branding.accent = value
  hex.value = value
}

const isPreset = computed(() =>
  ACCENT_PRESETS.some((preset) => preset.value === expandHex(model.value.branding.accent)),
)

const tones: { value: CardTone; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
]
const designs: { value: CardStyle; label: string; text: string }[] = [
  { value: 'default', label: 'Default', text: 'Flat card with soft shapes' },
  { value: 'clay', label: 'Claymorphism', text: 'Soft and puffy, like clay' },
  { value: 'neu', label: 'Neumorphism', text: 'Raised from the page' },
]
/** Samples follow the chosen accent. */
const sampleAccent = computed(() => {
  const accent = expandHex(model.value.branding.accent) || '#c4622d'
  return { '--profile-accent': accent, '--profile-accent-bright': accent }
})
</script>

<template>
  <div class="connect-stack">
    <section class="info-card ops-panel" aria-labelledby="branding-card">
      <h2 id="branding-card">Card design</h2>
      <p class="profiles-section-intro">
        The profile card and the company card on your public page. Available on every plan.
      </p>

      <h3 id="branding-tone" class="profiles-subheading">Card colour</h3>
      <div class="profiles-card-options is-two" role="radiogroup" aria-labelledby="branding-tone">
        <button
          v-for="option in tones"
          :key="option.value"
          type="button"
          role="radio"
          class="profiles-card-option"
          :class="{ 'is-active': model.branding.cardTone === option.value }"
          :aria-checked="model.branding.cardTone === option.value"
          :style="sampleAccent"
          @click="model.branding.cardTone = option.value"
        >
          <span
            class="profiles-card-sample bc-card"
            :class="[`is-${option.value}`, `is-${model.branding.cardStyle}`]"
            aria-hidden="true"
          >
            <CardDecor v-if="model.branding.cardStyle !== 'neu'" />
            <span class="profiles-card-sample-dot bc-tile"></span>
            <span class="profiles-card-sample-lines"><span></span><span></span></span>
          </span>
          <strong>{{ option.label }}</strong>
        </button>
      </div>

      <h3 id="branding-style" class="profiles-subheading">Card style</h3>
      <div class="profiles-card-options" role="radiogroup" aria-labelledby="branding-style">
        <button
          v-for="option in designs"
          :key="option.value"
          type="button"
          role="radio"
          class="profiles-card-option"
          :class="{ 'is-active': model.branding.cardStyle === option.value }"
          :aria-checked="model.branding.cardStyle === option.value"
          :style="sampleAccent"
          @click="model.branding.cardStyle = option.value"
        >
          <span
            class="profiles-card-sample bc-card"
            :class="[`is-${model.branding.cardTone}`, `is-${option.value}`]"
            aria-hidden="true"
          >
            <CardDecor v-if="option.value !== 'neu'" />
            <span class="profiles-card-sample-dot bc-tile"></span>
            <span class="profiles-card-sample-lines"><span></span><span></span></span>
          </span>
          <strong>{{ option.label }}</strong>
          <small>{{ option.text }}</small>
        </button>
      </div>
    </section>

    <FeatureGate feature="profile.custom-branding">
      <div class="connect-stack">
        <section class="info-card ops-panel" aria-labelledby="branding-colour">
          <h2 id="branding-colour">Accent colour</h2>
          <p class="profiles-section-intro">
            Used for buttons, icons and the card on your public profile.
          </p>
          <div class="profiles-swatches" role="radiogroup" aria-label="Accent colour">
            <button
              v-for="preset in ACCENT_PRESETS"
              :key="preset.value"
              type="button"
              role="radio"
              class="profiles-swatch"
              :class="{ 'is-active': expandHex(model.branding.accent) === preset.value }"
              :style="{ '--swatch': preset.value, '--swatch-on': readableTextOn(preset.value) }"
              :aria-checked="expandHex(model.branding.accent) === preset.value"
              :aria-label="preset.label"
              :title="preset.label"
              @click="pick(preset.value)"
            >
              <i
                v-if="expandHex(model.branding.accent) === preset.value"
                class="pi pi-check"
                aria-hidden="true"
              ></i>
            </button>
            <span
              v-if="!isPreset"
              class="profiles-swatch is-active is-custom"
              :style="{
                '--swatch': expandHex(model.branding.accent) || '#c4622d',
                '--swatch-on': readableTextOn(model.branding.accent),
              }"
              role="img"
              aria-label="Custom colour (selected)"
            >
              <i class="pi pi-check" aria-hidden="true"></i>
            </span>
          </div>
          <div class="profiles-hex-row">
            <div class="people-field">
              <FloatLabel class="checkout-float-label" variant="in">
                <InputText
                  :id="`${id}-hex`"
                  :model-value="hex"
                  maxlength="7"
                  autocomplete="off"
                  spellcheck="false"
                  :invalid="Boolean(hexError)"
                  @update:model-value="onHex"
                />
                <label :for="`${id}-hex`">Custom colour (hex)</label>
              </FloatLabel>
              <small v-if="hexError" class="ops-field-error" role="alert">{{ hexError }}</small>
            </div>
            <label
              class="profiles-colour-picker"
              :style="{ '--swatch': expandHex(model.branding.accent) || '#c4622d' }"
            >
              <span class="visually-hidden">Pick a colour</span>
              <input
                type="color"
                :value="expandHex(model.branding.accent) || '#c4622d'"
                @input="pick(($event.target as HTMLInputElement).value)"
              />
            </label>
          </div>
        </section>

        <section class="info-card ops-panel" aria-labelledby="branding-images">
          <h2 id="branding-images">Cover and logo</h2>
          <div class="profiles-form-grid">
            <ImageUploadField
              v-model="model.branding.coverUrl"
              label="Cover image"
              purpose="cover"
              shape="wide"
              hint="Shown behind your header. Wide images (3:1) work best."
            />
            <ImageUploadField
              v-model="model.branding.logoUrl"
              label="Logo"
              purpose="logo"
              shape="square"
              hint="Shown in the header corner. Transparent PNG works best."
            />
          </div>
        </section>
      </div>
    </FeatureGate>
  </div>
</template>
