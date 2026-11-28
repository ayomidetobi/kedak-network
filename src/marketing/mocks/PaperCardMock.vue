<script setup lang="ts">
import { onMounted, ref } from 'vue'
import QRCode from 'qrcode'
import BrandMark from '../../components/BrandMark.vue'

/**
 * Decorative: a printed business card (front in the designer's "Paper" template, back in "Ink"
 * with the profile QR code) and the lead that a scan brings in. Colours copy the real templates
 * in modules/sharing/utils/printCard/templates.ts.
 */
const qrSvg = ref('')

onMounted(async () => {
  try {
    qrSvg.value = await QRCode.toString('https://kedak.site/@example?src=qr', {
      type: 'svg',
      margin: 0,
      errorCorrectionLevel: 'M',
      color: { dark: '#171719', light: '#ffffff' },
    })
  } catch {
    qrSvg.value = ''
  }
})
</script>

<template>
  <div class="mk-paper" aria-hidden="true">
    <div class="mk-paper-card is-back">
      <span class="mk-paper-back-copy">
        <span class="mk-paper-brand"><BrandMark :size="16" /> Kedak Tech</span>
        <small>Scan to save my contact</small>
        <small>kedak.site/@sam</small>
      </span>
      <!-- eslint-disable-next-line vue/no-v-html -- SVG generated locally by the qrcode library -->
      <span class="mk-paper-qr" v-html="qrSvg"></span>
    </div>
    <div class="mk-paper-card is-front">
      <span class="mk-paper-rule"></span>
      <span class="mk-paper-name">
        <strong>Sam Rivers</strong>
        <small>Head of Partnerships</small>
      </span>
      <span class="mk-paper-lines">
        <small>sam@kedaktech.com</small>
        <small>+44 20 7946 0321</small>
      </span>
    </div>
    <div class="mk-mock mk-paper-lead">
      <span class="mk-avatar is-tone-1">AP</span>
      <span>
        <strong>Ana Pereira left her details</strong>
        <small>Scanned your paper card · just now</small>
      </span>
    </div>
    <span class="mk-paper-badge"><i class="pi pi-print"></i> Print-ready PDF</span>
  </div>
</template>
