<script setup lang="ts">
import { ref, watch } from 'vue'
import QRCode from 'qrcode'
import Dialog from 'primevue/dialog'
import ActionButton from '../../../components/ActionButton.vue'
import CopyButton from '../../../components/CopyButton.vue'
import { downloadFile } from '../../../utils/clipboard'

/** The profile's QR code (opens the profile with ?src=qr), downloadable as PNG. */
const props = defineProps<{ url: string; name: string; slug: string }>()
const visible = defineModel<boolean>('visible', { required: true })

const dataUrl = ref('')
const error = ref('')
watch(
  [visible, () => props.url],
  async ([open]) => {
    if (!open) return
    try {
      error.value = ''
      dataUrl.value = await QRCode.toDataURL(`${props.url}?src=qr`, {
        width: 560,
        margin: 1,
        errorCorrectionLevel: 'M',
      })
    } catch {
      error.value = 'The QR code couldn’t be drawn.'
    }
  },
  { immediate: true },
)
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    :header="`Scan to open ${name}’s profile`"
    class="profiles-dialog"
    :style="{ width: 'min(380px, calc(100vw - 32px))' }"
    :draggable="false"
  >
    <div class="profiles-qr">
      <img v-if="dataUrl" :src="dataUrl" :alt="`QR code for ${url}`" width="280" height="280" />
      <p v-else-if="error" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i><span>{{ error }}</span>
      </p>
      <p class="connect-profile-url">{{ url.replace(/^https?:\/\//, '') }}</p>
      <div class="connect-inline-actions">
        <ActionButton
          kind="edit"
          icon="pi pi-download"
          label="Download"
          compact
          :disabled="!dataUrl"
          @click="downloadFile(`${slug}-qr.png`, dataUrl)"
        />
        <CopyButton :text="url" label="Copy link" compact />
      </div>
    </div>
  </Dialog>
</template>
