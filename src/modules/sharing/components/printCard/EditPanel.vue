<script setup lang="ts">
import { computed, ref } from 'vue'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import { qrContrast } from '../../utils/printCard/color'
import {
  CARD_FIELDS,
  displayWebsite,
  FIELD_LABELS,
  FONTS,
  MAX_OVERRIDE_LENGTH,
  type CardField,
  type CardProfileData,
  type CardQr,
  type CardSide,
  type PrintCardDesign,
  type SideKey,
  type TextField,
} from '../../utils/printCard/design'
import { FONT_LABELS } from '../../utils/printCard/render'
import ColourField from './ColourField.vue'

/** Content and layout of the selected side: details, text overrides, alignment, fonts, QR. */
const props = defineProps<{
  design: PrintCardDesign
  side: SideKey
  data: CardProfileData
}>()
const emit = defineEmits<{
  'select-side': [side: SideKey]
  fields: [fields: CardField[]]
  override: [field: TextField, text: string]
  side: [patch: Partial<CardSide>, group: string | null]
  qr: [patch: Partial<CardQr>, group: string | null]
}>()

type Section = 'details' | 'layout' | 'qr'
const section = ref<Section>('details')
const sections: { key: Section; label: string }[] = [
  { key: 'details', label: 'Details' },
  { key: 'layout', label: 'Layout' },
  { key: 'qr', label: 'QR code' },
]

const current = computed(() => props.design[props.side])
const sideName = computed(() => (props.side === 'front' ? 'front' : 'back'))

function toggle(field: CardField, on: boolean) {
  const shown = new Set(current.value.fields)
  if (on) shown.add(field)
  else shown.delete(field)
  emit(
    'fields',
    CARD_FIELDS.filter((item) => shown.has(item)),
  )
}

function profileValue(field: TextField): string {
  const value = props.data[field]
  return field === 'website' ? displayWebsite(value) : value
}

const contrast = computed(() => qrContrast(current.value.qr))
const fontOptions = FONTS.map((font) => ({ value: font, label: FONT_LABELS[font] }))

const alignOptions = [
  { value: 'left', label: 'Left', icon: 'pi pi-align-left' },
  { value: 'center', label: 'Centre', icon: 'pi pi-align-center' },
  { value: 'right', label: 'Right', icon: 'pi pi-align-right' },
] as const
const valignOptions = [
  { value: 'top', label: 'Top' },
  { value: 'middle', label: 'Middle' },
  { value: 'bottom', label: 'Bottom' },
] as const
const scaleOptions = [
  { value: 's', label: 'S', name: 'Small' },
  { value: 'm', label: 'M', name: 'Medium' },
  { value: 'l', label: 'L', name: 'Large' },
] as const
const qrPositions = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Centre' },
  { value: 'right', label: 'Right' },
] as const
</script>

<template>
  <div class="print-panel-stack">
    <div
      class="ops-tabs sharing-tabs print-side-switch"
      role="radiogroup"
      aria-label="Side to edit"
    >
      <button
        v-for="option in ['front', 'back'] as const"
        :key="option"
        type="button"
        role="radio"
        class="ops-tab"
        :class="{ 'is-active': side === option }"
        :aria-checked="side === option"
        @click="emit('select-side', option)"
      >
        {{ option === 'front' ? 'Front' : 'Back' }}
      </button>
    </div>

    <div class="print-sections" role="tablist" aria-label="Edit sections">
      <button
        v-for="item in sections"
        :id="`print-section-${item.key}`"
        :key="item.key"
        type="button"
        role="tab"
        class="print-section-tab"
        :class="{ 'is-active': section === item.key }"
        :aria-selected="section === item.key"
        :aria-controls="`print-section-panel-${item.key}`"
        @click="section = item.key"
      >
        {{ item.label }}
      </button>
    </div>

    <!-- Details -->
    <div
      v-if="section === 'details'"
      id="print-section-panel-details"
      role="tabpanel"
      aria-labelledby="print-section-details"
      class="print-panel-stack"
    >
      <p class="settings-note sharing-note-tight">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>Changes here only affect the printed card, never your profile.</span>
      </p>
      <div v-for="field in CARD_FIELDS" :key="field" class="print-field">
        <label class="people-check print-field-toggle">
          <input
            type="checkbox"
            :checked="current.fields.includes(field)"
            @change="toggle(field, ($event.target as HTMLInputElement).checked)"
          />
          <span>
            <strong>{{ FIELD_LABELS[field] }}</strong>
            <small v-if="field === 'logo'">
              {{
                data.logoUrl
                  ? 'Your profile or company logo.'
                  : 'Add a logo to your profile to show it here.'
              }}
            </small>
            <small v-else-if="!current.fields.includes(field)">Hidden on the {{ sideName }}</small>
          </span>
        </label>
        <div v-if="field !== 'logo' && current.fields.includes(field)" class="people-field">
          <FloatLabel class="checkout-float-label" variant="in">
            <InputText
              :id="`print-override-${field}`"
              :model-value="design.overrides[field] ?? ''"
              :maxlength="MAX_OVERRIDE_LENGTH"
              autocomplete="off"
              @update:model-value="emit('override', field, $event ?? '')"
            />
            <label :for="`print-override-${field}`"> {{ FIELD_LABELS[field] }} on the card </label>
          </FloatLabel>
          <small class="print-field-hint">
            <template v-if="design.overrides[field]">
              Profile: {{ profileValue(field) || 'empty' }} ·
              <button type="button" class="print-link-button" @click="emit('override', field, '')">
                Use profile value
              </button>
            </template>
            <template v-else>
              {{
                profileValue(field)
                  ? `From your profile: ${profileValue(field)}`
                  : 'Empty on your profile. Type text to show it.'
              }}
            </template>
          </small>
        </div>
      </div>
    </div>

    <!-- Layout -->
    <div
      v-else-if="section === 'layout'"
      id="print-section-panel-layout"
      role="tabpanel"
      aria-labelledby="print-section-layout"
      class="print-panel-stack"
    >
      <div class="sharing-option">
        <span id="print-align" class="people-label">Text alignment</span>
        <div class="ops-tabs sharing-tabs" role="radiogroup" aria-labelledby="print-align">
          <button
            v-for="option in alignOptions"
            :key="option.value"
            type="button"
            role="radio"
            class="ops-tab"
            :class="{ 'is-active': current.align === option.value }"
            :aria-checked="current.align === option.value"
            @click="emit('side', { align: option.value }, null)"
          >
            <i :class="option.icon" aria-hidden="true"></i> {{ option.label }}
          </button>
        </div>
      </div>
      <div class="sharing-option">
        <span id="print-valign" class="people-label">Vertical position</span>
        <div class="ops-tabs sharing-tabs" role="radiogroup" aria-labelledby="print-valign">
          <button
            v-for="option in valignOptions"
            :key="option.value"
            type="button"
            role="radio"
            class="ops-tab"
            :class="{ 'is-active': current.valign === option.value }"
            :aria-checked="current.valign === option.value"
            @click="emit('side', { valign: option.value }, null)"
          >
            {{ option.label }}
          </button>
        </div>
      </div>
      <div class="sharing-option">
        <span id="print-scale" class="people-label">Text size</span>
        <div class="ops-tabs sharing-tabs" role="radiogroup" aria-labelledby="print-scale">
          <button
            v-for="option in scaleOptions"
            :key="option.value"
            type="button"
            role="radio"
            class="ops-tab"
            :class="{ 'is-active': current.scale === option.value }"
            :aria-checked="current.scale === option.value"
            :aria-label="option.name"
            @click="emit('side', { scale: option.value }, null)"
          >
            {{ option.label }}
          </button>
        </div>
      </div>
      <div class="people-field">
        <label for="print-font" class="people-label">Font</label>
        <Select
          :model-value="current.font"
          input-id="print-font"
          :options="fontOptions"
          option-label="label"
          option-value="value"
          class="kedak-select"
          aria-label="Font"
          @update:model-value="emit('side', { font: $event }, null)"
        />
      </div>
    </div>

    <!-- QR code -->
    <div
      v-else
      id="print-section-panel-qr"
      role="tabpanel"
      aria-labelledby="print-section-qr"
      class="print-panel-stack"
    >
      <label class="people-check">
        <input
          type="checkbox"
          :checked="current.qr.show"
          @change="emit('qr', { show: ($event.target as HTMLInputElement).checked }, null)"
        />
        <span>
          <strong>QR code on the {{ sideName }}</strong>
          <small>Opens your profile; scans count as QR visits in Analytics.</small>
        </span>
      </label>
      <template v-if="current.qr.show">
        <div class="sharing-option">
          <span id="print-qr-position" class="people-label">Position</span>
          <div class="ops-tabs sharing-tabs" role="radiogroup" aria-labelledby="print-qr-position">
            <button
              v-for="option in qrPositions"
              :key="option.value"
              type="button"
              role="radio"
              class="ops-tab"
              :class="{ 'is-active': current.qr.position === option.value }"
              :aria-checked="current.qr.position === option.value"
              @click="emit('qr', { position: option.value }, null)"
            >
              {{ option.label }}
            </button>
          </div>
        </div>
        <div class="sharing-option">
          <span id="print-qr-size" class="people-label">Size</span>
          <div class="ops-tabs sharing-tabs" role="radiogroup" aria-labelledby="print-qr-size">
            <button
              v-for="option in scaleOptions"
              :key="option.value"
              type="button"
              role="radio"
              class="ops-tab"
              :class="{ 'is-active': current.qr.size === option.value }"
              :aria-checked="current.qr.size === option.value"
              :aria-label="option.name"
              @click="emit('qr', { size: option.value }, null)"
            >
              {{ option.label }}
            </button>
          </div>
        </div>
        <ColourField
          id="print-qr-dark"
          label="Code colour (hex)"
          :model-value="current.qr.dark"
          :error="contrast.level === 'refuse' ? contrast.message : ''"
          @update:model-value="emit('qr', { dark: $event }, 'qr-dark')"
        />
        <ColourField
          id="print-qr-light"
          label="Code background (hex)"
          :model-value="current.qr.light"
          @update:model-value="emit('qr', { light: $event }, 'qr-light')"
        />
        <p v-if="contrast.level === 'warn'" class="settings-note print-warning" role="status">
          <i class="pi pi-exclamation-triangle" aria-hidden="true"></i>
          <span>{{ contrast.message }}</span>
        </p>
        <p class="settings-note sharing-note-tight">
          <i class="pi pi-qrcode" aria-hidden="true"></i>
          <span class="print-break">{{ data.qrValue }}</span>
        </p>
      </template>
    </div>
  </div>
</template>
