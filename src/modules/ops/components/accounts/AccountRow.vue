<script setup lang="ts">
import Skeleton from 'primevue/skeleton'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { formatDate, formatDateTime, formatRelative, initialsOf } from '../../../../utils/format'
import type { OpsAccountSummary } from '../../types'
import PlanBadge from '../PlanBadge.vue'
import StatusBadge from '../StatusBadge.vue'

/**
 * One account in the Accounts table (`.people-table`, cards on phones). `loading` renders the
 * same cells with placeholders sized like the real content, so the table doesn't shift.
 */
const props = withDefaults(
  defineProps<{ account?: OpsAccountSummary | null; loading?: boolean }>(),
  { account: null, loading: false },
)
</script>

<template>
  <div
    v-if="props.loading || !props.account"
    class="people-item ops-account-item is-skeleton"
    aria-hidden="true"
  >
    <span class="people-person">
      <Skeleton shape="circle" size="40px" class="people-avatar-skeleton" />
      <span class="people-ident">
        <strong><SkeletonText width="8.5rem" /></strong>
        <small><SkeletonText width="11.5rem" /></small>
      </span>
    </span>
    <span class="people-cell ops-account-badges">
      <!-- Sized like "Free" + "Active" so the cell doesn't wrap where the real one doesn't. -->
      <span class="ops-plan-badge"><SkeletonText width="1.7rem" /></span>
      <span class="ops-badge is-neutral"><SkeletonText width="3.6rem" /></span>
    </span>
    <span class="people-cell people-col-num">
      <strong><SkeletonText width="1.4ch" /></strong>
      <small class="people-mobile-label">profiles</small>
    </span>
    <span class="people-cell people-col-num">
      <strong><SkeletonText width="1.4ch" /></strong>
      <small class="people-mobile-label">cards</small>
    </span>
    <span class="people-cell people-col-joined">
      <small class="people-mobile-label">Signed up</small>
      <span><SkeletonText width="5.2rem" /></span>
    </span>
    <span class="people-cell people-col-seen">
      <small class="people-mobile-label">Last active</small>
      <span><SkeletonText width="4.5rem" /></span>
    </span>
    <i class="pi pi-chevron-right people-chevron" aria-hidden="true"></i>
  </div>

  <RouterLink
    v-else
    :to="{ name: 'ops-account', params: { id: props.account.id } }"
    class="people-item ops-account-item"
    :class="{ 'is-inactive': props.account.status === 'suspended' }"
    role="row"
    :aria-label="`Open ${props.account.name || props.account.email}`"
  >
    <span class="people-person" role="cell">
      <span class="people-avatar" aria-hidden="true">{{
        initialsOf(props.account.name || props.account.email)
      }}</span>
      <span class="people-ident">
        <strong>{{ props.account.name || '—' }}</strong>
        <small :title="props.account.email">{{ props.account.email }}</small>
      </span>
    </span>
    <span class="people-cell ops-account-badges" role="cell">
      <PlanBadge :plan="props.account.plan" />
      <StatusBadge kind="account" :status="props.account.status" />
    </span>
    <span class="people-cell people-col-num" role="cell">
      <strong>{{ props.account.profileCount }}</strong>
      <small class="people-mobile-label">{{
        props.account.profileCount === 1 ? 'profile' : 'profiles'
      }}</small>
    </span>
    <span class="people-cell people-col-num" role="cell">
      <strong>{{ props.account.cardCount }}</strong>
      <small class="people-mobile-label">{{
        props.account.cardCount === 1 ? 'card' : 'cards'
      }}</small>
    </span>
    <span class="people-cell people-col-joined" role="cell">
      <small class="people-mobile-label">Signed up</small>
      <span>{{ formatDate(props.account.createdAt) }}</span>
    </span>
    <span class="people-cell people-col-seen" role="cell">
      <small class="people-mobile-label">Last active</small>
      <span
        :title="props.account.lastActiveAt ? formatDateTime(props.account.lastActiveAt) : undefined"
        >{{
          props.account.lastActiveAt ? formatRelative(props.account.lastActiveAt) : 'Never'
        }}</span
      >
    </span>
    <i class="pi pi-chevron-right people-chevron" aria-hidden="true"></i>
  </RouterLink>
</template>
