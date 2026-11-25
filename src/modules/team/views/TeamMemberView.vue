<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import Select from 'primevue/select'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import PendingIntegration from '../../../components/PendingIntegration.vue'
import PersonAvatar from '../../../components/PersonAvatar.vue'
import StatTile from '../../../components/StatTile.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import {
  useRemoveMember,
  useResendInvite,
  useSetMemberStatus,
  useTeamActivity,
  useTeamContacts,
  useTeamMember,
  useTeamMembers,
  useUpdateMemberRole,
} from '../../../queries/team'
import { errorMessage, isPending } from '../../../services/errors'
import type { TeamRoleKey } from '../../../types/network'
import { confirmAction, formatDate, formatNumber, formatRelative } from '../../../utils/format'
import ActivityFeed from '../components/ActivityFeed.vue'
import LockedNote from '../components/LockedNote.vue'
import MemberCards from '../components/MemberCards.vue'
import MemberStatusBadge from '../components/MemberStatusBadge.vue'
import RoleBadge from '../components/RoleBadge.vue'
import TeamGate from '../components/TeamGate.vue'
import { ROLE_KEYS, ROLE_META, SOURCE_LABELS } from '../meta'
import { useTeamAccess } from '../useTeamAccess'

/** One member: profile, role, status, cards, contacts, stats and activity. */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const id = computed(() => String(route.params.id ?? ''))
const { me, hasTeam, can } = useTeamAccess()
const memberQuery = useTeamMember(id)
const member = computed(() => memberQuery.data.value)
const allMembers = useTeamMembers({})
const activity = useTeamActivity(id)
const contacts = useTeamContacts(
  computed(() => ({ ownerId: id.value, pageSize: 5 })),
  hasTeam,
)
const loading = computed(() => memberQuery.isPending.value)
const isMe = computed(() => Boolean(member.value && member.value.id === me.value?.id))
const activeOwners = computed(
  () =>
    (allMembers.data.value ?? []).filter(
      (item) => item.role === 'owner' && item.status === 'active',
    ).length,
)

// Role
const role = ref<TeamRoleKey>('member')
watch(
  () => member.value?.role,
  (value) => (role.value = value ?? 'member'),
  { immediate: true },
)
const roleLock = computed(() => {
  if (!member.value) return ''
  if (!can('roles.assign')) return 'Your role can’t change roles.'
  if (isMe.value) return 'You can’t change your own role. Ask another admin or owner.'
  if (member.value.role === 'owner' && me.value?.role !== 'owner')
    return 'Only an owner can change another owner’s role.'
  if (
    member.value.role === 'owner' &&
    member.value.status === 'active' &&
    activeOwners.value <= 1
  ) {
    return 'This is the team’s only owner. Make someone else an owner first.'
  }
  return ''
})
const roleOptions = computed(() =>
  ROLE_KEYS.map((key) => ({
    value: key,
    label: ROLE_META[key].label,
    disabled: key === 'owner' && (me.value?.role !== 'owner' || member.value?.status !== 'active'),
  })),
)
const updateRole = useUpdateMemberRole()
async function saveRole() {
  if (!member.value) return
  if (
    role.value === 'owner' &&
    !confirmAction(`Make ${member.value.fullName} an owner? Owners have full control of the team.`)
  ) {
    return
  }
  const updated = await updateRole
    .mutateAsync({ id: member.value.id, role: role.value })
    .catch(() => null)
  if (updated)
    toast.add({
      severity: 'success',
      summary: `${updated.fullName} is now ${ROLE_META[updated.role].label}`,
      life: 2400,
    })
}

// Status
const setStatus = useSetMemberStatus()
const statusLock = computed(() => {
  if (!member.value) return ''
  if (!can('members.remove')) return 'Your role can’t suspend or remove members.'
  if (isMe.value) return 'You can’t suspend or remove yourself.'
  if (member.value.role === 'owner' && me.value?.role !== 'owner')
    return 'Only an owner can suspend or remove another owner.'
  if (
    member.value.role === 'owner' &&
    activeOwners.value <= 1 &&
    member.value.status === 'active'
  ) {
    return 'The team’s only owner can’t be suspended or removed.'
  }
  return ''
})
async function toggleSuspend() {
  if (!member.value) return
  const suspending = member.value.status !== 'suspended'
  const question = suspending
    ? `Suspend ${member.value.fullName}? They lose access to the team and their card stops showing the team profile until you reactivate them.`
    : `Reactivate ${member.value.fullName}?`
  if (!confirmAction(question)) return
  const updated = await setStatus
    .mutateAsync({ id: member.value.id, status: suspending ? 'suspended' : 'active' })
    .catch(() => null)
  if (updated) {
    toast.add({
      severity: 'success',
      summary: suspending ? `${updated.fullName} suspended` : `${updated.fullName} reactivated`,
      life: 2400,
    })
  }
}

// Resend
const resend = useResendInvite()

// Remove
const remove = useRemoveMember()
async function removeMember() {
  if (!member.value) return
  const name = member.value.fullName
  if (
    !confirmAction(
      `Remove ${name} from the team? Their cards are unassigned and their team contacts move to you. This can’t be undone.`,
    )
  ) {
    return
  }
  const done = await remove
    .mutateAsync(member.value.id)
    .then(() => true)
    .catch(() => false)
  if (done) {
    toast.add({ severity: 'success', summary: `${name} removed from the team`, life: 2400 })
    await router.push({ name: 'team-members' })
  }
}

const actionError = computed(
  () => setStatus.error.value ?? remove.error.value ?? updateRole.error.value,
)
</script>

<template>
  <main class="journey-main ops-main connect-page team-page">
    <TextLink :to="{ name: 'team-members' }" direction="back" class="team-back"
      >All members</TextLink
    >
    <PageHeader
      eyebrow="KEDAK CONNECT / TEAM / MEMBER"
      :title="member ? `${member.fullName}.` : loading ? 'Team member.' : 'Member not found.'"
    >
      <template #below>
        <div class="team-member-head">
          <PersonAvatar
            :name="member?.fullName"
            :photo-url="member?.photoUrl"
            size="large"
            :loading="loading"
          />
          <span class="team-member-head-copy">
            <span class="intro-copy">
              <SkeletonText v-if="loading" width="12rem" />
              <template v-else-if="member">{{
                [member.jobTitle, member.email].filter(Boolean).join(' · ')
              }}</template>
            </span>
            <span class="person-badges">
              <RoleBadge :role="member?.role" :loading="loading" />
              <MemberStatusBadge :status="member?.status" :loading="loading" />
              <span v-if="isMe" class="people-you">You</span>
            </span>
          </span>
        </div>
      </template>
    </PageHeader>

    <TeamGate>
      <NoticePanel
        v-if="memberQuery.error.value"
        title="This member couldn’t load."
        tone="warning"
        icon="pi pi-exclamation-triangle"
      >
        {{ errorMessage(memberQuery.error.value) }}
        <template #actions
          ><TextLink :to="{ name: 'team-members' }">Back to members</TextLink></template
        >
      </NoticePanel>

      <template v-else>
        <div class="ops-stats connect-stats team-member-stats">
          <StatTile
            icon="pi pi-eye"
            label="Profile views"
            :value="formatNumber(member?.stats.views ?? 0)"
            :loading="loading"
            :interactive="false"
          />
          <StatTile
            icon="pi pi-arrow-right-arrow-left"
            label="Exchanges"
            :value="formatNumber(member?.stats.exchanges ?? 0)"
            :loading="loading"
            :interactive="false"
          />
          <StatTile
            icon="pi pi-inbox"
            label="Leads"
            :value="formatNumber(member?.stats.leads ?? 0)"
            :loading="loading"
            :interactive="false"
          />
        </div>

        <div class="order-layout">
          <div class="order-primary connect-stack">
            <section class="info-card ops-panel" aria-labelledby="member-profile-title">
              <h2 id="member-profile-title">Profile</h2>
              <dl class="team-facts">
                <div>
                  <dt>Email</dt>
                  <dd>
                    <SkeletonText v-if="loading" width="10rem" /><template v-else>{{
                      member?.email
                    }}</template>
                  </dd>
                </div>
                <div>
                  <dt>Job title</dt>
                  <dd>
                    <SkeletonText v-if="loading" width="7rem" /><template v-else>{{
                      member?.jobTitle || '—'
                    }}</template>
                  </dd>
                </div>
                <div>
                  <dt>Joined</dt>
                  <dd>
                    <SkeletonText v-if="loading" width="6rem" />
                    <template v-else>{{
                      member?.joinedAt ? formatDate(member.joinedAt) : 'Not yet'
                    }}</template>
                  </dd>
                </div>
                <div>
                  <dt>Invited</dt>
                  <dd>
                    <SkeletonText v-if="loading" width="6rem" /><template v-else>{{
                      formatDate(member?.invitedAt)
                    }}</template>
                  </dd>
                </div>
                <div>
                  <dt>Last active</dt>
                  <dd>
                    <SkeletonText v-if="loading" width="5rem" /><template v-else>{{
                      formatRelative(member?.lastActiveAt)
                    }}</template>
                  </dd>
                </div>
              </dl>
            </section>

            <MemberCards :member="member" :can-manage="can('cards.manage')" />

            <section class="info-card ops-panel" aria-labelledby="member-contacts-title">
              <div class="connect-card-head">
                <h2 id="member-contacts-title">Contacts they own</h2>
                <TextLink
                  v-if="(contacts.data.value?.total ?? 0) > 0"
                  :to="{ name: 'team-contacts', query: { owner: id } }"
                >
                  All {{ contacts.data.value?.total }}
                </TextLink>
              </div>
              <ul v-if="contacts.isPending.value" class="connect-mini-list">
                <SkeletonRows :rows="3" label="Loading contacts">
                  <li class="connect-mini-row">
                    <PersonAvatar loading size="small" />
                    <span
                      ><strong><SkeletonText width="8rem" /></strong
                      ><small><SkeletonText width="10rem" /></small
                    ></span>
                  </li>
                </SkeletonRows>
              </ul>
              <p v-else-if="contacts.error.value" class="upload-error" role="alert">
                <i class="pi pi-exclamation-circle" aria-hidden="true"></i
                >{{ errorMessage(contacts.error.value) }}
              </p>
              <EmptyState
                v-else-if="!contacts.data.value?.data.length"
                icon="pi pi-address-book"
                title="No contacts yet"
                :text="
                  can('contacts.view-all')
                    ? 'Contacts they collect appear here.'
                    : 'You see the contacts they share with the team.'
                "
              />
              <ul v-else class="connect-mini-list">
                <li
                  v-for="contact in contacts.data.value.data"
                  :key="contact.id"
                  class="connect-mini-row"
                >
                  <PersonAvatar :name="contact.fullName" size="small" />
                  <span>
                    <strong>{{ contact.fullName }}</strong>
                    <small>{{
                      [contact.jobTitle, contact.company].filter(Boolean).join(' · ')
                    }}</small>
                  </span>
                  <small class="connect-mini-meta">{{ SOURCE_LABELS[contact.source] }}</small>
                </li>
              </ul>
            </section>

            <section class="info-card ops-panel" aria-labelledby="member-activity-title">
              <h2 id="member-activity-title">Activity</h2>
              <ActivityFeed
                :items="activity.data.value"
                :members="allMembers.data.value"
                :loading="activity.isPending.value || allMembers.isPending.value"
                :rows="3"
                empty-text="Their leads, exchanges and changes show up here."
              />
            </section>
          </div>

          <aside class="order-secondary connect-stack">
            <section class="info-card ops-panel" aria-labelledby="member-role-title">
              <h2 id="member-role-title">Role</h2>
              <form class="connect-form-row" @submit.prevent="saveRole">
                <div class="people-field">
                  <span id="member-role-label" class="people-label">Team role</span>
                  <Select
                    v-model="role"
                    :options="roleOptions"
                    option-label="label"
                    option-value="value"
                    option-disabled="disabled"
                    class="kedak-select"
                    aria-labelledby="member-role-label"
                    :disabled="loading || Boolean(roleLock)"
                  />
                </div>
                <ActionButton
                  v-if="!roleLock && !loading"
                  kind="save"
                  :disabled="role === member?.role"
                  :loading="updateRole.isPending.value"
                />
              </form>
              <p v-if="member" class="settings-note">
                <i :class="ROLE_META[role].icon" aria-hidden="true"></i>
                <span>
                  <RouterLink :to="{ name: 'team-roles' }">{{ ROLE_META[role].label }}</RouterLink>:
                  {{
                    role === 'owner'
                      ? 'full control, including billing.'
                      : 'see Roles & permissions for what this role can do.'
                  }}
                </span>
              </p>
              <LockedNote v-if="roleLock">{{ roleLock }}</LockedNote>
            </section>

            <section class="info-card ops-panel" aria-labelledby="member-access-title">
              <h2 id="member-access-title">Access</h2>
              <div class="person-actions">
                <template v-if="member?.status === 'invited'">
                  <button
                    type="button"
                    class="person-action"
                    :class="{ 'is-loading': resend.isPending.value }"
                    :disabled="!can('members.invite') || resend.isPending.value"
                    @click="resend.mutate(member.id)"
                  >
                    <i class="pi pi-send" aria-hidden="true"></i>
                    <span>
                      <strong>Resend invitation</strong>
                      <small
                        >Invited {{ formatRelative(member.invitedAt) }} to
                        {{ member.email }}.</small
                      >
                    </span>
                  </button>
                </template>
                <button
                  v-else
                  type="button"
                  class="person-action"
                  :class="{ 'is-loading': setStatus.isPending.value }"
                  :disabled="loading || Boolean(statusLock) || setStatus.isPending.value"
                  @click="toggleSuspend"
                >
                  <i
                    :class="member?.status === 'suspended' ? 'pi pi-replay' : 'pi pi-ban'"
                    aria-hidden="true"
                  ></i>
                  <span>
                    <strong>{{
                      member?.status === 'suspended' ? 'Reactivate member' : 'Suspend member'
                    }}</strong>
                    <small>
                      {{
                        member?.status === 'suspended'
                          ? 'Give them access to the team again.'
                          : 'Block access but keep their contacts, cards and history.'
                      }}
                    </small>
                  </span>
                </button>
              </div>
              <PendingIntegration
                v-if="isPending(resend.error.value)"
                feature="Invitation emails"
                doc="team-invitations"
                compact
              >
                The invitation email is sent by the Kedak Connect API, which isn’t live yet. They
                stay listed as Invited.
              </PendingIntegration>
              <LockedNote v-if="statusLock && member?.status !== 'invited'">{{
                statusLock
              }}</LockedNote>
            </section>

            <section
              v-if="can('members.remove')"
              class="info-card ops-panel person-danger"
              aria-labelledby="member-remove-title"
            >
              <h2 id="member-remove-title">Remove from team</h2>
              <p class="person-copy">
                Frees their seat. Their cards are unassigned and the contacts they collected move to
                you.
              </p>
              <ActionButton
                kind="delete"
                icon="pi pi-user-minus"
                label="Remove member"
                class="person-danger-soft"
                full
                :disabled="loading || Boolean(statusLock)"
                :loading="remove.isPending.value"
                @click="removeMember"
              />
            </section>

            <p v-if="actionError" class="upload-error" role="alert">
              <i class="pi pi-exclamation-circle" aria-hidden="true"></i
              >{{ errorMessage(actionError) }}
            </p>
          </aside>
        </div>
      </template>
    </TeamGate>
  </main>
</template>
