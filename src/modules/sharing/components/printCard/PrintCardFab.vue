<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import type { FabAction } from '../../utils/printCard/design'

/**
 * Floating action button with a speed dial (phones and tablets): labelled pill + round icon per
 * action. Escape closes it and returns focus to the button.
 */
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ toggle: [open: boolean]; action: [action: FabAction] }>()

const actions: { key: FabAction; label: string; icon: string }[] = [
  { key: 'upload', label: 'Upload your own', icon: 'pi pi-image' },
  { key: 'templates', label: 'Templates', icon: 'pi pi-th-large' },
  { key: 'colors', label: 'Colors', icon: 'pi pi-palette' },
  { key: 'edit', label: 'Edit', icon: 'pi pi-pencil' },
]

const root = ref<HTMLElement | null>(null)
const fab = ref<HTMLButtonElement | null>(null)

watch(
  () => props.open,
  async (open) => {
    if (!open) return
    await nextTick()
    root.value?.querySelector<HTMLElement>('.print-dial-item')?.focus()
  },
)

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open) {
    event.stopPropagation()
    emit('toggle', false)
    fab.value?.focus()
  }
}
</script>

<template>
  <div ref="root" class="print-fab" :class="{ 'is-open': open }" @keydown="onKeydown">
    <div
      v-if="open"
      class="print-dial-backdrop"
      aria-hidden="true"
      @click="emit('toggle', false)"
    ></div>
    <ul v-show="open" id="print-dial" class="print-dial" aria-label="Design tools">
      <li v-for="action in actions" :key="action.key">
        <button type="button" class="print-dial-item" @click="emit('action', action.key)">
          <span class="print-dial-label">{{ action.label }}</span>
          <span class="print-dial-icon" aria-hidden="true"><i :class="action.icon"></i></span>
        </button>
      </li>
    </ul>
    <button
      ref="fab"
      type="button"
      class="print-fab-button"
      :aria-expanded="open"
      aria-controls="print-dial"
      :aria-label="open ? 'Close design tools' : 'Open design tools'"
      @click="emit('toggle', !open)"
    >
      <i :class="open ? 'pi pi-times' : 'pi pi-pencil'" aria-hidden="true"></i>
    </button>
  </div>
</template>
