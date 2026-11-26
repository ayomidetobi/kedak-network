<script setup lang="ts">
import { RouterLink } from 'vue-router'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { formatDate, formatRelative } from '../../../../utils/format'
import StatusBadge from '../StatusBadge.vue'
import type { OpsDemoRequest } from '../../types'

/**
 * One demo request as an `li` in `ul.ops-rows`: name and email, company and team size, status,
 * when it came in. Links to the request page. `loading` = same row with placeholders.
 */
const props = withDefaults(defineProps<{ request?: OpsDemoRequest | null; loading?: boolean }>(), {
  request: null,
  loading: false,
})
</script>

<template>
  <li class="ops-demo-row">
    <component
      :is="props.request ? RouterLink : 'div'"
      :to="
        props.request ? { name: 'ops-demo-request', params: { id: props.request.id } } : undefined
      "
      class="ops-row"
    >
      <span class="ops-row-main">
        <strong>
          <SkeletonText v-if="props.loading || !props.request" width="9rem" />
          <template v-else>{{ props.request.name }}</template>
        </strong>
        <small>
          <SkeletonText v-if="props.loading || !props.request" width="11rem" />
          <template v-else>{{ props.request.email }}</template>
        </small>
      </span>
      <span class="ops-row-meta ops-demo-company">
        <strong>
          <SkeletonText v-if="props.loading || !props.request" width="7rem" />
          <template v-else>{{ props.request.company }}</template>
        </strong>
        <small>
          <SkeletonText v-if="props.loading || !props.request" width="5rem" />
          <template v-else>{{ props.request.teamSize }} people</template>
        </small>
      </span>
      <span class="ops-demo-status">
        <StatusBadge
          kind="demo"
          :status="props.request?.status"
          :loading="props.loading || !props.request"
        />
      </span>
      <span class="ops-row-meta ops-demo-created">
        <small>
          <SkeletonText v-if="props.loading || !props.request" width="5rem" />
          <template v-else>
            <time :datetime="props.request.createdAt" :title="formatDate(props.request.createdAt)">
              {{ formatRelative(props.request.createdAt) }}
            </time>
          </template>
        </small>
      </span>
      <i class="pi pi-chevron-right ops-row-chevron" aria-hidden="true"></i>
    </component>
  </li>
</template>
