<script setup lang="ts">
import { computed } from 'vue'
import Button from 'primevue/button'
import { featureExplainer, type FeatureKey } from './catalog'
import { useFeatures } from './useFeatures'

/**
 * Shows its slot only when the account can use `feature`.
 *
 *   <FeatureGate feature="connections.import-export">...</FeatureGate>            upgrade card when locked
 *   <FeatureGate feature="sharing.wallet" mode="hide">...</FeatureGate>           nothing when locked
 *   <FeatureGate feature="analytics.advanced" mode="inline">...</FeatureGate>     one-line lock note
 *
 * Plan and override logic lives in features/access.ts; this only renders the result.
 */
const props = withDefaults(
  defineProps<{ feature: FeatureKey; mode?: 'card' | 'inline' | 'hide' }>(),
  { mode: 'card' },
)
const features = useFeatures()
const result = computed(() => features.check(props.feature))
const plan = computed(() => features.upgradePlanFor(props.feature))
const title = computed(() => features.label(props.feature))
/** What the feature does (features/catalog.ts), so people know what they'd unlock. */
const description = computed(() => featureExplainer(props.feature))
const message = computed(() => {
  if (result.value?.reason === 'flag-off') return 'This feature isn’t available right now.'
  if (result.value?.reason === 'revoked')
    return 'Access to this feature was turned off for your account. Contact Kedak support.'
  return plan.value ? `Available on the ${plan.value.name} plan.` : 'Not included in your plan.'
})
</script>

<template>
  <slot v-if="result?.allowed" />
  <template v-else-if="result && props.mode !== 'hide'">
    <p v-if="props.mode === 'inline'" class="settings-note feature-lock-inline">
      <i class="pi pi-lock" aria-hidden="true"></i>
      <span>
        <template v-if="description"
          ><strong>{{ title }}:</strong> {{ description }}
        </template>
        {{ message }}
        <RouterLink
          v-if="result.reason === 'not-in-plan'"
          :to="{ name: 'plans', query: { feature: props.feature } }"
          >See plans</RouterLink
        >
      </span>
    </p>
    <section v-else class="info-card feature-lock" :aria-label="`${title} is locked`">
      <span class="icon-tile" aria-hidden="true"><i class="pi pi-lock"></i></span>
      <div class="feature-lock-copy">
        <h2>{{ title }}</h2>
        <p v-if="description" class="feature-lock-description">{{ description }}</p>
        <p class="feature-lock-plan">{{ message }}</p>
      </div>
      <Button
        v-if="result.reason === 'not-in-plan'"
        as="router-link"
        :to="{ name: 'plans', query: { feature: props.feature } }"
        class="kedak-action feature-lock-action"
        :label="plan ? `Upgrade to ${plan.name}` : 'See plans'"
      />
    </section>
  </template>
</template>
