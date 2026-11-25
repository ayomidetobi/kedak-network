<script setup lang="ts">
import { useId } from 'vue'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Textarea from 'primevue/textarea'

/** One labelled text input in the house style (floating label, field error, optional hint/counter). */
const props = withDefaults(
  defineProps<{
    label: string
    error?: string
    hint?: string
    type?: 'text' | 'email' | 'tel' | 'url'
    autocomplete?: string
    maxlength?: number
    multiline?: boolean
    /** Show "120 / 500" under the field. */
    counter?: boolean
  }>(),
  {
    error: '',
    hint: '',
    type: 'text',
    autocomplete: 'off',
    maxlength: undefined,
    multiline: false,
    counter: false,
  },
)
const model = defineModel<string>({ required: true })
const id = useId()
</script>

<template>
  <div class="people-field profiles-field">
    <FloatLabel class="checkout-float-label" variant="in">
      <Textarea
        v-if="props.multiline"
        :id="id"
        v-model="model"
        rows="4"
        auto-resize
        :maxlength="props.maxlength"
        :invalid="Boolean(props.error)"
        :aria-describedby="props.hint || props.counter ? `${id}-hint` : undefined"
      />
      <InputText
        v-else
        :id="id"
        v-model="model"
        :type="props.type"
        :autocomplete="props.autocomplete"
        :maxlength="props.maxlength"
        :invalid="Boolean(props.error)"
        :aria-describedby="props.hint || props.counter ? `${id}-hint` : undefined"
      />
      <label :for="id">{{ props.label }}</label>
    </FloatLabel>
    <small v-if="props.error" class="ops-field-error" role="alert">{{ props.error }}</small>
    <small
      v-if="props.hint || props.counter"
      :id="`${id}-hint`"
      class="profiles-hint profiles-field-hint"
    >
      <span>{{ props.hint }}</span>
      <span
        v-if="props.counter"
        :class="{ 'is-over': props.maxlength && model.length > props.maxlength * 0.9 }"
      >
        {{ model.length }} / {{ props.maxlength }}
      </span>
    </small>
  </div>
</template>
