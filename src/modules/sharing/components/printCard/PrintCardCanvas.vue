<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import type { CardProfileData, PrintCardDesign, SideKey } from '../../utils/printCard/design'
import { trimSize } from '../../utils/printCard/geometry'
import { drawCardSide, type CardAssets } from '../../utils/printCard/render'

/**
 * One card side on screen, drawn with the same code as the print export. The canvas holds
 * `width` CSS pixels × devicePixelRatio, so text stays sharp at any zoom.
 */
const props = defineProps<{
  design: PrintCardDesign
  data: CardProfileData
  side: SideKey
  assets: CardAssets
  /** Display width in CSS pixels. */
  width: number
  label: string
}>()

const canvas = ref<HTMLCanvasElement | null>(null)

function render() {
  const element = canvas.value
  const ctx = element?.getContext('2d')
  if (!element || !ctx) return
  const trim = trimSize(props.design.size)
  const ratio = Math.min(window.devicePixelRatio || 1, 3)
  const pixelWidth = Math.max(1, Math.round(props.width * ratio))
  const pixelHeight = Math.max(1, Math.round((props.width * trim.height * ratio) / trim.width))
  if (element.width !== pixelWidth) element.width = pixelWidth
  if (element.height !== pixelHeight) element.height = pixelHeight
  drawCardSide(ctx, {
    design: props.design,
    data: props.data,
    side: props.side,
    assets: props.assets,
    pxPerMm: pixelWidth / trim.width,
  })
}

let frame = 0
function schedule() {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(render)
}

onMounted(render)
watch(() => [props.design, props.data, props.assets, props.width, props.side], schedule, {
  deep: true,
  flush: 'post',
})
</script>

<template>
  <canvas
    ref="canvas"
    class="print-card-canvas"
    role="img"
    :aria-label="label"
    :style="{ width: `${width}px` }"
  ></canvas>
</template>
