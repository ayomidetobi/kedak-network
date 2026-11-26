import { computed, onBeforeUnmount, watch } from 'vue'
import { installDemoLock } from '../services/demoLock'
import { DEMO_DISABLED_TITLE, demoMode } from '../services/demoStatus'

/**
 * Read-only demo mode for components: `isDemo` (from /auth/me `demo`) and the tooltip to put on
 * anything disabled because of it. Most controls need nothing: see services/demoLock.ts.
 */
export function useDemoMode() {
  return { isDemo: computed(() => demoMode.value), disabledTitle: DEMO_DISABLED_TITLE }
}

/** Installs the page-wide demo lock while demo mode is on. Call once, in App.vue. */
export function useDemoLock() {
  let stop: (() => void) | undefined
  watch(
    demoMode,
    (on) => {
      stop?.()
      stop = on ? installDemoLock() : undefined
    },
    { immediate: true, flush: 'post' },
  )
  onBeforeUnmount(() => stop?.())
}
