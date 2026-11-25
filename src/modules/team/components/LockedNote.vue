<script setup lang="ts">
/** Explains why an admin-only action is hidden or disabled for the user's role. */
</script>

<template>
  <p class="settings-note team-locked-note">
    <i class="pi pi-lock" aria-hidden="true"></i>
    <span><slot /></span>
  </p>
</template>
