<script setup lang="ts">
import { computed, ref } from 'vue'
import Skeleton from 'primevue/skeleton'
import type { DailyPoint } from '../../../types/network'
import { formatNumber } from '../../../utils/format'
import { axisLabel, bucketLabel, labelIndexes, niceTicks, useElementWidth } from './charts'

/**
 * Area/line chart for one series (profile views), drawn in SVG at the container's real width.
 * Hover or arrow keys show a crosshair and tooltip; "Show data table" lists every value.
 */
const props = withDefaults(
  defineProps<{
    points?: DailyPoint[]
    label: string
    unit?: string
    bucket?: 'day' | 'week' | 'month'
    loading?: boolean
    height?: number
  }>(),
  { points: () => [], unit: 'views', bucket: 'day', loading: false, height: 220 },
)

const { el, width } = useElementWidth()
const pad = { top: 12, right: 12, bottom: 28, left: 40 }
const plotW = computed(() => Math.max(10, width.value - pad.left - pad.right))
const plotH = computed(() => props.height - pad.top - pad.bottom)
const max = computed(() => Math.max(0, ...props.points.map((point) => point.value)))
const ticks = computed(() => niceTicks(max.value))
const top = computed(() => ticks.value[ticks.value.length - 1] || 1)

function x(index: number) {
  const count = props.points.length
  return pad.left + (count <= 1 ? plotW.value / 2 : (index / (count - 1)) * plotW.value)
}
function y(value: number) {
  return pad.top + plotH.value - (value / top.value) * plotH.value
}

const line = computed(() =>
  props.points
    .map(
      (point, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)},${y(point.value).toFixed(1)}`,
    )
    .join(''),
)
const area = computed(() =>
  props.points.length
    ? `${line.value}L${x(props.points.length - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z`
    : '',
)
const xLabels = computed(() =>
  labelIndexes(props.points.length, width.value < 480 ? 3 : 5).map((index) => ({
    index,
    text: axisLabel(props.points[index]!.date, props.bucket),
  })),
)
const empty = computed(() => !props.loading && max.value === 0)

const active = ref<number | null>(null)
const activePoint = computed(() =>
  active.value === null ? null : (props.points[active.value] ?? null),
)
const tooltipLeft = computed(() => {
  if (active.value === null) return 0
  return Math.min(Math.max(x(active.value), 70), width.value - 70)
})

function onMove(event: PointerEvent) {
  if (!props.points.length) return
  const rect = (event.currentTarget as SVGElement).getBoundingClientRect()
  const relative = (event.clientX - rect.left - pad.left) / plotW.value
  active.value = Math.min(
    props.points.length - 1,
    Math.max(0, Math.round(relative * (props.points.length - 1))),
  )
}
function onKey(event: KeyboardEvent) {
  if (!props.points.length) return
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault()
    const step = event.key === 'ArrowRight' ? 1 : -1
    active.value = Math.min(
      props.points.length - 1,
      Math.max(0, (active.value ?? (step > 0 ? -1 : props.points.length)) + step),
    )
  } else if (event.key === 'Escape') {
    active.value = null
  }
}

const showTable = ref(false)
const total = computed(() => props.points.reduce((sum, point) => sum + point.value, 0))
</script>

<template>
  <figure class="conn-chart">
    <div ref="el" class="conn-chart-plot" :style="{ height: `${props.height}px` }">
      <Skeleton
        v-if="props.loading"
        width="100%"
        :height="`${props.height}px`"
        class="conn-chart-skeleton"
      />
      <template v-else>
        <svg
          :width="width"
          :height="props.height"
          role="img"
          :aria-label="`${props.label}: ${formatNumber(total)} ${props.unit} in this period. Use the arrow keys to read each value.`"
          tabindex="0"
          class="conn-chart-svg"
          @pointermove="onMove"
          @pointerleave="active = null"
          @keydown="onKey"
          @blur="active = null"
        >
          <g class="conn-chart-grid">
            <g v-for="tick in ticks" :key="tick">
              <line :x1="pad.left" :x2="width - pad.right" :y1="y(tick)" :y2="y(tick)" />
              <text :x="pad.left - 8" :y="y(tick)" text-anchor="end" dominant-baseline="middle">
                {{ formatNumber(tick) }}
              </text>
            </g>
          </g>
          <g class="conn-chart-xaxis">
            <text
              v-for="xl in xLabels"
              :key="xl.index"
              :x="x(xl.index)"
              :y="props.height - 8"
              :text-anchor="
                xl.index === 0 ? 'start' : xl.index === props.points.length - 1 ? 'end' : 'middle'
              "
            >
              {{ xl.text }}
            </text>
          </g>
          <path v-if="!empty" :d="area" class="conn-chart-area" />
          <path v-if="!empty" :d="line" class="conn-chart-line" />
          <g v-if="activePoint && active !== null">
            <line
              :x1="x(active)"
              :x2="x(active)"
              :y1="pad.top"
              :y2="pad.top + plotH"
              class="conn-chart-cross"
            />
            <circle :cx="x(active)" :cy="y(activePoint.value)" r="5" class="conn-chart-dot" />
          </g>
        </svg>
        <div
          v-if="activePoint"
          class="conn-chart-tooltip"
          :style="{ left: `${tooltipLeft}px` }"
          aria-live="polite"
        >
          <small>{{ bucketLabel(activePoint.date, props.bucket) }}</small>
          <strong>{{ formatNumber(activePoint.value) }} {{ props.unit }}</strong>
        </div>
        <p v-if="empty" class="conn-chart-empty">No {{ props.unit }} in this period yet.</p>
      </template>
    </div>
    <figcaption class="conn-chart-caption">
      <button
        type="button"
        class="conn-link-button"
        :aria-expanded="showTable"
        :disabled="props.loading"
        @click="showTable = !showTable"
      >
        {{ showTable ? 'Hide data table' : 'Show data table' }}
      </button>
    </figcaption>
    <div v-if="showTable && !props.loading" class="conn-table-scroll conn-chart-table">
      <table class="conn-table">
        <caption class="visually-hidden">
          {{
            props.label
          }}
        </caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col" class="conn-num">{{ props.unit }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="point in props.points" :key="point.date">
            <td>{{ bucketLabel(point.date, props.bucket) }}</td>
            <td class="conn-num">{{ formatNumber(point.value) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </figure>
</template>
