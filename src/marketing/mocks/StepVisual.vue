<script setup lang="ts">
/** Decorative illustrations for the three "How it works" steps. */
defineProps<{ kind: 'tap' | 'exchange' | 'follow' }>()
</script>

<template>
  <div class="mk-step-visual" :class="`is-${kind}`" aria-hidden="true">
    <template v-if="kind === 'tap'">
      <span class="mk-step-phone">
        <span class="mk-step-phone-bar"></span>
        <span class="mk-step-phone-avatar">SR</span>
        <span class="mk-step-phone-line"></span>
        <span class="mk-step-phone-line is-short"></span>
        <span class="mk-step-phone-button"></span>
      </span>
      <span class="mk-step-card">
        <i class="pi pi-wifi"></i>
      </span>
      <span class="mk-step-waves"><i></i><i></i></span>
    </template>
    <template v-else-if="kind === 'exchange'">
      <span class="mk-step-chip">
        <span class="mk-avatar is-tone-0">SR</span>
        <small>Saved Sam</small>
      </span>
      <span class="mk-step-swap"><i class="pi pi-arrow-right-arrow-left"></i></span>
      <span class="mk-step-chip">
        <span class="mk-avatar is-tone-1">AP</span>
        <small>Got Ana</small>
      </span>
    </template>
    <template v-else>
      <span class="mk-step-list">
        <span class="mk-step-row">
          <span class="mk-avatar is-tone-1">AP</span>
          <span class="mk-step-row-lines"><i></i><i class="is-short"></i></span>
          <span class="mk-tag">Follow up</span>
        </span>
        <span class="mk-step-row is-dim">
          <span class="mk-avatar is-tone-2">JM</span>
          <span class="mk-step-row-lines"><i></i><i class="is-short"></i></span>
          <span class="mk-tag">Partner</span>
        </span>
      </span>
    </template>
  </div>
</template>
