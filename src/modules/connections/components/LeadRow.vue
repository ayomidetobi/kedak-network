<script setup lang="ts">
import PersonAvatar from '../../../components/PersonAvatar.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { Lead } from '../../../types/network'
import { formatRelative } from '../../../utils/format'
import StatusBadge from './StatusBadge.vue'

/** One lead: avatar, name, company or email, message preview, profile, status and date. */
const props = withDefaults(
  defineProps<{ lead?: Lead | null; profileLabel?: string; loading?: boolean }>(),
  { lead: null, profileLabel: '', loading: false },
)
</script>

<template>
  <li>
    <component
      :is="props.loading || !props.lead ? 'div' : 'RouterLink'"
      class="conn-lead-row"
      :class="{ 'is-new': props.lead?.status === 'new' }"
      :to="props.lead ? { name: 'lead', params: { id: props.lead.id } } : undefined"
    >
      <PersonAvatar :name="props.lead?.fullName" :loading="props.loading" />
      <span class="conn-lead-main">
        <strong>
          <SkeletonText v-if="props.loading" width="8rem" />
          <template v-else>{{ props.lead?.fullName }}</template>
        </strong>
        <small>
          <SkeletonText v-if="props.loading" width="11rem" />
          <template v-else>{{
            [props.lead?.company, props.lead?.email].filter(Boolean).join(' · ')
          }}</template>
        </small>
        <small v-if="props.loading || props.lead?.message" class="conn-lead-message">
          <SkeletonText v-if="props.loading" width="14rem" />
          <template v-else>“{{ props.lead?.message }}”</template>
        </small>
      </span>
      <span class="conn-lead-meta">
        <StatusBadge :status="props.lead?.status" :loading="props.loading" />
        <small>
          <SkeletonText v-if="props.loading" width="6rem" />
          <template v-else
            >{{ formatRelative(props.lead?.createdAt)
            }}<template v-if="props.profileLabel"> · {{ props.profileLabel }}</template></template
          >
        </small>
      </span>
      <i class="pi pi-chevron-right conn-row-chevron" aria-hidden="true"></i>
    </component>
  </li>
</template>
