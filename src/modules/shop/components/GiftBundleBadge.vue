<script setup lang="ts">
import { proMonthsLabel } from '../../../marketing/gift/gift'

/** "Gift bundle · 12 months of Pro" on products that include Kedak Connect Pro (proMonths > 0). */
defineProps<{ months: number }>()
</script>

<template>
  <span class="shop-gift-badge">
    <i class="pi pi-gift" aria-hidden="true"></i>
    <span>Gift bundle · {{ proMonthsLabel(months) }}</span>
  </span>
</template>
