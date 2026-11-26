<script setup lang="ts">
import { RouterLink } from 'vue-router'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { formatNumber, formatRelative } from '../../../../utils/format'
import StatusBadge from '../StatusBadge.vue'
import type { OpsCardRow } from '../../types'

/**
 * One NFC card as an `li` in `ul.ops-rows`: serial and who holds it, batch and finish, status,
 * taps. Links to the card page. `loading` renders the same row with placeholders.
 */
const props = withDefaults(defineProps<{ card?: OpsCardRow | null; loading?: boolean }>(), {
  card: null,
  loading: false,
})
</script>

<template>
  <li class="ops-card-row">
    <component
      :is="props.card ? RouterLink : 'div'"
      :to="props.card ? { name: 'ops-card', params: { id: props.card.id } } : undefined"
      class="ops-row"
    >
      <span class="ops-row-main">
        <strong class="ops-serial">
          <SkeletonText v-if="props.loading || !props.card" width="8.5rem" />
          <template v-else>{{ props.card.serial }}</template>
        </strong>
        <small>
          <SkeletonText v-if="props.loading || !props.card" width="11rem" />
          <template v-else-if="props.card.owner">{{ props.card.owner.email }}</template>
          <template v-else>No owner</template>
        </small>
      </span>
      <span class="ops-row-meta ops-card-batch">
        <small>
          <SkeletonText v-if="props.loading || !props.card" width="7rem" />
          <template v-else
            >{{ props.card.batch }} · {{ props.card.finish
            }}<template v-if="props.card.team"> · {{ props.card.team.name }}</template></template
          >
        </small>
      </span>
      <StatusBadge
        kind="card"
        :status="props.card?.status"
        :loading="props.loading || !props.card"
      />
      <span class="ops-row-meta ops-card-taps">
        <strong>
          <SkeletonText v-if="props.loading || !props.card" width="3ch" />
          <template v-else>{{ formatNumber(props.card.taps) }}</template>
        </strong>
        <small>
          <SkeletonText v-if="props.loading || !props.card" width="4rem" />
          <template v-else>{{
            props.card.lastTapAt ? formatRelative(props.card.lastTapAt) : 'no taps'
          }}</template>
        </small>
      </span>
      <i class="pi pi-chevron-right ops-row-chevron" aria-hidden="true"></i>
    </component>
  </li>
</template>
