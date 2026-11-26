<script setup lang="ts">
import { computed } from 'vue'
import Button from 'primevue/button'
import type { RouteLocationRaw } from 'vue-router'
import { FEATURES, type PlanKey } from '../../features/catalog'
import { planPrice, visiblePlans, type BillingInterval } from '../../features/plans'
import { usePublicPlans } from '../../queries/plans'
import { useAuthStore } from '../../stores/auth'
import { limitLines, planAdds, previousPlan } from '../pricing'

/**
 * The plan cards (the plans offered now, with current prices from GET /connect/plans), built
 * with features/plans.ts and catalog.ts. `compact` (landing teaser)
 * shows a few highlights; the full version (pricing page) lists everything each plan adds.
 */
const props = withDefaults(defineProps<{ compact?: boolean; interval?: BillingInterval }>(), {
  compact: false,
  interval: 'year',
})

const auth = useAuthStore()
usePublicPlans()
const COMPACT_FEATURES = 3

const cards = computed(() =>
  visiblePlans().map((plan) => {
    const adds = planAdds(plan.key).map((key) => FEATURES[key].label)
    const previous = previousPlan(plan.key)
    return {
      plan,
      price: planPrice(plan.key, props.interval),
      list: planPrice(plan.key, 'month'),
      limits: limitLines(plan.key),
      lead: previous ? `Everything in ${previous.name}, plus` : 'Included',
      features: props.compact ? adds.slice(0, COMPACT_FEATURES) : adds,
      more: props.compact ? Math.max(0, adds.length - COMPACT_FEATURES) : 0,
    }
  }),
)

function target(key: PlanKey): RouteLocationRaw {
  const billing = props.interval
  return auth.isSignedIn
    ? { name: 'plans', query: { billing } }
    : { name: 'signup', query: { plan: key, billing } }
}

function label(key: PlanKey): string {
  if (auth.isSignedIn) return key === 'free' ? 'Open your plans' : 'Compare in your workspace'
  if (key === 'team') return 'Start a team'
  if (key === 'pro') return 'Get started with Pro'
  return 'Create your free profile'
}
</script>

<template>
  <div class="mk-plans" :class="{ 'is-compact': compact }">
    <article
      v-for="card in cards"
      :key="card.plan.key"
      class="mk-plan"
      :class="{ 'is-highlight': card.plan.highlight }"
      :aria-labelledby="`plan-${card.plan.key}-${compact ? 'c' : 'f'}`"
    >
      <div class="mk-plan-top">
        <p class="mk-plan-audience">
          {{ card.plan.audience === 'team' ? 'For teams' : 'For individuals' }}
        </p>
        <span v-if="card.plan.highlight" class="mk-plan-badge">{{ card.plan.highlight }}</span>
      </div>
      <h3 :id="`plan-${card.plan.key}-${compact ? 'c' : 'f'}`" class="mk-plan-name">
        {{ card.plan.name }}
      </h3>
      <p class="mk-plan-price">
        <s v-if="card.price.savingPercent" class="mk-plan-list">
          <span class="sr-only">Usually</span> {{ card.list.amount }}
        </s>
        <strong>{{ card.price.amount }}</strong>
        <span v-if="card.price.period">{{ card.price.period }}</span>
      </p>
      <p class="mk-plan-note">
        <span>{{ card.price.perMonth === 0 ? 'Free forever' : card.price.note }}</span>
        <span v-if="card.price.savingPercent" class="mk-plan-save">
          Save {{ card.price.savingPercent }}%
        </span>
      </p>
      <p class="mk-plan-tagline">{{ card.plan.tagline }}</p>
      <Button
        as="router-link"
        :to="target(card.plan.key)"
        :label="label(card.plan.key)"
        :class="
          card.plan.highlight ? 'kedak-action mk-plan-cta' : 'kedak-outline-action mk-plan-cta'
        "
        :severity="card.plan.highlight ? undefined : 'secondary'"
        :outlined="!card.plan.highlight"
      />
      <ul class="mk-plan-limits" aria-label="Limits">
        <li v-for="line in card.limits" :key="line">{{ line }}</li>
      </ul>
      <p class="mk-plan-lead">{{ card.lead }}</p>
      <ul class="mk-plan-features">
        <li v-for="feature in card.features" :key="feature">
          <i class="pi pi-check" aria-hidden="true"></i>
          <span>{{ feature }}</span>
        </li>
        <li v-if="card.more" class="is-more">+ {{ card.more }} more</li>
      </ul>
    </article>
  </div>
</template>
