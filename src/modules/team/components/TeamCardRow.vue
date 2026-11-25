<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import Select from 'primevue/select'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { CardStatus, NfcCard } from '../../../types/network'
import { formatNumber } from '../../../utils/format'
import { CARD_STATUS_META } from '../meta'

/** One smart card: serial and label, finish, status, assigned member and taps. */
const props = withDefaults(
  defineProps<{
    card?: NfcCard
    loading?: boolean
    memberName?: string
    memberOptions?: { value: string | null; label: string; disabled?: boolean }[]
    canManage?: boolean
    busy?: boolean
    cardRoute?: RouteLocationRaw | null
  }>(),
  {
    card: undefined,
    loading: false,
    memberName: '',
    memberOptions: () => [],
    canManage: false,
    busy: false,
    cardRoute: null,
  },
)
defineEmits<{ assign: [memberId: string | null]; status: [status: CardStatus] }>()

const STATUS_OPTIONS: { value: CardStatus; label: string; disabled?: boolean }[] = [
  { value: 'active', label: 'Active' },
  { value: 'unassigned', label: 'Unassigned' },
  { value: 'lost', label: 'Lost' },
  { value: 'deactivated', label: 'Deactivated' },
]
</script>

<template>
  <div v-if="props.loading || !props.card" class="team-row team-card-row">
    <span class="team-row-main">
      <span class="icon-tile icon-tile--small" aria-hidden="true"
        ><i class="pi pi-credit-card"></i
      ></span>
      <span class="people-ident"
        ><strong><SkeletonText width="8rem" /></strong><small><SkeletonText width="6rem" /></small
      ></span>
    </span>
    <span class="team-cell"
      ><span class="team-cell-label">Finish</span><span><SkeletonText width="3.5rem" /></span
    ></span>
    <span class="team-cell"
      ><span class="team-cell-label">Status</span
      ><span class="settings-badge"><SkeletonText width="3.5rem" /></span
    ></span>
    <span class="team-cell team-cell-wide"
      ><span class="team-cell-label">Assigned to</span><span><SkeletonText width="7rem" /></span
    ></span>
    <span class="team-cell is-numeric"
      ><span class="team-cell-label">Taps</span><span><SkeletonText width="2rem" /></span
    ></span>
  </div>
  <div v-else class="team-row team-card-row" :aria-busy="props.busy || undefined">
    <span class="team-row-main">
      <span class="icon-tile icon-tile--small" aria-hidden="true"
        ><i class="pi pi-credit-card"></i
      ></span>
      <span class="people-ident">
        <strong class="team-serial">
          <RouterLink v-if="props.cardRoute" :to="props.cardRoute">{{
            props.card.serial
          }}</RouterLink>
          <template v-else>{{ props.card.serial }}</template>
        </strong>
        <small>{{ props.card.label }}</small>
      </span>
    </span>
    <span class="team-cell"
      ><span class="team-cell-label">Finish</span><span>{{ props.card.finish }}</span></span
    >
    <span class="team-cell">
      <span class="team-cell-label">Status</span>
      <Select
        v-if="props.canManage"
        :model-value="props.card.status"
        :options="STATUS_OPTIONS"
        option-disabled="disabled"
        option-label="label"
        option-value="value"
        class="kedak-select kedak-select--small team-status-select"
        :aria-label="`Status of ${props.card.serial}`"
        :disabled="props.busy"
        @update:model-value="(value: CardStatus) => $emit('status', value)"
      />
      <span
        v-else
        class="settings-badge"
        :class="{
          'is-ok': props.card.status === 'active',
          'is-warn': props.card.status === 'lost',
        }"
      >
        {{ CARD_STATUS_META[props.card.status].label }}
      </span>
    </span>
    <span class="team-cell team-cell-wide">
      <span class="team-cell-label">Assigned to</span>
      <Select
        v-if="props.canManage"
        :model-value="props.card.memberId"
        :options="
          props.memberOptions.map((option) => ({
            ...option,
            disabled: option.disabled && option.value !== props.card?.memberId,
          }))
        "
        option-label="label"
        option-value="value"
        option-disabled="disabled"
        class="kedak-select kedak-select--small team-owner-select"
        :aria-label="`Member for ${props.card.serial}`"
        placeholder="Unassigned"
        :disabled="
          props.busy || props.card.status === 'lost' || props.card.status === 'deactivated'
        "
        @update:model-value="(value: string | null) => $emit('assign', value)"
      />
      <span v-else>{{ props.memberName || 'Unassigned' }}</span>
    </span>
    <span class="team-cell is-numeric"
      ><span class="team-cell-label">Taps</span
      ><span>{{ formatNumber(props.card.taps) }}</span></span
    >
  </div>
</template>
