import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

/** "Nice" axis ticks from 0 to at least `max` (about `count` steps of 1, 2, 2.5 or 5 × 10^n). */
export function niceTicks(max: number, count = 4): number[] {
  if (max <= 0) return [0, 1]
  const raw = max / count
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 2.5, 5, 10].find((factor) => factor * power >= raw) ?? 10) * power
  const ticks: number[] = []
  for (let value = 0; value < max + step * 0.999; value += step)
    ticks.push(Math.round(value * 100) / 100)
  if (ticks.length < 2) ticks.push(step)
  return ticks
}

const short = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const month = new Intl.DateTimeFormat('en-GB', { month: 'short' })
const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })

function parse(date: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y!, (m ?? 1) - 1, d ?? 1)
}

/** Axis label for a bucket start. */
export function axisLabel(date: string, bucket: 'day' | 'week' | 'month'): string {
  return bucket === 'month' ? month.format(parse(date)) : short.format(parse(date))
}

/** Full label for tooltips and the data table. */
export function bucketLabel(date: string, bucket: 'day' | 'week' | 'month'): string {
  if (bucket === 'month') return monthYear.format(parse(date))
  if (bucket === 'week') return `Week of ${short.format(parse(date))}`
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(parse(date))
}

/** Indexes of about `count` evenly spaced x labels (always the first and last). */
export function labelIndexes(length: number, count = 5): number[] {
  if (length <= count) return Array.from({ length }, (_, index) => index)
  const step = (length - 1) / (count - 1)
  return Array.from({ length: count }, (_, index) => Math.round(index * step))
}

/** Width of an element, kept up to date (charts draw at real pixels so text never scales). */
export function useElementWidth(fallback = 600): {
  el: Ref<HTMLElement | null>
  width: Ref<number>
} {
  const el = ref<HTMLElement | null>(null)
  const width = ref(fallback)
  let observer: ResizeObserver | null = null
  onMounted(() => {
    if (!el.value) return
    width.value = el.value.clientWidth || fallback
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver((entries) => {
        const next = entries[0]?.contentRect.width
        if (next) width.value = next
      })
      observer.observe(el.value)
    }
  })
  onBeforeUnmount(() => observer?.disconnect())
  return { el, width }
}
