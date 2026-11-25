<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Select from 'primevue/select'
import { useToast } from 'primevue/usetoast'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import PendingIntegration from '../../../components/PendingIntegration.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import { useBulkUpdateRoles, useResendInvite, useTeamMembers } from '../../../queries/team'
import { errorMessage, isPending } from '../../../services/errors'
import type { MemberSort } from '../../../services/team'
import type { MemberStatus, TeamMember, TeamRoleKey } from '../../../types/network'
import InviteForm from '../components/InviteForm.vue'
import LockedNote from '../components/LockedNote.vue'
import MemberRow from '../components/MemberRow.vue'
import TeamGate from '../components/TeamGate.vue'
import TextButton from '../components/TextButton.vue'
import { ROLE_KEYS, ROLE_META } from '../meta'
import { useDebounced, useTeamAccess } from '../useTeamAccess'

/** Members: search, filters, invite, resend invitations and bulk role changes. */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const { team, me, hasTeam, can } = useTeamAccess()

const STATUSES: (MemberStatus | null)[] = [null, 'active', 'invited', 'suspended']
const STATUS_LABELS: Record<string, string> = {
  all: 'All',
  active: 'Active',
  invited: 'Invited',
  suspended: 'Suspended',
}
const initialStatus = String(route.query.status ?? '')
const status = ref<MemberStatus | null>(
  (STATUSES as string[]).includes(initialStatus) ? (initialStatus as MemberStatus) : null,
)
const role = ref<TeamRoleKey | null>(null)
const sort = ref<MemberSort>('role')
const search = ref('')
const q = useDebounced(search)

const filters = computed(() => ({
  q: q.value,
  role: role.value,
  status: status.value,
  sort: sort.value,
}))
const members = useTeamMembers(filters)
const everyone = useTeamMembers({})
const list = computed(() => members.data.value ?? [])
const seatsUsed = computed(() => everyone.data.value?.length ?? 0)
const seatsLeft = computed(() => (team.value ? team.value.seats - seatsUsed.value : 0))

watch(status, (value) => {
  void router.replace({ query: { ...route.query, status: value ?? undefined } })
})

const roleOptions = [
  { value: null, label: 'All roles' },
  ...ROLE_KEYS.map((key) => ({ value: key, label: ROLE_META[key].label })),
]
const sortOptions: { value: MemberSort; label: string }[] = [
  { value: 'role', label: 'Sort: role' },
  { value: 'name', label: 'Sort: name' },
  { value: 'recent', label: 'Sort: newest' },
  { value: 'activity', label: 'Sort: last active' },
]

// Invite
const inviting = ref(route.query.invite === '1')
function onInvited(member: TeamMember) {
  inviting.value = false
  toast.add({ severity: 'success', summary: `Invitation sent to ${member.email}`, life: 2400 })
}

// Resend
const resend = useResendInvite()
const resendingId = ref<string | null>(null)
const resendTarget = ref<TeamMember | null>(null)
async function resendInvite(member: TeamMember) {
  resendingId.value = member.id
  resendTarget.value = member
  const sent = await resend.mutateAsync(member.id).then(
    () => true,
    () => false,
  )
  resendingId.value = null
  if (sent)
    toast.add({
      severity: 'success',
      summary: `Invitation sent again to ${member.email}`,
      life: 2400,
    })
}

// Bulk role change
const selected = ref<string[]>([])
const bulkRole = ref<TeamRoleKey>('member')
const bulk = useBulkUpdateRoles()
const bulkOptions = computed(() =>
  ROLE_KEYS.filter((key) => key !== 'owner' || me.value?.role === 'owner').map((key) => ({
    value: key,
    label: ROLE_META[key].label,
  })),
)
const allSelected = computed(
  () => list.value.length > 0 && list.value.every((member) => selected.value.includes(member.id)),
)
function toggle(id: string) {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((item) => item !== id)
    : [...selected.value, id]
}
function toggleAll() {
  selected.value = allSelected.value ? [] : list.value.map((member) => member.id)
}
const skipped = ref<{ fullName: string; reason: string }[]>([])
async function applyBulk() {
  skipped.value = []
  const result = await bulk
    .mutateAsync({ ids: selected.value, role: bulkRole.value })
    .catch(() => null)
  if (!result) return
  skipped.value = result.skipped
  selected.value = []
  if (result.updated.length) {
    toast.add({
      severity: 'success',
      summary: `${result.updated.length} ${result.updated.length === 1 ? 'member is' : 'members are'} now ${ROLE_META[bulkRole.value].label}`,
      life: 2400,
    })
  }
}

const filtered = computed(() => Boolean(q.value || role.value || status.value))
function clearFilters() {
  search.value = ''
  role.value = null
  status.value = null
}
</script>

<template>
  <main class="journey-main ops-main connect-page team-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / TEAM / MEMBERS"
      title="Members."
      intro="Everyone on your team, their roles and whether they’ve joined."
    >
      <template v-if="hasTeam && can('members.invite')" #actions>
        <Button
          class="kedak-action"
          icon="pi pi-user-plus"
          label="Invite member"
          :aria-expanded="inviting"
          aria-controls="team-invite"
          @click="inviting = !inviting"
        />
      </template>
    </PageHeader>

    <TeamGate>
      <section
        v-if="inviting && can('members.invite')"
        id="team-invite"
        class="info-card ops-panel people-add"
        aria-labelledby="team-invite-title"
      >
        <div class="people-add-head">
          <h2 id="team-invite-title">Invite a member</h2>
          <span v-if="team" class="settings-badge" :class="seatsLeft > 0 ? 'is-ok' : 'is-warn'">
            {{ seatsLeft > 0 ? `${seatsLeft} of ${team.seats} seats left` : 'No seats left' }}
          </span>
        </div>
        <NoticePanel
          v-if="team && seatsLeft <= 0"
          title="All seats are taken."
          tone="warning"
          icon="pi pi-users"
        >
          Remove a member, or ask the owner to move to a bigger plan, before inviting someone new.
        </NoticePanel>
        <InviteForm
          :members="everyone.data.value"
          :can-assign-roles="can('roles.assign')"
          :seats-left="seatsLeft"
          @invited="onInvited"
          @cancel="inviting = false"
        />
      </section>

      <PendingIntegration
        v-if="isPending(resend.error.value) && resendTarget"
        feature="Invitation emails"
        doc="team-invitations"
        compact
      >
        Resending the invitation to {{ resendTarget.email }} needs the Kedak Connect API. They stay
        listed as Invited.
      </PendingIntegration>
      <p v-else-if="resend.error.value" class="upload-error" role="alert">
        <i class="pi pi-exclamation-circle" aria-hidden="true"></i
        >{{ errorMessage(resend.error.value) }}
      </p>

      <section class="info-card ops-panel" aria-labelledby="team-members-title">
        <div class="ops-queue-head people-head team-list-head">
          <h2 id="team-members-title">Team members</h2>
          <label class="ops-search">
            <i class="pi pi-search" aria-hidden="true"></i>
            <span class="visually-hidden">Search members</span>
            <input v-model="search" type="search" placeholder="Search name, email or title" />
          </label>
        </div>

        <div class="team-filters">
          <div class="ops-tabs team-tabs" role="tablist" aria-label="Status">
            <button
              v-for="option in STATUSES"
              :key="option ?? 'all'"
              type="button"
              role="tab"
              class="ops-tab"
              :class="{ 'is-active': status === option }"
              :aria-selected="status === option"
              @click="status = option"
            >
              {{ STATUS_LABELS[option ?? 'all'] }}
            </button>
          </div>
          <Select
            v-model="role"
            :options="roleOptions"
            option-label="label"
            option-value="value"
            class="kedak-select"
            aria-label="Filter by role"
            placeholder="All roles"
          />
          <Select
            v-model="sort"
            :options="sortOptions"
            option-label="label"
            option-value="value"
            class="kedak-select"
            aria-label="Sort members"
          />
        </div>

        <div
          v-if="selected.length && can('roles.assign')"
          class="team-bulk-bar"
          role="region"
          aria-label="Bulk role change"
        >
          <strong>{{ selected.length }} selected</strong>
          <Select
            v-model="bulkRole"
            :options="bulkOptions"
            option-label="label"
            option-value="value"
            class="kedak-select kedak-select--small"
            aria-label="New role for the selected members"
          />
          <Button
            class="kedak-action"
            icon="pi pi-check"
            label="Change role"
            :loading="bulk.isPending.value"
            @click="applyBulk"
          />
          <TextButton @click="selected = []">Clear selection</TextButton>
        </div>
        <p v-if="bulk.error.value" class="upload-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i
          >{{ errorMessage(bulk.error.value) }}
        </p>
        <ul v-if="skipped.length" class="team-skipped" aria-label="Members not changed">
          <li v-for="item in skipped" :key="item.fullName" class="settings-note">
            <i class="pi pi-info-circle" aria-hidden="true"></i>
            <span
              ><strong>{{ item.fullName }}</strong> wasn’t changed: {{ item.reason }}</span
            >
          </li>
        </ul>

        <NoticePanel
          v-if="members.error.value"
          title="Members couldn’t load."
          tone="warning"
          icon="pi pi-exclamation-triangle"
        >
          {{ errorMessage(members.error.value) }}
        </NoticePanel>

        <div v-else class="team-table team-members-table" role="list" aria-label="Members">
          <div
            class="team-table-head team-member-row"
            :class="{ 'has-select': can('roles.assign') }"
          >
            <span v-if="can('roles.assign')" class="team-row-select">
              <input
                type="checkbox"
                :checked="allSelected"
                aria-label="Select all members shown"
                @change="toggleAll"
              />
            </span>
            <span>Member</span>
            <span>Role</span>
            <span>Status</span>
            <span>Last active</span>
            <span></span>
          </div>
          <label v-if="can('roles.assign') && list.length" class="team-select-all">
            <input type="checkbox" :checked="allSelected" @change="toggleAll" />
            Select all {{ list.length }} shown
          </label>
          <SkeletonRows v-if="members.isPending.value" :rows="6" label="Loading members">
            <MemberRow loading :selectable="can('roles.assign')" />
          </SkeletonRows>
          <EmptyState
            v-else-if="!list.length"
            icon="pi pi-users"
            :title="filtered ? 'No members match' : 'No members yet'"
            :text="
              filtered ? 'Try another search or filter.' : 'Invite your colleagues to get started.'
            "
          >
            <TextButton v-if="filtered" @click="clearFilters">Clear filters</TextButton>
          </EmptyState>
          <template v-else>
            <MemberRow
              v-for="member in list"
              :key="member.id"
              role="listitem"
              :member="member"
              :selectable="can('roles.assign')"
              :selected="selected.includes(member.id)"
              :is-me="member.id === me?.id"
              :can-resend="can('members.invite')"
              :resending="resendingId === member.id"
              @toggle="toggle(member.id)"
              @resend="resendInvite(member)"
            />
          </template>
        </div>

        <LockedNote v-if="!can('roles.assign')">
          Your role can’t change roles. Admins and owners can select several members here to change
          them together.
        </LockedNote>
        <p v-if="team" class="settings-note">
          <i class="pi pi-users" aria-hidden="true"></i>
          <span
            >{{ seatsUsed }} of {{ team.seats }} seats used. Invited and suspended members keep
            their seat.</span
          >
        </p>
      </section>
    </TeamGate>
  </main>
</template>
