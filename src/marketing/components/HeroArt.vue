<script setup lang="ts">
import ProfileMock from '../../components/ProfileMock.vue'

/** Hero visual: the phone profile with the tilted metal card and two product notifications. */
</script>

<template>
  <div class="mk-hero-art" aria-hidden="true">
    <div class="mk-hero-glow"></div>
    <div class="mk-metal-card">
      <span class="mk-metal-card-brand">kedak</span>
      <i class="pi pi-wifi mk-metal-card-wave"></i>
      <span class="mk-metal-card-chip"></span>
      <span class="mk-metal-card-name">SAM RIVERS</span>
    </div>
    <ProfileMock />
    <div class="mk-float mk-float--lead">
      <span class="mk-float-icon"><i class="pi pi-user-plus"></i></span>
      <span>
        <strong>New contact</strong>
        <small>Ana Pereira shared her details</small>
      </span>
    </div>
    <div class="mk-float mk-float--tap">
      <span class="mk-float-icon is-copper"><i class="pi pi-wifi"></i></span>
      <span>
        <strong>Card tapped</strong>
        <small>Profile opened, no app</small>
      </span>
    </div>
  </div>
</template>
