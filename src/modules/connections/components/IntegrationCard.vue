<script setup lang="ts">
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { IntegrationDetail } from '../../../services/integrations'
import IntegrationStatus from './IntegrationStatus.vue'

/** One integration in the grid: icon, name, category, status and what it does. */
const props = withDefaults(
  defineProps<{ integration?: IntegrationDetail | null; loading?: boolean }>(),
  {
    integration: null,
    loading: false,
  },
)
</script>

<template>
  <component
    :is="props.loading || !props.integration ? 'div' : 'RouterLink'"
    class="info-card conn-integration-card"
    :to="
      props.integration ? { name: 'integration', params: { id: props.integration.id } } : undefined
    "
  >
    <span class="conn-integration-top">
      <span class="icon-tile" aria-hidden="true"
        ><i :class="props.integration?.icon ?? 'pi pi-link'"></i
      ></span>
      <IntegrationStatus :integration="props.integration" :loading="props.loading" />
    </span>
    <strong>
      <SkeletonText v-if="props.loading" width="7rem" />
      <template v-else>{{ props.integration?.name }}</template>
    </strong>
    <small class="conn-integration-category">
      <SkeletonText v-if="props.loading" width="4rem" />
      <template v-else>{{ props.integration?.category }}</template>
    </small>
    <p>
      <SkeletonText v-if="props.loading" width="14rem" />
      <template v-else>{{ props.integration?.description }}</template>
    </p>
    <span class="conn-integration-more">
      <template v-if="!props.loading"
        >{{ props.integration?.worksOffline ? 'Open' : 'Set up' }}
        <i class="pi pi-arrow-right" aria-hidden="true"></i
      ></template>
    </span>
  </component>
</template>
