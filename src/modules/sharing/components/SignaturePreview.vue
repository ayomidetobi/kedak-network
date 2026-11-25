<script setup lang="ts">
import { ref } from 'vue'
import Skeleton from 'primevue/skeleton'

/**
 * Live preview of the generated signature HTML in a sandboxed iframe (srcdoc), so the
 * email-safe markup renders exactly as written, isolated from the app's styles and theme.
 */
withDefaults(defineProps<{ html: string; loading?: boolean }>(), { loading: false })
const frame = ref<HTMLIFrameElement | null>(null)
const height = ref(220)

function fit() {
  const doc = frame.value?.contentDocument
  if (doc?.body) height.value = Math.max(140, Math.min(560, doc.body.scrollHeight + 4))
}
</script>

<template>
  <div class="signature-preview">
    <div class="signature-preview-chrome" aria-hidden="true">
      <span></span><span></span><span></span>
      <small>New message</small>
    </div>
    <div class="signature-preview-mail">
      <p class="signature-preview-body" aria-hidden="true">
        Hi Sam,<br />Great meeting you today. Talk soon!
      </p>
      <Skeleton v-if="loading" height="160px" border-radius="8px" />
      <iframe
        v-else
        ref="frame"
        :srcdoc="html"
        title="Email signature preview"
        sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        :style="{ height: `${height}px` }"
        @load="fit"
      ></iframe>
    </div>
  </div>
</template>
