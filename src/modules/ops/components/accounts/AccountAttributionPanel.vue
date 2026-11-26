<script setup lang="ts">
import { computed } from 'vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { formatDate } from '../../../../utils/format'
import type { OpsAccountRecord } from '../../types'

/**
 * "Found Kedak via": the account's first touch before signing up (UTM campaign, referring site,
 * landing page), recorded once by the Connect site. Older accounts and shop-only sign-ups have
 * none.
 */
const props = withDefaults(
  defineProps<{ account?: OpsAccountRecord | null; loading?: boolean }>(),
  { account: null, loading: false },
)

const touch = computed(() => props.account?.attribution ?? null)
const facts = computed(() => {
  const value = touch.value
  if (!value) return []
  const untagged = !value.utmSource && !value.utmMedium && !value.utmCampaign
  return [
    { key: 'source', label: 'Source', value: untagged ? 'Direct or untagged' : value.utmSource },
    { key: 'medium', label: 'Medium', value: value.utmMedium },
    { key: 'campaign', label: 'Campaign', value: value.utmCampaign },
    { key: 'referrer', label: 'Referring site', value: value.referrerDomain },
    { key: 'landing', label: 'Landing page', value: value.landingPath },
    {
      key: 'first',
      label: 'First visit',
      value: value.firstSeenAt ? formatDate(value.firstSeenAt) : null,
    },
  ].filter((fact) => fact.value)
})
</script>

<template>
  <section class="info-card ops-panel" aria-labelledby="ops-account-attribution">
    <h2 id="ops-account-attribution">Found Kedak via</h2>
    <dl v-if="props.loading" class="ops-facts settings-facts">
      <div v-for="label in ['Source', 'Landing page']" :key="label">
        <dt>{{ label }}</dt>
        <dd><SkeletonText width="7rem" /></dd>
      </div>
    </dl>
    <dl v-else-if="facts.length" class="ops-facts settings-facts">
      <div v-for="fact in facts" :key="fact.key">
        <dt>{{ fact.label }}</dt>
        <dd class="ops-attribution-value">{{ fact.value }}</dd>
      </div>
    </dl>
    <p v-else class="settings-note">
      Not recorded. Only accounts created on the Connect site since tracking started have it.
    </p>
  </section>
</template>
