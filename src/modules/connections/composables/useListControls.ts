import { onBeforeUnmount, ref, watch, type Ref } from 'vue'

/** A copy of `source` that follows it after `ms` of quiet (search boxes: 300 ms). */
export function useDebouncedRef<T>(source: Ref<T>, ms = 300): Ref<T> {
  const debounced = ref(source.value) as Ref<T>
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(source, (value) => {
    clearTimeout(timer)
    timer = setTimeout(() => (debounced.value = value), ms)
  })
  onBeforeUnmount(() => clearTimeout(timer))
  return debounced
}

export const PAGE_SIZES = [10, 20, 50] as const

/** Page size remembered per list in this browser (falls back to 20). */
export function usePageSize(key: string): Ref<number> {
  const storageKey = `kedak-connect-page-size:${key}`
  let initial = 20
  try {
    const saved = Number(localStorage.getItem(storageKey))
    if ((PAGE_SIZES as readonly number[]).includes(saved)) initial = saved
  } catch {
    // Storage blocked: use the default.
  }
  const size = ref(initial)
  watch(size, (value) => {
    try {
      localStorage.setItem(storageKey, String(value))
    } catch {
      // Not remembered; still works for this visit.
    }
  })
  return size
}
