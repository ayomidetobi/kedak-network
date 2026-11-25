<script setup lang="ts">
/** Decorative: analytics card with three totals and a 30-day chart (illustrative numbers). */
const points = [
  12, 18, 15, 22, 20, 26, 24, 31, 28, 35, 30, 38, 42, 37, 45, 41, 48, 52, 47, 55, 58, 54, 61, 66,
  60, 68, 72, 69, 76, 82,
]
const W = 320
const H = 120
const max = Math.max(...points) * 1.1
const step = W / (points.length - 1)
const coords = points.map((value, index) => [index * step, H - (value / max) * H] as const)
const line = coords
  .map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`)
  .join(' ')
const area = `${line} L${W} ${H} L0 ${H} Z`
const last = coords.at(-1)!

const stats = [
  { label: 'Profile views', value: '1,284', change: '+18%' },
  { label: 'Exchanges', value: '96', change: '+12%' },
  { label: 'Link clicks', value: '412', change: '+9%' },
]
const sources = [
  { label: 'NFC card', share: 46 },
  { label: 'QR code', share: 31 },
  { label: 'Email signature', share: 23 },
]
</script>

<template>
  <div class="mk-mock mk-analytics" aria-hidden="true">
    <div class="mk-mock-bar">
      <span class="mk-mock-title">Analytics</span>
      <span class="mk-mock-pill">Last 30 days</span>
    </div>
    <div class="mk-analytics-stats">
      <span v-for="stat in stats" :key="stat.label">
        <small>{{ stat.label }}</small>
        <strong>{{ stat.value }}</strong>
        <em>{{ stat.change }}</em>
      </span>
    </div>
    <svg class="mk-chart" :viewBox="`0 -8 ${W} ${H + 8}`" preserveAspectRatio="none">
      <defs>
        <linearGradient id="mk-chart-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="currentColor" stop-opacity="0.22" />
          <stop offset="100%" stop-color="currentColor" stop-opacity="0" />
        </linearGradient>
      </defs>
      <line
        v-for="y in [0, 40, 80]"
        :key="y"
        class="mk-chart-grid"
        x1="0"
        :y1="y"
        :x2="W"
        :y2="y"
      />
      <path :d="area" fill="url(#mk-chart-fill)" />
      <path :d="line" class="mk-chart-line" vector-effect="non-scaling-stroke" />
      <circle :cx="last[0]" :cy="last[1]" r="4" class="mk-chart-dot" />
    </svg>
    <div class="mk-analytics-sources">
      <span class="mk-mock-label">Top sources</span>
      <span v-for="source in sources" :key="source.label" class="mk-source">
        <small>{{ source.label }}</small>
        <span class="mk-source-bar"><i :style="{ width: `${source.share}%` }"></i></span>
        <em>{{ source.share }}%</em>
      </span>
    </div>
  </div>
</template>
