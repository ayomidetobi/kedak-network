<script setup lang="ts">
import { computed, ref } from 'vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { FEATURE_CATEGORIES, FEATURE_KEYS, FEATURES } from '../../../../features/catalog'
import { LIMIT_LABELS, type LimitKey } from '../../../../features/plans'
import { formatNumber } from '../../../../utils/format'
import type { FeatureCategory, FeatureKey, OpsPlan, PlanKey } from '../../types'
import { PLAN_LABELS } from '../statuses'

/**
 * Side-by-side comparison of the plans (Plans & features): one limits table and one feature
 * matrix (rows grouped by category, a check per plan). Categories start collapsed with a count
 * per plan; open one, or "Show all features". Tables scroll inside their own frame on narrow
 * screens, never the page. Labels come from the catalogue (static); what each plan includes
 * comes from the API, so only those cells show placeholders while `loading`.
 */
const props = withDefaults(defineProps<{ plans?: OpsPlan[] | null; loading?: boolean }>(), {
  plans: null,
  loading: false,
})

const PLAN_ORDER: PlanKey[] = ['free', 'pro', 'team']
const LIMIT_KEYS = Object.keys(LIMIT_LABELS) as LimitKey[]
const ready = computed(() => !props.loading && Boolean(props.plans))
const planFor = (key: PlanKey) => props.plans?.find((plan) => plan.key === key) ?? null

function limit(value: number | null | undefined): string {
  if (value === null) return 'Unlimited'
  if (value === undefined) return ''
  return value === 0 ? 'None' : formatNumber(value)
}

const groups = computed(() =>
  FEATURE_CATEGORIES.map((category) => ({
    category,
    keys: FEATURE_KEYS.filter((key) => FEATURES[key].category === category),
  })),
)
const includes = (plan: PlanKey, key: FeatureKey) => planFor(plan)?.features.includes(key) ?? false
const countIn = (plan: PlanKey, keys: FeatureKey[]) =>
  keys.filter((key) => includes(plan, key)).length

const open = ref(new Set<FeatureCategory>())
const allOpen = computed(() => open.value.size === groups.value.length)
function toggle(category: FeatureCategory) {
  const next = new Set(open.value)
  if (next.has(category)) next.delete(category)
  else next.add(category)
  open.value = next
}
function toggleAll() {
  open.value = allOpen.value ? new Set() : new Set(groups.value.map((group) => group.category))
}
</script>

<template>
  <div class="ops-plan-compare">
    <div class="ops-plan-compare-head">
      <h3 id="ops-plan-limits-title">Limits</h3>
    </div>
    <div class="ops-table-scroll">
      <table class="ops-compare-table" aria-labelledby="ops-plan-limits-title">
        <thead>
          <tr>
            <th scope="col">Limit</th>
            <th v-for="plan in PLAN_ORDER" :key="plan" scope="col">{{ PLAN_LABELS[plan] }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="key in LIMIT_KEYS" :key="key">
            <th scope="row">{{ LIMIT_LABELS[key] }}</th>
            <td v-for="plan in PLAN_ORDER" :key="plan">
              <SkeletonText v-if="!ready" width="3rem" />
              <span v-else :class="{ 'is-muted': planFor(plan)?.limits[key] === 0 }">{{
                limit(planFor(plan)?.limits[key])
              }}</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="ops-plan-compare-head">
      <h3 id="ops-plan-features-title">Features</h3>
      <button
        type="button"
        class="settings-link ops-compare-toggle"
        :aria-expanded="allOpen"
        @click="toggleAll"
      >
        {{ allOpen ? 'Collapse all' : 'Show all features' }}
      </button>
    </div>
    <div class="ops-table-scroll">
      <table class="ops-compare-table ops-feature-matrix" aria-labelledby="ops-plan-features-title">
        <thead>
          <tr>
            <th scope="col">Feature</th>
            <th v-for="plan in PLAN_ORDER" :key="plan" scope="col">{{ PLAN_LABELS[plan] }}</th>
          </tr>
        </thead>
        <tbody
          v-for="group in groups"
          :key="group.category"
          :class="{ 'is-open': open.has(group.category) }"
        >
          <tr class="ops-matrix-group">
            <th scope="rowgroup">
              <button
                type="button"
                class="ops-matrix-group-toggle"
                :aria-expanded="open.has(group.category)"
                @click="toggle(group.category)"
              >
                <i class="pi pi-chevron-right" aria-hidden="true"></i>
                <span>{{ group.category }}</span>
              </button>
            </th>
            <td v-for="plan in PLAN_ORDER" :key="plan">
              <SkeletonText v-if="!ready" width="2rem" />
              <span
                v-else
                class="ops-matrix-count"
                :class="{ 'is-full': countIn(plan, group.keys) === group.keys.length }"
                :aria-label="`${PLAN_LABELS[plan]}: ${countIn(plan, group.keys)} of ${group.keys.length}`"
                >{{ countIn(plan, group.keys) }}/{{ group.keys.length }}</span
              >
            </td>
          </tr>
          <template v-if="open.has(group.category)">
            <tr v-for="key in group.keys" :key="key">
              <th scope="row">
                {{ FEATURES[key].label }}
                <small>{{ FEATURES[key].description }}</small>
              </th>
              <td v-for="plan in PLAN_ORDER" :key="plan">
                <SkeletonText v-if="!ready" width="1rem" />
                <template v-else-if="includes(plan, key)"
                  ><i class="pi pi-check ops-matrix-yes" aria-hidden="true"></i
                  ><span class="visually-hidden">Included</span></template
                >
                <template v-else
                  ><span class="ops-matrix-no" aria-hidden="true">–</span
                  ><span class="visually-hidden">Not included</span></template
                >
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>
</template>
