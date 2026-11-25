<script setup lang="ts">
import { onMounted, ref } from 'vue'
import QRCode from 'qrcode'

/** Decorative: the ways to share one profile (QR, NFC card, wallet pass, signature, background). */
const qrSvg = ref('')

onMounted(async () => {
  try {
    qrSvg.value = await QRCode.toString('https://kedak.site/@example', {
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
  <div class="mk-share" aria-hidden="true">
    <div class="mk-mock mk-share-qr">
      <span class="mk-mock-label">QR code</span>
      <!-- eslint-disable-next-line vue/no-v-html -- SVG generated locally by the qrcode library -->
      <span class="mk-qr" v-html="qrSvg"></span>
      <small>kedak.site/@sam</small>
    </div>
    <div class="mk-share-pass">
      <span class="mk-share-pass-top">
        <span class="mk-share-pass-brand">kedak</span>
        <small>Wallet pass</small>
      </span>
      <strong>Sam Rivers</strong>
      <small>Head of Partnerships</small>
      <!-- eslint-disable-next-line vue/no-v-html -- same locally generated QR SVG -->
      <span class="mk-share-pass-code" v-html="qrSvg"></span>
    </div>
    <div class="mk-mock mk-share-signature">
      <span class="mk-mock-label">Email signature</span>
      <span class="mk-signature">
        <span class="mk-avatar is-tone-0">SR</span>
        <span>
          <strong>Sam Rivers</strong>
          <small>Head of Partnerships · Kedak Tech</small>
          <em>View my profile</em>
        </span>
      </span>
    </div>
    <div class="mk-mock mk-share-tile">
      <span class="mk-share-tile-icon"><i class="pi pi-wifi"></i></span>
      <span>
        <strong>NFC card</strong>
        <small>Tap to open</small>
      </span>
    </div>
    <div class="mk-mock mk-share-tile">
      <span class="mk-share-tile-icon"><i class="pi pi-video"></i></span>
      <span>
        <strong>Backgrounds</strong>
        <small>For video calls</small>
      </span>
    </div>
  </div>
</template>
