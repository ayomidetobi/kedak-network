<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import Skeleton from 'primevue/skeleton'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import { downloadFile } from '../../../utils/clipboard'
import { drawTent, TENT_HEIGHT, TENT_WIDTH, type TentData } from '../utils/tent'

/** Print-ready counter card with the QR code; preview and PNG download. */
const props = withDefaults(
  defineProps<{ data: TentData | null; filename: string; loading?: boolean }>(),
  {
    loading: false,
  },
)
const toast = useToast()
const canvas = ref<HTMLCanvasElement | null>(null)
const failed = ref(false)

function render() {
  const element = canvas.value
  if (!element || !props.data) return
  const ctx = element.getContext('2d')
  if (!ctx) {
    failed.value = true
    return
  }
  try {
    drawTent(ctx, props.data)
    failed.value = false
  } catch {
    failed.value = true
  }
}

onMounted(render)
watch(() => props.data, render, { deep: true, flush: 'post' })

function download() {
  if (!canvas.value) return
  downloadFile(props.filename, canvas.value.toDataURL('image/png'))
  toast.add({ severity: 'success', summary: 'Table card downloaded', life: 2400 })
}
</script>

<template>
  <div class="sharing-tent">
    <div class="sharing-tent-frame">
      <Skeleton v-if="loading || !data" width="100%" height="100%" border-radius="6px" />
      <canvas
        v-show="!loading && data"
        ref="canvas"
        :width="TENT_WIDTH"
        :height="TENT_HEIGHT"
        role="img"
        :aria-label="`Printable card with QR code for ${data?.fullName ?? 'your profile'}`"
      ></canvas>
    </div>
    <div class="sharing-tent-copy">
      <p class="settings-note sharing-note-tight">
        <i class="pi pi-print" aria-hidden="true"></i>
        <span
          >A6 portrait (105 × 148 mm). Print at 100% on card stock for desks, counters and
          stands.</span
        >
      </p>
      <p v-if="failed" class="upload-error">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
        This browser couldn’t draw the card.
      </p>
      <ActionButton
        kind="edit"
        icon="pi pi-download"
        label="Download card PNG"
        compact
        :disabled="loading || !data || failed"
        @click="download"
      />
    </div>
  </div>
</template>
