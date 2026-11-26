<script setup lang="ts">
import { RouterLink } from 'vue-router'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { formatDate } from '../../../../utils/format'
import StatusBadge from '../StatusBadge.vue'
import type { OpsTeamRow } from '../../types'

/**
 * One team as an `li` in `ul.ops-rows`: name and owner, seats used / total, members by role,
 * billing status, created. Links to the team page. `loading` = same row with placeholders.
 */
const props = withDefaults(defineProps<{ team?: OpsTeamRow | null; loading?: boolean }>(), {
  team: null,
  loading: false,
})
</script>

<template>
  <li class="ops-team-row">
    <component
      :is="props.team ? RouterLink : 'div'"
      :to="props.team ? { name: 'ops-team', params: { id: props.team.id } } : undefined"
      class="ops-row"
    >
      <span class="ops-row-main">
        <strong>
          <SkeletonText v-if="props.loading || !props.team" width="9rem" />
          <template v-else
            >{{ props.team.name
            }}<span v-if="props.team.status === 'suspended'" class="ops-badge is-danger"
              ><i class="pi pi-ban" aria-hidden="true"></i>Suspended</span
            ></template
          >
        </strong>
        <small>
          <SkeletonText v-if="props.loading || !props.team" width="11rem" />
          <template v-else>{{ props.team.owner.email }}</template>
        </small>
      </span>
      <span class="ops-row-meta ops-team-seats">
        <strong :class="{ 'is-full': props.team && props.team.seatsUsed >= props.team.seats }">
          <SkeletonText v-if="props.loading || !props.team" width="4ch" />
          <template v-else>{{ props.team.seatsUsed }} / {{ props.team.seats }}</template>
        </strong>
        <small>
          <SkeletonText v-if="props.loading || !props.team" width="6rem" />
          <template v-else
            >{{ props.team.roleCounts.owner + props.team.roleCounts.admin }} admin{{
              props.team.roleCounts.owner + props.team.roleCounts.admin === 1 ? '' : 's'
            }}
            · {{ props.team.roleCounts.member }} member{{
              props.team.roleCounts.member === 1 ? '' : 's'
            }}</template
          >
        </small>
      </span>
      <span class="ops-team-billing">
        <StatusBadge
          v-if="props.loading || !props.team || props.team.subscription"
          kind="subscription"
          :status="props.team?.subscription?.status"
          :loading="props.loading || !props.team"
        />
        <span v-else class="ops-badge is-neutral">No subscription</span>
      </span>
      <span class="ops-row-meta ops-team-created">
        <small>
          <SkeletonText v-if="props.loading || !props.team" width="5rem" />
          <template v-else
            >Since {{ formatDate(props.team.createdAt)
            }}<template v-if="props.team.subscription">
              · {{ props.team.subscription.interval === 'year' ? 'yearly' : 'monthly' }}</template
            ></template
          >
        </small>
      </span>
      <i class="pi pi-chevron-right ops-row-chevron" aria-hidden="true"></i>
    </component>
  </li>
</template>
