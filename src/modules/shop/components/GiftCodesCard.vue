<script setup lang="ts">
import CopyButton from '../../../components/CopyButton.vue'
import { proMonthsLabel } from '../../../marketing/gift/gift'
import { formatDate } from '../../../utils/format'
import type { GiftCodeStatus, OrderGiftCode } from '../types'

/**
 * The Kedak Connect Pro codes of a paid order's gift bundles (one per unit), with Copy buttons.
 * Buyers pass them on; staff print them on the insert card (`staff`).
 */
const props = withDefaults(
  defineProps<{ codes: OrderGiftCode[]; staff?: boolean; titleId?: string }>(),
  { staff: false, titleId: 'shop-gift-codes-title' },
)

const STATUS: Record<GiftCodeStatus, { label: string; tone: string }> = {
  issued: { label: 'Not redeemed yet', tone: 'is-ok' },
  redeemed: { label: 'Redeemed', tone: '' },
  void: { label: 'Void', tone: 'is-warn' },
  expired: { label: 'Expired', tone: 'is-warn' },
}
const statusOf = (status: GiftCodeStatus) => STATUS[status] ?? { label: status, tone: '' }
</script>

<template>
  <section class="info-card ops-panel shop-gift-codes" :aria-labelledby="props.titleId">
    <h2 :id="props.titleId">Gift codes</h2>
    <p class="settings-note">
      <i class="pi pi-gift" aria-hidden="true"></i>
      <span v-if="props.staff"
        >Print each code on the insert card for the parcel. The buyer also sees them on their
        order.</span
      >
      <span v-else
        >Give each code to the person you’re gifting. They redeem it at
        <RouterLink :to="{ name: 'gift', hash: '#redeem' }">kedak.site/gift</RouterLink> and Pro
        starts that day.</span
      >
    </p>
    <ul class="shop-gift-code-list">
      <li v-for="item in props.codes" :key="item.code" class="shop-gift-code">
        <span class="shop-gift-code-main">
          <code class="shop-gift-code-value">{{ item.code }}</code>
          <small
            >{{ proMonthsLabel(item.proMonths, 'Kedak Connect Pro') }} · valid until
            {{ formatDate(item.expiresAt) }}</small
          >
        </span>
        <span class="settings-badge" :class="statusOf(item.status).tone">{{
          statusOf(item.status).label
        }}</span>
        <CopyButton
          v-if="item.status === 'issued'"
          :text="item.code"
          compact
          :aria-label="`Copy ${item.code}`"
        />
      </li>
    </ul>
  </section>
</template>
