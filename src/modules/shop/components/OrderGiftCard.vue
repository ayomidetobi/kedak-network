<script setup lang="ts">
import type { GiftDetails } from '../types'

/**
 * The gift block of an order (buyer and staff): who it's for, the recipient email (sent once, on
 * dispatch), the message and whether prices are hidden in the parcel.
 */
const props = withDefaults(
  defineProps<{ gift: GiftDetails; staff?: boolean; titleId?: string }>(),
  { staff: false, titleId: 'shop-gift-title' },
)
</script>

<template>
  <section class="info-card ops-panel shop-gift-card" :aria-labelledby="props.titleId">
    <div class="ops-panel-head">
      <h2 :id="props.titleId">Gift</h2>
      <span class="shop-gift-badge"
        ><i class="pi pi-gift" aria-hidden="true"></i><span>A gift</span></span
      >
    </div>
    <dl class="ops-facts shop-gift-facts">
      <div>
        <dt>For</dt>
        <dd>{{ props.gift.recipientName }}</dd>
      </div>
      <div>
        <dt>Recipient email</dt>
        <dd>
          <template v-if="props.gift.recipientEmail">
            {{ props.gift.recipientEmail }}
            <small class="shop-gift-fact-note">{{
              props.staff
                ? 'Emailed once, on dispatch (no prices, no codes).'
                : 'We email them once, when it ships, with your message and the tracking number.'
            }}</small>
          </template>
          <template v-else>None: no email to the recipient.</template>
        </dd>
      </div>
      <div>
        <dt>In the parcel</dt>
        <dd>{{ props.gift.hidePrices ? 'Prices hidden' : 'Prices shown' }}</dd>
      </div>
    </dl>
    <blockquote v-if="props.gift.message" class="shop-gift-message">
      <p>{{ props.gift.message }}</p>
    </blockquote>
    <p v-else class="settings-note">No message.</p>
  </section>
</template>
