<script setup lang="ts">
import { computed, ref } from 'vue'
import { formatNumber } from '../../../utils/format'

/**
 * Horizontal bar chart in SVG (one series, copper). Names sit in their own column, values at
 * the bar ends; hovering a bar highlights its row. Bar widths are percentages, so the chart
 * fills any width without stretching the rounded ends. The comparison table on the page
 * carries the same numbers, so the SVG is described by a summary label.
 */
const props = withDefaults(
  defineProps<{
    rows: { id: string; label: string; value: number }[]
    metricLabel: string
    loading?: boolean
  }>(),
  { loading: false },
)

const BAR = 16
const ROW = 32

const max = computed(() => Math.max(1, ...props.rows.map((row) => row.value)))
const sorted = computed(() => [...props.rows].sort((a, b) => b.value - a.value))
const height = computed(() => Math.max(1, sorted.value.length) * ROW)
const active = ref<string | null>(null)
const summary = computed(() => {
  const top = sorted.value[0]
  return top
    ? `${props.metricLabel} by member. Highest: ${top.label} with ${formatNumber(top.value)}. Full numbers are in the comparison table.`
    : `${props.metricLabel} by member: no data.`
})
function percent(value: number) {
  if (value <= 0) return '0%'
  return `${Math.max(1.5, (value / max.value) * 100)}%`
}
</script>

<template>
  <figure class="team-chart" :aria-busy="loading || undefined">
    <div v-if="loading" class="team-chart-grid" aria-hidden="true">
      <ul class="team-chart-names">
        <li v-for="index in 6" :key="index" class="team-chart-name" :style="{ height: `${ROW}px` }">
          <span class="team-chart-placeholder" :style="{ width: `${50 + index * 6}%` }"></span>
        </li>
      </ul>
      <ul class="team-chart-names">
        <li v-for="index in 6" :key="index" :style="{ height: `${ROW}px` }" class="team-chart-name">
          <span
            class="team-chart-placeholder is-bar"
            :style="{ width: `${92 - index * 12}%` }"
          ></span>
        </li>
      </ul>
      <span></span>
    </div>
    <div v-else class="team-chart-grid">
      <ul class="team-chart-names" aria-hidden="true">
        <li
          v-for="row in sorted"
          :key="row.id"
          class="team-chart-name"
          :class="{ 'is-active': active === row.id }"
          :style="{ height: `${ROW}px` }"
        >
          {{ row.label }}
        </li>
      </ul>
      <svg class="team-chart-svg" width="100%" :height="height" role="img" :aria-label="summary">
        <g
          v-for="(row, index) in sorted"
          :key="row.id"
          class="team-chart-bar"
          :class="{ 'is-active': active === row.id, 'is-dim': active && active !== row.id }"
          @mouseenter="active = row.id"
          @mouseleave="active = null"
        >
          <title>
            {{ row.label }}: {{ formatNumber(row.value) }} {{ metricLabel.toLowerCase() }}
          </title>
          <rect class="team-chart-hit" x="0" :y="index * ROW" width="100%" :height="ROW" />
          <rect
            class="team-chart-fill"
            x="0"
            :y="index * ROW + (ROW - BAR) / 2"
            :width="percent(row.value)"
            :height="BAR"
            rx="4"
          />
        </g>
      </svg>
      <ul class="team-chart-values" aria-hidden="true">
        <li
          v-for="row in sorted"
          :key="row.id"
          :class="{ 'is-active': active === row.id }"
          :style="{ height: `${ROW}px` }"
        >
          {{ formatNumber(row.value) }}
        </li>
      </ul>
    </div>
    <figcaption class="visually-hidden">{{ summary }}</figcaption>
  </figure>
</template>
