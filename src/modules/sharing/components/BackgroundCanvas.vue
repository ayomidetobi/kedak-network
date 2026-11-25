<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import type { BackgroundSettings } from '../../../services/sharing'
import {
  BACKGROUND_HEIGHT,
  BACKGROUND_WIDTH,
  drawBackground,
  type BackgroundData,
} from '../utils/backgrounds'

/**
 * One virtual background drawn on a canvas. `scale` sets the canvas resolution (1 = full
 * 1920×1080 for download; thumbnails use a fraction). CSS stretches it to the container.
 */
const props = withDefaults(
  defineProps<{
    settings: BackgroundSettings
    data: BackgroundData
    scale?: number
    label?: string
  }>(),
  { scale: 1, label: 'Virtual background' },
)
const canvas = ref<HTMLCanvasElement | null>(null)

function render() {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx) return
  ctx.setTransform(props.scale, 0, 0, props.scale, 0, 0)
  drawBackground(ctx, props.settings, props.data)
}

onMounted(render)
watch(() => [props.settings, props.data, props.scale], render, { deep: true, flush: 'post' })

defineExpose({
  /** Full-resolution PNG, whatever the preview scale. */
  toPng(): string {
    const full = document.createElement('canvas')
    full.width = BACKGROUND_WIDTH
    full.height = BACKGROUND_HEIGHT
    const ctx = full.getContext('2d')
    if (!ctx) throw new Error('Your browser can’t draw images here.')
    drawBackground(ctx, props.settings, props.data)
    return full.toDataURL('image/png')
  },
})
</script>

<template>
  <canvas
    ref="canvas"
    class="background-canvas"
    :width="Math.round(BACKGROUND_WIDTH * scale)"
    :height="Math.round(BACKGROUND_HEIGHT * scale)"
    role="img"
    :aria-label="label"
  ></canvas>
</template>
