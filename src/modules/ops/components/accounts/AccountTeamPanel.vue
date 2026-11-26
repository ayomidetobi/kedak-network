<script setup lang="ts">
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { formatDate } from '../../../../utils/format'
import type { OpsAccountRecord, TeamMemberRole } from '../../types'

/** The team the account belongs to (name links to the team's ops page) and its role there. */
const props = withDefaults(
  defineProps<{ account?: OpsAccountRecord | null; loading?: boolean }>(),
  { account: null, loading: false },
)

const ROLE_LABELS: Record<TeamMemberRole, string> = {
  owner: 'Owner',
  admin: 'Team admin',
  member: 'Member',
}
</script>

<template>
  <section class="info-card ops-panel" aria-labelledby="ops-account-team">
    <h2 id="ops-account-team">Team</h2>
    <ul v-if="props.loading || props.account?.team" class="ops-acct-list">
      <li class="ops-acct-item">
        <span v-if="props.loading || !props.account?.team" class="ops-acct-link" aria-hidden="true">
          <span class="ops-acct-main">
            <strong><SkeletonText width="8rem" /></strong>
            <small><SkeletonText width="11rem" /></small>
          </span>
        </span>
        <RouterLink
          v-else
          :to="{ name: 'ops-team', params: { id: props.account.team.id } }"
          class="ops-acct-link"
        >
          <span class="ops-acct-main">
            <strong>{{ props.account.team.name }}</strong>
            <small>
              {{ ROLE_LABELS[props.account.team.role] }} · joined
              {{ formatDate(props.account.team.joinedAt) }}
            </small>
            <small>
              {{ props.account.team.seatsUsed }} of {{ props.account.team.seats }} seats used
              <template v-if="props.account.team.role !== 'owner'">
                · owner {{ props.account.team.owner.name }}</template
              >
            </small>
          </span>
          <i class="pi pi-chevron-right ops-row-chevron" aria-hidden="true"></i>
        </RouterLink>
      </li>
    </ul>
    <p v-else class="settings-note">Not in a team.</p>
  </section>
</template>
