<script setup lang="ts">
import Skeleton from 'primevue/skeleton'
import BrandMark from '../../../components/BrandMark.vue'
import type { NfcCard } from '../../../types/network'

/**
 * The metal card in its finish (Black, Silver, Gold, Signature). Fixed material colours, like
 * the real card, in both themes. `loading` keeps the same card shape.
 */
withDefaults(
  defineProps<{
    finish?: NfcCard['finish']
    label?: string
    serial?: string
    size?: 'small' | 'large'
    dimmed?: boolean
    loading?: boolean
  }>(),
  { finish: 'Black', label: '', serial: '', size: 'small', dimmed: false, loading: false },
)
</script>

<template>
  <Skeleton
    v-if="loading"
    class="card-visual-skeleton"
    :class="`is-${size}`"
    border-radius="10px"
  />
  <div
    v-else
    class="card-visual"
    :class="[`is-${finish.toLowerCase()}`, `is-${size}`, { 'is-dimmed': dimmed }]"
    role="img"
    :aria-label="`${finish} Kedak card${label ? `, ${label}` : ''}`"
  >
    <span class="card-visual-brand"
      ><BrandMark :size="size === 'large' ? 26 : 12" /> <span>kedak</span></span
    >
    <i class="pi pi-wifi card-visual-wave" aria-hidden="true"></i>
    <span v-if="size === 'large'" class="card-visual-label">{{ label }}</span>
    <span v-if="size === 'large'" class="card-visual-serial">{{ serial }}</span>
  </div>
</template>
