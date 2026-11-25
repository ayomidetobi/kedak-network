<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import EmptyState from '../../../components/EmptyState.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { TeamActivity, TeamMember } from '../../../types/network'
import { formatRelative } from '../../../utils/format'

/** Team activity with member names and relative times. */
const props = withDefaults(
  defineProps<{
    items?: TeamActivity[]
    members?: TeamMember[]
    loading?: boolean
    limit?: number
    rows?: number
    emptyText?: string
  }>(),
  {
    items: () => [],
    members: () => [],
    loading: false,
    limit: 50,
    rows: 5,
    emptyText: 'New leads, exchanges and invitations show up here.',
  },
)

const ICONS: Record<TeamActivity['kind'], string> = {
  joined: 'pi pi-sign-in',
  lead: 'pi pi-inbox',
  exchange: 'pi pi-arrow-right-arrow-left',
  'card-assigned': 'pi pi-credit-card',
  'profile-updated': 'pi pi-user-edit',
  invited: 'pi pi-envelope',
}

const byId = computed(() => new Map(props.members.map((member) => [member.id, member])))
const shown = computed(() => props.items.slice(0, props.limit))
</script>

<template>
  <ul v-if="loading" class="team-feed" aria-busy="true">
    <SkeletonRows :rows="rows" label="Loading activity">
      <li class="team-feed-item">
        <span class="team-feed-icon" aria-hidden="true"><i class="pi pi-circle"></i></span>
        <span class="team-feed-copy">
          <span class="team-feed-text"><SkeletonText width="14rem" /></span>
          <small><SkeletonText width="4rem" /></small>
        </span>
      </li>
    </SkeletonRows>
  </ul>
  <EmptyState
    v-else-if="!shown.length"
    icon="pi pi-history"
    title="No activity yet"
    :text="emptyText"
  />
  <ul v-else class="team-feed">
    <li v-for="item in shown" :key="item.id" class="team-feed-item">
      <span class="team-feed-icon" aria-hidden="true"><i :class="ICONS[item.kind]"></i></span>
      <span class="team-feed-copy">
        <span class="team-feed-text">
          <RouterLink
            v-if="byId.get(item.memberId)"
            :to="{ name: 'team-member', params: { id: item.memberId } }"
            class="team-feed-name"
          >
            {{ byId.get(item.memberId)!.fullName }}</RouterLink
          >
          <strong v-else>A former member</strong>
          {{ item.summary }}
        </span>
        <small
          ><time :datetime="item.createdAt">{{ formatRelative(item.createdAt) }}</time></small
        >
      </span>
    </li>
  </ul>
</template>
