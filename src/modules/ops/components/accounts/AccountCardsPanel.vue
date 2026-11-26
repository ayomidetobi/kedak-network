<script setup lang="ts">
import SkeletonRows from '../../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { formatNumber, formatRelative } from '../../../../utils/format'
import type { OpsAccountRecord } from '../../types'
import StatusBadge from '../StatusBadge.vue'

/** The account's NFC cards; each links to its page in the card inventory. */
const props = withDefaults(
  defineProps<{ account?: OpsAccountRecord | null; loading?: boolean }>(),
  { account: null, loading: false },
)
</script>

<template>
  <section class="info-card ops-panel" aria-labelledby="ops-account-cards">
    <div class="ops-panel-head">
      <h2 id="ops-account-cards">NFC cards</h2>
      <small class="ops-panel-meta">
        <SkeletonText v-if="props.loading" width="3rem" />
        <template v-else-if="props.account">{{ props.account.cards.length }} in total</template>
      </small>
    </div>
    <ul class="ops-acct-list">
      <SkeletonRows v-if="props.loading" :rows="1" label="Loading cards">
        <li class="ops-acct-item" aria-hidden="true">
          <span class="ops-acct-link">
            <span class="ops-acct-main">
              <strong><SkeletonText width="8rem" /></strong>
              <small><SkeletonText width="10rem" /></small>
            </span>
            <StatusBadge kind="card" loading />
          </span>
        </li>
      </SkeletonRows>
      <template v-else-if="props.account">
        <li v-for="card in props.account.cards" :key="card.id" class="ops-acct-item">
          <RouterLink :to="{ name: 'ops-card', params: { id: card.id } }" class="ops-acct-link">
            <span class="ops-acct-main">
              <strong class="ops-acct-serial">{{ card.serial }}</strong>
              <small>
                {{ card.profile ? `/@${card.profile.slug}` : 'No profile' }} ·
                {{ formatNumber(card.taps) }} {{ card.taps === 1 ? 'tap' : 'taps'
                }}<template v-if="card.lastTapAt">
                  · last {{ formatRelative(card.lastTapAt) }}</template
                >
              </small>
            </span>
            <StatusBadge kind="card" :status="card.status" />
            <i class="pi pi-chevron-right ops-row-chevron" aria-hidden="true"></i>
          </RouterLink>
        </li>
      </template>
    </ul>
    <p v-if="!props.loading && props.account && !props.account.cards.length" class="settings-note">
      No NFC cards claimed by this account.
    </p>
  </section>
</template>
