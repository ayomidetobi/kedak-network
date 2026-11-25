<script setup lang="ts">
import { computed } from 'vue'
import Skeleton from 'primevue/skeleton'
import { qrSvg, svgDataUrl, type QrRenderStyle } from '../utils/qr'

/**
 * A QR code image for `value`. Rendered as SVG, so it is sharp at any size; its colours are
 * the QR's own (not theme tokens), with a checkerboard behind transparent codes.
 */
const props = withDefaults(
  defineProps<{
    value: string
    qrStyle?: QrRenderStyle
    loading?: boolean
    alt?: string
  }>(),
  {
    qrStyle: () => ({
      foreground: '#171719',
      background: '#ffffff',
      errorCorrection: 'M',
      mark: false,
    }),
    loading: false,
    alt: 'QR code',
  },
)

const src = computed(() => {
  if (props.loading || !props.value) return ''
  try {
    return svgDataUrl(qrSvg(props.value, props.qrStyle, 512))
  } catch {
    return ''
  }
})
</script>

<template>
  <div class="sharing-qr" :class="{ 'is-transparent': !props.qrStyle.background }">
    <Skeleton v-if="!src" width="100%" height="100%" border-radius="8px" />
    <img v-else :src="src" :alt="alt" />
  </div>
</template>
