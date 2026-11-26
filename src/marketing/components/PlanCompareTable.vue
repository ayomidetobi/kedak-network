<script setup lang="ts">
import { FEATURES } from '../../features/catalog'
import { computed } from 'vue'
import { LIMIT_LABELS, planPrice, visiblePlans, type BillingInterval } from '../../features/plans'
import { usePublicPlans } from '../../queries/plans'
import { COMPARISON_GROUPS, includes, LIMIT_ORDER, limitValue } from '../pricing'

/** Full plan comparison, generated from the catalog (one row per released feature). */
const props = withDefaults(defineProps<{ interval?: BillingInterval }>(), { interval: 'year' })
usePublicPlans()
const plans = computed(() =>
  visiblePlans().map((plan) => ({ ...plan, priceParts: planPrice(plan.key, props.interval) })),
)
</script>

<template>
  <div class="mk-compare">
    <table>
      <caption class="sr-only">
        Features included in each plan
      </caption>
      <thead>
        <tr>
          <th scope="col" class="mk-compare-feature-head">
            <span class="sr-only">Feature</span>
          </th>
          <th
            v-for="plan in plans"
            :key="plan.key"
            scope="col"
            :class="{ 'is-highlight': plan.highlight }"
          >
            <span class="mk-compare-plan">{{ plan.name }}</span>
            <small>
              {{ plan.priceParts.amount }}
              <span class="mk-compare-period">{{ plan.priceParts.period }}</span>
            </small>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr class="mk-compare-group">
          <th scope="colgroup" colspan="4">Limits</th>
        </tr>
        <tr v-for="key in LIMIT_ORDER" :key="key">
          <th scope="row">
            <span class="mk-compare-label">{{ LIMIT_LABELS[key] }}</span>
          </th>
          <td v-for="plan in plans" :key="plan.key" :class="{ 'is-highlight': plan.highlight }">
            <span v-if="limitValue(plan.key, key) === '—'" class="mk-compare-dash">
              <span aria-hidden="true">—</span><span class="sr-only">None</span>
            </span>
            <span v-else class="mk-compare-value">{{ limitValue(plan.key, key) }}</span>
          </td>
        </tr>
      </tbody>
      <tbody v-for="group in COMPARISON_GROUPS" :key="group.category">
        <tr class="mk-compare-group">
          <th scope="colgroup" colspan="4">{{ group.category }}</th>
        </tr>
        <tr v-for="key in group.features" :key="key">
          <th scope="row">
            <span class="mk-compare-label">{{ FEATURES[key].label }}</span>
            <small>{{ FEATURES[key].description }}</small>
          </th>
          <td v-for="plan in plans" :key="plan.key" :class="{ 'is-highlight': plan.highlight }">
            <span v-if="includes(plan.key, key)" class="mk-compare-check">
              <i class="pi pi-check" aria-hidden="true"></i><span class="sr-only">Included</span>
            </span>
            <span v-else class="mk-compare-dash">
              <span aria-hidden="true">—</span><span class="sr-only">Not included</span>
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
