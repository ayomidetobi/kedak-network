<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import FloatLabel from 'primevue/floatlabel'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'

/**
 * "Ends" picker for comps and overrides: no end, a preset length, or a custom date. The model is
 * an ISO date-time (end of the chosen day, UTC) or null for "no end date".
 */
const props = withDefaults(defineProps<{ label?: string; noneLabel?: string; error?: string }>(), {
  label: 'Ends',
  noneLabel: 'No end date',
  error: '',
})
const model = defineModel<string | null>({ default: null })

type Choice = 'none' | '30' | '90' | '180' | '365' | 'custom'
const options = computed<{ value: Choice; label: string }[]>(() => [
  { value: 'none', label: props.noneLabel },
  { value: '30', label: 'In 1 month' },
  { value: '90', label: 'In 3 months' },
  { value: '180', label: 'In 6 months' },
  { value: '365', label: 'In 1 year' },
  { value: 'custom', label: 'On a date…' },
])
const choice = ref<Choice>('none')
const custom = ref('')
const selectId = useId()
const dateId = useId()

function endOfDay(date: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  return `${date}T23:59:59.000Z`
}
const today = new Date().toISOString().slice(0, 10)

watch(
  [choice, custom],
  () => {
    if (choice.value === 'none') model.value = null
    else if (choice.value === 'custom') model.value = endOfDay(custom.value)
    else {
      const days = Number(choice.value)
      model.value = endOfDay(new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10))
    }
  },
  { immediate: true },
)

/** Back to "no end date" (forms call it when they reset). */
function reset() {
  choice.value = 'none'
  custom.value = ''
}
defineExpose({ reset })
</script>

<template>
  <div class="people-field ops-end-date">
    <label class="people-label" :for="selectId">{{ props.label }}</label>
    <Select
      v-model="choice"
      :input-id="selectId"
      :options="options"
      option-label="label"
      option-value="value"
      class="kedak-select"
    />
    <FloatLabel v-if="choice === 'custom'" class="checkout-float-label" variant="in">
      <InputText
        :id="dateId"
        v-model="custom"
        type="date"
        :min="today"
        :invalid="Boolean(props.error)"
      />
      <label :for="dateId">End date</label>
    </FloatLabel>
    <small v-if="props.error" class="ops-field-error">{{ props.error }}</small>
  </div>
</template>
