<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'

/**
 * A designer panel. Docked (desktop): an ordinary card in the side column. Otherwise a bottom
 * sheet dialog: focus moves into it when it opens, Tab stays inside, Escape or the close button
 * closes it and focus returns to whatever opened it (the floating button).
 */
const props = defineProps<{
  open: boolean
  docked: boolean
  title: string
  panelId: string
  /** Focused on close when the element that opened the sheet is gone or hidden (speed dial). */
  fallbackFocus?: string
}>()
const emit = defineEmits<{ close: [] }>()

const sheet = ref<HTMLElement | null>(null)
let returnFocus: HTMLElement | null = null

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function focusables(): HTMLElement[] {
  return Array.from(sheet.value?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(
    (element) => element.offsetParent !== null || element === document.activeElement,
  )
}

function onKeydown(event: KeyboardEvent) {
  if (props.docked || !props.open) return
  if (event.key === 'Escape') {
    event.stopPropagation()
    emit('close')
    return
  }
  if (event.key !== 'Tab') return
  const items = focusables()
  if (!items.length) return
  const first = items[0]!
  const last = items[items.length - 1]!
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

watch(
  () => [props.open, props.docked] as const,
  async ([open, docked]) => {
    if (docked) return
    if (open) {
      returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
      await nextTick()
      sheet.value?.querySelector<HTMLElement>('.print-sheet-close')?.focus()
    } else {
      restoreFocus()
    }
  },
)

function restoreFocus() {
  const target =
    returnFocus && returnFocus.isConnected && returnFocus.offsetParent !== null
      ? returnFocus
      : props.fallbackFocus
        ? document.querySelector<HTMLElement>(props.fallbackFocus)
        : null
  target?.focus()
  returnFocus = null
}

onBeforeUnmount(() => {
  if (props.open && !props.docked) restoreFocus()
})
</script>

<template>
  <section
    v-if="docked"
    class="info-card ops-panel print-panel"
    :aria-labelledby="`${panelId}-title`"
  >
    <h2 :id="`${panelId}-title`">{{ title }}</h2>
    <slot />
  </section>
  <Teleport v-else to="body">
    <Transition name="print-sheet">
      <div v-if="open" class="print-sheet-backdrop" @click.self="emit('close')">
        <div
          :id="panelId"
          ref="sheet"
          class="print-sheet"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="`${panelId}-title`"
          @keydown="onKeydown"
        >
          <header class="print-sheet-head">
            <span class="print-sheet-grip" aria-hidden="true"></span>
            <h2 :id="`${panelId}-title`">{{ title }}</h2>
            <button
              type="button"
              class="print-icon-button print-sheet-close"
              aria-label="Close"
              @click="emit('close')"
            >
              <i class="pi pi-times" aria-hidden="true"></i>
            </button>
          </header>
          <div class="print-sheet-body">
            <slot />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
