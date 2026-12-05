<script setup lang="ts">
/** Decorative: a business card in the camera frame, and the contact details read from it. */
const fields = [
  { label: 'Name', value: 'Ngozi Bello' },
  { label: 'Company', value: 'Brightpath Solutions' },
  { label: 'Email', value: 'ngozi@brightpath.ng' },
]
</script>

<template>
  <div class="mk-mock-stack mk-scan" aria-hidden="true">
    <div class="mk-mock mk-scan-camera">
      <div class="mk-mock-bar">
        <span class="mk-mock-title">Scan a card</span>
        <span class="mk-mock-pill is-accent"><i class="pi pi-sparkles"></i> 4 AI scans left</span>
      </div>
      <div class="mk-scan-frame">
        <span class="mk-scan-corner is-tl"></span>
        <span class="mk-scan-corner is-tr"></span>
        <span class="mk-scan-corner is-bl"></span>
        <span class="mk-scan-corner is-br"></span>
        <div class="mk-scan-card">
          <span class="mk-scan-card-copy">
            <strong>Ngozi Bello</strong>
            <small>Head of Partnerships</small>
            <i class="is-long"></i>
            <i></i>
          </span>
          <span class="mk-scan-card-qr"></span>
        </div>
        <span class="mk-scan-line"></span>
      </div>
    </div>
    <div class="mk-mock mk-scan-result">
      <span class="mk-scan-result-head">
        <i class="pi pi-check-circle"></i>
        <strong>Details filled in</strong>
      </span>
      <span v-for="field in fields" :key="field.label" class="mk-field">
        <small>{{ field.label }}</small>{{ field.value }}
      </span>
      <span class="mk-exchange-button">Save contact</span>
    </div>
  </div>
</template>
