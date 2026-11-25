<script setup lang="ts">
import { useId } from 'vue'
import ToggleSwitch from 'primevue/toggleswitch'

/** A setting that is on or off: title, one line of help and a switch. */
const props = withDefaults(defineProps<{ title: string; text?: string }>(), { text: '' })
const model = defineModel<boolean>({ required: true })
const id = useId()
</script>

<template>
  <div class="profiles-switch-row">
    <label :for="id" class="profiles-switch-copy">
      <strong>{{ props.title }}</strong>
      <small v-if="props.text">{{ props.text }}</small>
    </label>
    <ToggleSwitch v-model="model" :input-id="id" class="profiles-switch" />
  </div>
</template>
