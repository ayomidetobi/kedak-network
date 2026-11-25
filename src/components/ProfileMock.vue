<script setup lang="ts">
/**
 * Decorative phone-sized profile (landing hero, auth side panel). Static and aria-hidden: the
 * real profile page is modules/profiles/views/PublicProfileView.vue. Styles: marketing.css.
 */
withDefaults(defineProps<{ compact?: boolean }>(), { compact: false })
</script>

<template>
  <div class="profile-mock" :class="{ 'is-compact': compact }" aria-hidden="true">
    <div class="profile-mock-header">
      <span v-if="!compact" class="profile-mock-status">
        <span>9:41</span>
        <span class="profile-mock-url">kedak.site/@sam</span>
      </span>
      <span class="profile-mock-avatar">SR</span>
      <span class="profile-mock-qr"><i class="pi pi-qrcode"></i></span>
    </div>
    <div class="profile-mock-body">
      <strong>Sam Rivers</strong>
      <small>Head of Partnerships · Kedak Tech</small>
      <p v-if="!compact">I help teams turn every handshake into a relationship.</p>
      <span class="profile-mock-save"><i class="pi pi-user-plus"></i> Save contact</span>
      <span v-if="!compact" class="profile-mock-exchange">
        <i class="pi pi-arrow-right-arrow-left"></i> Exchange contact
      </span>
      <div class="profile-mock-icons">
        <span><i class="pi pi-phone"></i></span>
        <span><i class="pi pi-envelope"></i></span>
        <span><i class="pi pi-linkedin"></i></span>
        <span><i class="pi pi-globe"></i></span>
      </div>
      <span v-if="!compact" class="profile-mock-link">
        <i class="pi pi-calendar"></i> Book a call <i class="pi pi-angle-right"></i>
      </span>
    </div>
  </div>
</template>
