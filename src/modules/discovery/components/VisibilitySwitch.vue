<script setup lang="ts">
import { nextTick, ref } from 'vue'
import Skeleton from 'primevue/skeleton'
import ToggleSwitch from 'primevue/toggleswitch'
import BarsLoader from '../../../components/BarsLoader.vue'

/**
 * A labelled on/off setting: title and explanation on the left, an accent switch on the right
 * (role="switch" with aria-checked from PrimeVue). The parent saves on `change`; while
 * `saving`, the bars show and the switch is locked. `loading` = no data yet (switch placeholder).
 */
const props = withDefaults(
  defineProps<{
    id: string
    label: string
    description?: string
    checked?: boolean
    loading?: boolean
    saving?: boolean
    disabled?: boolean
  }>(),
  { description: '', checked: false, loading: false, saving: false, disabled: false },
)
const emit = defineEmits<{ change: [value: boolean] }>()

/**
 * The switch only shows saved state: PrimeVue flips its own copy on click, so remount it with
 * `checked` (until the parent saves, or when a confirm is cancelled), keeping keyboard focus.
 */
const revision = ref(0)
async function onToggle(value: boolean) {
  emit('change', value)
  revision.value += 1
  await nextTick()
  document.getElementById(props.id)?.focus()
}
</script>

<template>
  <div class="discovery-switch-row" :class="{ 'is-on': props.checked && !props.loading }">
    <span class="discovery-switch-copy">
      <label :id="`${props.id}-label`" :for="props.id"
        ><strong>{{ props.label }}</strong></label
      >
      <small v-if="props.description || $slots.default" :id="`${props.id}-desc`"
        ><slot>{{ props.description }}</slot></small
      >
    </span>
    <span class="discovery-switch-control">
      <BarsLoader v-if="props.saving" label="Saving" />
      <Skeleton v-if="props.loading" width="2.75rem" height="1.5rem" border-radius="999px" />
      <ToggleSwitch
        v-else
        :key="revision"
        :input-id="props.id"
        class="discovery-switch"
        :model-value="props.checked"
        :disabled="props.disabled || props.saving"
        :aria-labelledby="`${props.id}-label`"
        :pt="{
          input: {
            'aria-describedby':
              props.description || $slots.default ? `${props.id}-desc` : undefined,
          },
        }"
        @update:model-value="onToggle"
      />
    </span>
  </div>
</template>
