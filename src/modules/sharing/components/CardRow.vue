<script setup lang="ts">
import { RouterLink } from 'vue-router'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { NfcCard } from '../../../types/network'
import { formatNumber, formatRelative } from '../../../utils/format'
import { CARD_STATUS } from '../utils/cards'
import CardVisual from './CardVisual.vue'

/** One card in the list: visual, name, serial, status, who it opens, taps and last tap. */
withDefaults(
  defineProps<{
    card?: NfcCard | null
    /** "Main · /@ayo" or "Marta Silva (team)". */
    assignedTo?: string
    loading?: boolean
  }>(),
  { card: null, assignedTo: '', loading: false },
)
</script>

<template>
  <li class="nfc-row" :class="{ 'is-loading-row': loading }">
    <component
      :is="loading || !card ? 'div' : RouterLink"
      :to="card ? { name: 'nfc-card', params: { id: card.id } } : undefined"
      class="nfc-row-link"
    >
      <CardVisual
        :finish="card?.finish"
        :loading="loading || !card"
        :dimmed="card?.status === 'lost' || card?.status === 'deactivated'"
      />
      <span class="nfc-row-main">
        <strong>
          <SkeletonText v-if="loading || !card" width="9rem" />
          <template v-else>{{ card.label }}</template>
        </strong>
        <small class="nfc-row-serial">
          <SkeletonText v-if="loading || !card" width="7rem" />
          <template v-else>{{ card.serial }} · {{ card.finish }}</template>
        </small>
      </span>
      <span class="nfc-row-status">
        <span v-if="loading || !card" class="settings-badge sharing-status is-skeleton"
          ><SkeletonText width="3.5rem"
        /></span>
        <span v-else class="settings-badge sharing-status" :class="CARD_STATUS[card.status].tone">
          {{ CARD_STATUS[card.status].label }}
        </span>
      </span>
      <span class="nfc-row-facts">
        <span class="nfc-row-meta">
          <small>Opens</small>
          <span
            ><SkeletonText v-if="loading || !card" width="7rem" /><template v-else>{{
              assignedTo || 'Nothing yet'
            }}</template></span
          >
        </span>
        <span class="nfc-row-meta is-number">
          <small>Taps</small>
          <span
            ><SkeletonText v-if="loading || !card" width="2rem" /><template v-else>{{
              formatNumber(card.taps)
            }}</template></span
          >
        </span>
        <span class="nfc-row-meta">
          <small>Last tap</small>
          <span
            ><SkeletonText v-if="loading || !card" width="5rem" /><template v-else>{{
              card.lastTapAt ? formatRelative(card.lastTapAt) : 'Never'
            }}</template></span
          >
        </span>
      </span>
    </component>
  </li>
</template>
