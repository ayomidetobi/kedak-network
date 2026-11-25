<script setup lang="ts">
import { computed, ref } from 'vue'
import Skeleton from 'primevue/skeleton'
import type { DailyPoint } from '../../../types/network'
import { formatNumber } from '../../../utils/format'
import { axisLabel, bucketLabel, labelIndexes, niceTicks, useElementWidth } from './charts'

export interface BarSeries {
  key: string
  label: string
  points: DailyPoint[]
  /** accent = copper, ink = neutral text colour. */
  tone: 'accent' | 'ink'
}

/**
 * Grouped bar chart (exchanges + leads per bucket) in SVG at real width. Legend always shown;
 * hover or arrow keys show the bucket's values; "Show data table" lists them all.
 */
const props = withDefaults(
  defineProps<{
    series?: BarSeries[]
    label: string
    bucket?: 'day' | 'week' | 'month'
    loading?: boolean
    height?: number
  }>(),
  { series: () => [], bucket: 'day', loading: false, height: 220 },
)

const { el, width } = useElementWidth()
const pad = { top: 12, right: 8, bottom: 28, left: 36 }
const plotW = computed(() => Math.max(10, width.value - pad.left - pad.right))
const plotH = computed(() => props.height - pad.top - pad.bottom)
const dates = computed(() => props.series[0]?.points.map((point) => point.date) ?? [])
const max = computed(() =>
  Math.max(0, ...props.series.flatMap((s) => s.points.map((p) => p.value))),
)
const ticks = computed(() => niceTicks(max.value))
const top = computed(() => ticks.value[ticks.value.length - 1] || 1)
const slot = computed(() => plotW.value / Math.max(1, dates.value.length))
const barW = computed(() => {
  const inner = slot.value * 0.72
  return Math.max(
    1,
    Math.min(18, (inner - (props.series.length - 1) * 2) / Math.max(1, props.series.length)),
  )
})

function y(value: number) {
  return pad.top + plotH.value - (value / top.value) * plotH.value
}
function barX(index: number, seriesIndex: number) {
  const group = props.series.length * barW.value + (props.series.length - 1) * 2
  return pad.left + index * slot.value + (slot.value - group) / 2 + seriesIndex * (barW.value + 2)
}
/** A bar with a rounded top (4px or less), anchored to the baseline. */
function barPath(index: number, seriesIndex: number, value: number) {
  const x0 = barX(index, seriesIndex)
  const y0 = y(value)
  const h = y(0) - y0
  if (h <= 0) return ''
  const r = Math.min(4, barW.value / 2, h)
  return `M${x0},${y(0)}V${y0 + r}Q${x0},${y0} ${x0 + r},${y0}H${x0 + barW.value - r}Q${x0 + barW.value},${y0} ${x0 + barW.value},${y0 + r}V${y(0)}Z`
}

const xLabels = computed(() =>
  labelIndexes(dates.value.length, width.value < 480 ? 3 : 5).map((index) => ({
    index,
    text: axisLabel(dates.value[index]!, props.bucket),
  })),
)
const empty = computed(() => !props.loading && max.value === 0)

const active = ref<number | null>(null)
function onMove(event: PointerEvent) {
  if (!dates.value.length) return
  const rect = (event.currentTarget as SVGElement).getBoundingClientRect()
  const index = Math.floor((event.clientX - rect.left - pad.left) / slot.value)
  active.value = index >= 0 && index < dates.value.length ? index : null
}
function onKey(event: KeyboardEvent) {
  if (!dates.value.length) return
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault()
    const step = event.key === 'ArrowRight' ? 1 : -1
    active.value = Math.min(
      dates.value.length - 1,
      Math.max(0, (active.value ?? (step > 0 ? -1 : dates.value.length)) + step),
    )
  } else if (event.key === 'Escape') {
    active.value = null
  }
}
const tooltipLeft = computed(() =>
  active.value === null
    ? 0
    : Math.min(Math.max(pad.left + (active.value + 0.5) * slot.value, 80), width.value - 80),
)
const showTable = ref(false)
const totals = computed(() =>
  props.series
    .map(
      (s) =>
        `${formatNumber(s.points.reduce((sum, p) => sum + p.value, 0))} ${s.label.toLowerCase()}`,
    )
    .join(', '),
)
</script>

<template>
  <figure class="conn-chart">
    <ul class="conn-chart-legend" aria-label="Legend">
      <li v-for="item in props.series" :key="item.key">
        <span class="conn-legend-swatch" :class="`is-${item.tone}`" aria-hidden="true"></span
        >{{ item.label }}
      </li>
    </ul>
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
          :aria-label="`${props.label}: ${totals} in this period. Use the arrow keys to read each value.`"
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
          <rect
            v-if="active !== null"
            :x="pad.left + active * slot"
            :y="pad.top"
            :width="slot"
            :height="plotH"
            class="conn-chart-hover"
          />
          <g
            v-for="(item, seriesIndex) in props.series"
            :key="item.key"
            :class="`conn-chart-bars is-${item.tone}`"
          >
            <path
              v-for="(point, index) in item.points"
              :key="point.date"
              :d="barPath(index, seriesIndex, point.value)"
            />
          </g>
          <g class="conn-chart-xaxis">
            <text
              v-for="xl in xLabels"
              :key="xl.index"
              :x="pad.left + (xl.index + 0.5) * slot"
              :y="props.height - 8"
              :text-anchor="
                xl.index === 0 && dates.length > 5
                  ? 'start'
                  : xl.index === dates.length - 1 && dates.length > 5
                    ? 'end'
                    : 'middle'
              "
            >
              {{ xl.text }}
            </text>
          </g>
        </svg>
        <div
          v-if="active !== null"
          class="conn-chart-tooltip"
          :style="{ left: `${tooltipLeft}px` }"
          aria-live="polite"
        >
          <small>{{ bucketLabel(dates[active]!, props.bucket) }}</small>
          <span v-for="item in props.series" :key="item.key" class="conn-tooltip-row">
            <span class="conn-legend-swatch" :class="`is-${item.tone}`" aria-hidden="true"></span>
            {{ item.label }} <strong>{{ formatNumber(item.points[active]?.value ?? 0) }}</strong>
          </span>
        </div>
        <p v-if="empty" class="conn-chart-empty">Nothing in this period yet.</p>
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
            <th v-for="item in props.series" :key="item.key" scope="col" class="conn-num">
              {{ item.label }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(date, index) in dates" :key="date">
            <td>{{ bucketLabel(date, props.bucket) }}</td>
            <td v-for="item in props.series" :key="item.key" class="conn-num">
              {{ formatNumber(item.points[index]?.value ?? 0) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </figure>
</template>
