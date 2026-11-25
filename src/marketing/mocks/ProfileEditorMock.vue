<script setup lang="ts">
/** Decorative: the profile editor (branding, links, media). */
const swatches = ['#c4622d', '#171719', '#2f5d50', '#3a4f8a', '#8a3a5c']
const links = [
  { icon: 'pi pi-linkedin', label: 'LinkedIn', meta: 'linkedin.com/in/samrivers' },
  { icon: 'pi pi-calendar', label: 'Book a call', meta: 'cal.com/sam' },
  { icon: 'pi pi-file-pdf', label: 'Company brochure', meta: 'PDF · 2.1 MB' },
]
</script>

<template>
  <div class="mk-mock mk-editor" aria-hidden="true">
    <div class="mk-mock-bar">
      <span class="mk-mock-dots"><i></i><i></i><i></i></span>
      <span class="mk-mock-title">Edit profile</span>
    </div>
    <div class="mk-editor-tabs">
      <span>Details</span>
      <span>Links</span>
      <span class="is-active">Branding</span>
      <span>Media</span>
    </div>
    <div class="mk-editor-section">
      <span class="mk-mock-label">Accent colour</span>
      <div class="mk-editor-swatches">
        <span
          v-for="(color, index) in swatches"
          :key="color"
          :class="{ 'is-active': index === 0 }"
          :style="{ background: color }"
        ></span>
      </div>
    </div>
    <div class="mk-editor-section">
      <span class="mk-mock-label">Links</span>
      <div v-for="link in links" :key="link.label" class="mk-editor-link">
        <i class="pi pi-bars mk-editor-grip"></i>
        <span class="mk-editor-link-icon"><i :class="link.icon"></i></span>
        <span class="mk-editor-link-copy">
          <strong>{{ link.label }}</strong>
          <small>{{ link.meta }}</small>
        </span>
        <span class="mk-toggle is-on"></span>
      </div>
    </div>
    <div class="mk-editor-section">
      <span class="mk-mock-label">Gallery</span>
      <div class="mk-editor-gallery">
        <span></span>
        <span></span>
        <span><i class="pi pi-play"></i></span>
        <span class="is-add"><i class="pi pi-plus"></i></span>
      </div>
    </div>
  </div>
</template>
