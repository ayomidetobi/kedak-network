<script setup lang="ts">
import { RouterLink } from 'vue-router'
import PersonAvatar from '../../../../components/PersonAvatar.vue'
import SkeletonText from '../../../../components/skeletons/SkeletonText.vue'
import { formatDate } from '../../../../utils/format'
import StatusBadge from '../StatusBadge.vue'
import type { OpsTeamMemberRow, TeamMemberRole } from '../../types'

/** One team member as an `li`: name, email, role, account status, joined. Links to the account. */
const props = withDefaults(defineProps<{ member?: OpsTeamMemberRow | null; loading?: boolean }>(), {
  member: null,
  loading: false,
})
const ROLE_LABELS: Record<TeamMemberRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
}
</script>

<template>
  <li class="ops-member-row">
    <component
      :is="props.member ? RouterLink : 'div'"
      :to="props.member ? { name: 'ops-account', params: { id: props.member.id } } : undefined"
      class="ops-row"
    >
      <PersonAvatar
        :name="props.member?.name ?? ''"
        size="small"
        :loading="props.loading || !props.member"
        class="ops-member-avatar"
      />
      <span class="ops-row-main">
        <strong>
          <SkeletonText v-if="props.loading || !props.member" width="8rem" />
          <template v-else>{{ props.member.name }}</template>
        </strong>
        <small>
          <SkeletonText v-if="props.loading || !props.member" width="11rem" />
          <template v-else>{{ props.member.email }}</template>
        </small>
      </span>
      <span class="ops-row-meta">
        <strong>
          <SkeletonText v-if="props.loading || !props.member" width="4rem" />
          <template v-else>{{ ROLE_LABELS[props.member.role] }}</template>
        </strong>
        <small>
          <SkeletonText v-if="props.loading || !props.member" width="5rem" />
          <template v-else>Joined {{ formatDate(props.member.joinedAt) }}</template>
        </small>
      </span>
      <StatusBadge
        kind="account"
        :status="props.member?.status"
        :loading="props.loading || !props.member"
      />
    </component>
  </li>
</template>
