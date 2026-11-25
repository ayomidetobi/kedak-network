<script setup lang="ts">
import { computed } from 'vue'
import Select from 'primevue/select'
import Skeleton from 'primevue/skeleton'
import type { Profile } from '../../../types/network'

/** Choose which of my profiles a sharing tool works on (primary listed first). */
const props = withDefaults(
  defineProps<{
    profiles: Profile[]
    loading?: boolean
    label?: string
    inputId?: string
    /** Offer "No profile" (cards can be unassigned). */
    allowNone?: boolean
  }>(),
  { loading: false, label: 'Profile', inputId: 'share-profile', allowNone: false },
)
const model = defineModel<string | null>({ required: true })

/** PrimeVue shows null as “nothing selected”, so “No profile” uses a sentinel value. */
const NONE = '__none__'
const selected = computed({
  get: () => model.value ?? (props.allowNone ? NONE : null),
  set: (value: string | null) => (model.value = value === NONE ? null : value),
})

const options = computed(() => {
  const list = props.profiles.map((profile) => ({
    value: profile.id,
    label: `${profile.label} · /@${profile.slug}${profile.isPrimary ? ' (primary)' : ''}`,
  }))
  return props.allowNone ? [{ value: NONE, label: 'No profile (unassigned)' }, ...list] : list
})
</script>

<template>
  <div class="people-field sharing-picker">
    <label :for="inputId" class="people-label">{{ label }}</label>
    <Skeleton v-if="loading" height="40px" border-radius="10px" class="sharing-picker-skeleton" />
    <Select
      v-else
      v-model="selected"
      :input-id="inputId"
      :options="options"
      option-label="label"
      option-value="value"
      class="kedak-select"
      :aria-label="label"
    />
  </div>
</template>
