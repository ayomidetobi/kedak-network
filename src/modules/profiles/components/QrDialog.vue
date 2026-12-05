<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import QRCode from 'qrcode'
import Dialog from 'primevue/dialog'
import ActionButton from '../../../components/ActionButton.vue'
import CopyButton from '../../../components/CopyButton.vue'
import { downloadFile } from '../../../utils/clipboard'

/**
 * The profile's QR code (opens the profile with ?src=qr), downloadable as PNG. For the signed-in
 * owner (`canScan`) there's a second view to scan someone else's card, badge or QR code.
 */
const props = defineProps<{ url: string; name: string; slug: string; canScan?: boolean }>()
const visible = defineModel<boolean>('visible', { required: true })

// Loaded only when the owner opens the scan view, so visitors never download it.
const CardScanner = defineAsyncComponent(
  () => import('../../connections/components/CardScanner.vue'),
)

type View = 'code' | 'scan'
const view = ref<View>('code')
const views: { value: View; label: string; icon: string }[] = [
  { value: 'code', label: 'My code', icon: 'pi pi-qrcode' },
  { value: 'scan', label: 'Scan someone', icon: 'pi pi-camera' },
]
const scanning = computed(() => props.canScan && view.value === 'scan')
const header = computed(() =>
  scanning.value ? 'Scan someone' : `Scan to open ${props.name}’s profile`,
)

const dataUrl = ref('')
const error = ref('')
watch(
  [visible, () => props.url],
  async ([open]) => {
    if (!open) {
      view.value = 'code'
      return
    }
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
    :header="header"
    class="profiles-dialog"
    :style="{
      width: scanning ? 'min(640px, calc(100vw - 32px))' : 'min(380px, calc(100vw - 32px))',
    }"
    :draggable="false"
  >
    <div v-if="canScan" class="ops-tabs profiles-qr-tabs" role="tablist" aria-label="QR code">
      <button
        v-for="item in views"
        :key="item.value"
        type="button"
        role="tab"
        class="ops-tab"
        :class="{ 'is-active': view === item.value }"
        :aria-selected="view === item.value"
        @click="view = item.value"
      >
        <i :class="item.icon" aria-hidden="true"></i> {{ item.label }}
      </button>
    </div>

    <CardScanner v-if="scanning" />

    <div v-else class="profiles-qr">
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
