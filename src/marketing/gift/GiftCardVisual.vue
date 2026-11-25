<script setup lang="ts">
/**
 * A CSS-only metal gift card. `hero` adds a gift box, ribbon and glow behind it; `compact` is the
 * plain card used for the message preview.
 */
withDefaults(
  defineProps<{
    variant?: 'hero' | 'compact'
    amount?: string
    recipient?: string
  }>(),
  { variant: 'hero', amount: '', recipient: '' },
)
</script>

<template>
  <div class="gf-visual" :class="`is-${variant}`" role="img" aria-label="A Kedak metal gift card">
    <template v-if="variant === 'hero'">
      <span class="gf-glow" aria-hidden="true"></span>
      <span class="gf-box" aria-hidden="true">
        <span class="gf-box-lid"></span>
        <span class="gf-box-ribbon"></span>
      </span>
    </template>
    <span class="gf-card">
      <span class="gf-card-sheen" aria-hidden="true"></span>
      <span class="gf-card-top">
        <span class="gf-card-brand">kedak</span>
        <span class="gf-card-tag">Gift</span>
      </span>
      <span class="gf-card-chip" aria-hidden="true"></span>
      <span class="gf-card-bottom">
        <span class="gf-card-name">{{ recipient ? `For ${recipient}` : 'A card to keep' }}</span>
        <span v-if="amount" class="gf-card-amount">{{ amount }}</span>
      </span>
    </span>
  </div>
</template>
