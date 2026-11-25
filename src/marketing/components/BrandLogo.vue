<script setup lang="ts">
import type { MarketingLogo } from '../integrations'

/**
 * An integration's logo on a tile: the brand mark in its colour on a light tint, a lettermark
 * where simple-icons has no mark, or a PrimeIcon for generic tools. `mono` drops the tile and
 * draws the mark in the current text colour (logo strip).
 */
const props = withDefaults(defineProps<{ logo: MarketingLogo; name: string; mono?: boolean }>(), {
  mono: false,
})

function tint(color: string) {
  return { '--mk-brand': color } as Record<string, string>
}
</script>

<template>
  <span
    class="mk-logo"
    :class="[
      `is-${props.logo.kind}`,
      { 'is-mono': mono, 'is-adaptive': logo.kind === 'svg' && logo.adaptive },
    ]"
    :style="logo.kind === 'icon' ? undefined : tint(logo.color)"
    :role="mono ? undefined : 'img'"
    :aria-hidden="mono || undefined"
    :aria-label="mono ? undefined : `${name} logo`"
  >
    <svg
      v-if="logo.kind === 'svg'"
      viewBox="0 0 24 24"
      width="24"
      height="24"
      aria-hidden="true"
      focusable="false"
    >
      <path :d="logo.path" />
    </svg>
    <span v-else-if="logo.kind === 'letter'" aria-hidden="true">{{ logo.letter }}</span>
    <i v-else :class="logo.icon" aria-hidden="true"></i>
  </span>
</template>
