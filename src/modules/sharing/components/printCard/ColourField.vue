<script setup lang="ts">
import { ref, watch } from 'vue'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import { expandHex } from '../../../profiles/utils'

/**
 * A colour as a hex field plus the native picker (the branding colour pattern). Emits only
 * valid #rrggbb values; typing an incomplete value shows the field error instead.
 */
const props = defineProps<{ id: string; label: string; modelValue: string; error?: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const text = ref(props.modelValue)
watch(
  () => props.modelValue,
  (value) => {
    if (expandHex(value) !== expandHex(text.value)) text.value = value
  },
)

const invalid = ref('')
function onText(value: string | undefined) {
  text.value = (value ?? '').trim()
  const candidate = expandHex(text.value.startsWith('#') ? text.value : `#${text.value}`)
  if (candidate) {
    invalid.value = ''
    emit('update:modelValue', candidate)
  } else {
    invalid.value = 'Use a hex colour like #c4622d.'
  }
}

function onPick(value: string) {
  text.value = value
  invalid.value = ''
  emit('update:modelValue', value)
}
</script>

<template>
  <div class="profiles-hex-row print-colour-row">
    <div class="people-field">
      <FloatLabel class="checkout-float-label" variant="in">
        <InputText
          :id="id"
          :model-value="text"
          maxlength="7"
          autocomplete="off"
          spellcheck="false"
          :invalid="Boolean(invalid || error)"
          @update:model-value="onText"
        />
        <label :for="id">{{ label }}</label>
      </FloatLabel>
      <small v-if="invalid || error" class="ops-field-error" role="alert">{{
        invalid || error
      }}</small>
    </div>
    <label class="profiles-colour-picker" :style="{ '--swatch': modelValue }">
      <span class="visually-hidden">Pick the {{ label.toLowerCase() }}</span>
      <input
        type="color"
        :value="modelValue"
        @input="onPick(($event.target as HTMLInputElement).value)"
      />
    </label>
  </div>
</template>
