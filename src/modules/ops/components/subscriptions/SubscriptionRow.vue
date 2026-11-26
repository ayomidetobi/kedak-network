<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import ActionButton from '../../../../components/ActionButton.vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { formatDate } from '../../../../utils/format'
import { formatMoney } from '../../format'
import { stripeSubscriptionUrl } from '../../services/subscriptions'
import type { OpsSubscription } from '../../types'
import PlanBadge from '../PlanBadge.vue'
import StatusBadge from '../StatusBadge.vue'

export type SubscriptionAction = 'cancel' | 'resume' | 'end'

/**
 * One subscription as an `li` in `ul.ops-rows.ops-sub-rows`: account, plan and status, billing,
 * renewal, provider and (admins, manual only) Cancel at period end / Resume / End now. Stripe
 * subscriptions link to the Stripe dashboard instead. `loading` renders the same row shape.
 */
const props = withDefaults(
  defineProps<{ subscription?: OpsSubscription | null; loading?: boolean }>(),
  { subscription: null, loading: false },
)
const emit = defineEmits<{ action: [action: SubscriptionAction, sub: OpsSubscription] }>()

const sub = computed(() => (props.loading ? null : props.subscription))

const price = computed(() => {
  if (!sub.value) return ''
  return `${formatMoney(sub.value.amount)} / ${sub.value.interval}`
})
const billing = computed(() => {
  const s = sub.value
  if (!s) return ''
  const interval = s.interval === 'year' ? 'Yearly' : 'Monthly'
  return s.plan === 'team' ? `${interval} · ${s.quantity} seats` : interval
})
const renewal = computed(() => {
  const s = sub.value
  if (!s) return { label: '', date: '' }
  if (!s.currentPeriodEnd)
    return { label: s.status === 'canceled' ? 'Ended' : 'No end date', date: '' }
  const date = formatDate(s.currentPeriodEnd)
  if (s.status === 'canceled') return { label: 'Ended', date }
  if (s.cancelAtPeriodEnd) return { label: 'Ends', date }
  if (s.status === 'trialing') return { label: 'Trial ends', date }
  return { label: 'Renews', date }
})
/** "in 12 days", "today", "3 days ago", "in 4 months" (period ends are often in the future). */
function fromNow(iso: string | null): string {
  if (!iso) return ''
  const days = Math.round((Date.parse(iso) - Date.now()) / 86_400_000)
  const size = Math.abs(days)
  if (size === 0) return 'today'
  const text = size === 1 ? '1 day' : size < 60 ? `${size} days` : `${Math.round(size / 30)} months`
  return days > 0 ? `in ${text}` : `${text} ago`
}
const can = computed(() => sub.value?.permissions ?? {})
const stripeUrl = computed(() =>
  sub.value?.provider === 'stripe' && sub.value.providerRef
    ? stripeSubscriptionUrl(sub.value.providerRef)
    : '',
)
</script>

<template>
  <li class="ops-sub-row">
    <div class="ops-sub-account">
      <strong>
        <SkeletonText v-if="!sub" width="9rem" />
        <RouterLink v-else :to="{ name: 'ops-account', params: { id: sub.account.id } }">{{
          sub.account.name
        }}</RouterLink>
      </strong>
      <small>
        <SkeletonText v-if="!sub" width="12rem" />
        <template v-else>{{ sub.account.email }}</template>
      </small>
    </div>

    <div class="ops-sub-badges">
      <PlanBadge :plan="sub?.plan" :loading="!sub" />
      <StatusBadge kind="subscription" :status="sub?.status" :loading="!sub" />
      <span v-if="sub?.cancelAtPeriodEnd" class="ops-badge is-warn">
        <i class="pi pi-calendar-times" aria-hidden="true"></i>Cancels at period end
      </span>
    </div>

    <div class="ops-sub-billing">
      <strong>
        <SkeletonText v-if="!sub" width="5rem" />
        <template v-else>{{ price }}</template>
      </strong>
      <small>
        <SkeletonText v-if="!sub" width="6rem" />
        <template v-else>{{ billing }}</template>
      </small>
    </div>

    <div class="ops-sub-dates">
      <strong>
        <SkeletonText v-if="!sub" width="6.5rem" />
        <template v-else>{{ renewal.label }} {{ renewal.date }}</template>
      </strong>
      <small>
        <SkeletonText v-if="!sub" width="5rem" />
        <template v-else>{{ fromNow(sub.currentPeriodEnd) }}</template>
      </small>
    </div>

    <div class="ops-sub-provider">
      <template v-if="!sub">
        <span class="ops-badge is-neutral" aria-hidden="true"><SkeletonText width="3.5rem" /></span>
        <span class="ops-external-link" aria-hidden="true"><SkeletonText width="6rem" /></span>
      </template>
      <template v-else>
        <span class="ops-badge" :class="sub.provider === 'stripe' ? 'is-info' : 'is-neutral'">
          <i
            :class="sub.provider === 'stripe' ? 'pi pi-credit-card' : 'pi pi-gift'"
            aria-hidden="true"
          ></i
          >{{ sub.provider === 'stripe' ? 'Stripe' : 'Manual' }}
        </span>
        <a
          v-if="stripeUrl"
          :href="stripeUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="ops-external-link"
        >
          View in Stripe<i class="pi pi-external-link" aria-hidden="true"></i
          ><span class="visually-hidden"> (opens Stripe in a new tab)</span>
        </a>
      </template>
    </div>

    <div v-if="sub && (can.cancel || can.resume || can.end)" class="ops-sub-actions">
      <ActionButton
        v-if="can.cancel"
        kind="cancel"
        icon="pi pi-calendar-times"
        label="Cancel at period end"
        compact
        @click="emit('action', 'cancel', sub)"
      />
      <ActionButton
        v-if="can.resume"
        kind="edit"
        icon="pi pi-replay"
        label="Resume"
        compact
        @click="emit('action', 'resume', sub)"
      />
      <ActionButton
        v-if="can.end"
        kind="delete"
        icon="pi pi-stop-circle"
        label="End now"
        class="person-danger-soft"
        compact
        @click="emit('action', 'end', sub)"
      />
    </div>
  </li>
</template>
