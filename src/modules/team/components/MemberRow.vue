<script setup lang="ts">
import { RouterLink } from 'vue-router'
import ActionButton from '../../../components/ActionButton.vue'
import PersonAvatar from '../../../components/PersonAvatar.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import type { TeamMember } from '../../../types/network'
import { formatRelative } from '../../../utils/format'
import MemberStatusBadge from './MemberStatusBadge.vue'
import RoleBadge from './RoleBadge.vue'

/** One member in the members table (a card on phones). The whole row opens the member. */
const props = withDefaults(
  defineProps<{
    member?: TeamMember
    loading?: boolean
    selectable?: boolean
    selected?: boolean
    isMe?: boolean
    canResend?: boolean
    resending?: boolean
  }>(),
  {
    member: undefined,
    loading: false,
    selectable: false,
    selected: false,
    isMe: false,
    canResend: false,
    resending: false,
  },
)
defineEmits<{ toggle: []; resend: [] }>()
</script>

<template>
  <div
    v-if="props.loading || !props.member"
    class="team-row team-member-row"
    :class="{ 'has-select': props.selectable }"
  >
    <span v-if="props.selectable" class="team-row-select"
      ><input type="checkbox" disabled aria-hidden="true" tabindex="-1"
    /></span>
    <span class="team-row-main">
      <PersonAvatar loading />
      <span class="people-ident">
        <strong><SkeletonText width="8rem" /></strong>
        <small><SkeletonText width="11rem" /></small>
      </span>
    </span>
    <span class="team-cell team-cell-start"
      ><span class="team-cell-label">Role</span><span><RoleBadge loading /></span
    ></span>
    <span class="team-cell"
      ><span class="team-cell-label">Status</span><MemberStatusBadge loading
    /></span>
    <span class="team-cell team-cell-start"
      ><span class="team-cell-label">Last active</span><span><SkeletonText width="4.5rem" /></span
    ></span>
    <span class="team-row-chevron" aria-hidden="true"><i class="pi pi-chevron-right"></i></span>
  </div>
  <div
    v-else
    class="team-row team-member-row"
    :class="{
      'has-select': props.selectable,
      'is-selected': props.selected,
      'is-inactive': props.member.status !== 'active',
    }"
  >
    <span v-if="props.selectable" class="team-row-select">
      <input
        type="checkbox"
        :checked="props.selected"
        :aria-label="`Select ${props.member.fullName}`"
        @change="$emit('toggle')"
      />
    </span>
    <span class="team-row-main">
      <PersonAvatar :name="props.member.fullName" :photo-url="props.member.photoUrl" />
      <span class="people-ident">
        <strong>
          <RouterLink
            :to="{ name: 'team-member', params: { id: props.member.id } }"
            class="team-row-link"
          >
            {{ props.member.fullName }}
          </RouterLink>
          <span v-if="props.isMe" class="people-you">You</span>
        </strong>
        <small
          >{{ props.member.jobTitle ? `${props.member.jobTitle} · ` : ''
          }}{{ props.member.email }}</small
        >
      </span>
    </span>
    <span class="team-cell team-cell-start"
      ><span class="team-cell-label">Role</span><span><RoleBadge :role="props.member.role" /></span
    ></span>
    <span class="team-cell">
      <span class="team-cell-label">Status</span>
      <span class="team-cell-inline">
        <MemberStatusBadge :status="props.member.status" />
        <ActionButton
          v-if="props.canResend && props.member.status === 'invited'"
          kind="edit"
          icon="pi pi-send"
          label="Resend"
          compact
          class="team-row-action"
          :loading="props.resending"
          @click="$emit('resend')"
        />
      </span>
    </span>
    <span class="team-cell team-cell-start">
      <span class="team-cell-label">Last active</span>
      <span>{{
        props.member.lastActiveAt
          ? formatRelative(props.member.lastActiveAt)
          : props.member.status === 'invited'
            ? 'Not joined yet'
            : '—'
      }}</span>
    </span>
    <span class="team-row-chevron" aria-hidden="true"><i class="pi pi-chevron-right"></i></span>
  </div>
</template>
