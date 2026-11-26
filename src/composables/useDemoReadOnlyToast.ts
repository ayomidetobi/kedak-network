import { watch } from 'vue'
import { useToast } from 'primevue/usetoast'
import type { ToastMessageOptions } from 'primevue/toast'
import { DEMO_READ_ONLY_MESSAGE, demoReadOnlyHits } from '../services/demoStatus'

export const DEMO_TOAST_GAP_MS = 3000

/**
 * One info toast per burst of read-only refusals (a save that fires several requests shows it
 * once; again after 3 s). Pages that toast their own error for the same refusal ("Couldn't
 * save: This is a read-only demo…") are silenced, so the visitor sees one message, not two.
 * Call once, in App.vue (the toast service is one shared object).
 */
export function useDemoReadOnlyToast(now: () => number = Date.now) {
  const toast = useToast()
  const add = toast.add.bind(toast)
  toast.add = (message: ToastMessageOptions) => {
    const text = `${message.summary ?? ''} ${message.detail ?? ''}`
    if (message.severity === 'error' && text.includes(DEMO_READ_ONLY_MESSAGE)) return
    add(message)
  }
  let lastShown = -Infinity
  watch(demoReadOnlyHits, () => {
    const time = now()
    if (time - lastShown < DEMO_TOAST_GAP_MS) return
    lastShown = time
    add({ severity: 'info', summary: DEMO_READ_ONLY_MESSAGE, life: DEMO_TOAST_GAP_MS })
  })
}
