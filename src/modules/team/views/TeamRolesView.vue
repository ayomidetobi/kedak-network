<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, RouterLink } from 'vue-router'
import Button from 'primevue/button'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useResetRoles, useSaveRoles, useTeamMembers, useTeamRoles } from '../../../queries/team'
import { errorMessage, fieldError } from '../../../services/errors'
import type { RoleEdit } from '../../../services/team'
import type { TeamPermission, TeamRole, TeamRoleKey } from '../../../types/network'
import { confirmAction } from '../../../utils/format'
import LockedNote from '../components/LockedNote.vue'
import PermissionMatrix from '../components/PermissionMatrix.vue'
import RoleBadge from '../components/RoleBadge.vue'
import TeamGate from '../components/TeamGate.vue'
import TextButton from '../components/TextButton.vue'
import { useTeamAccess } from '../useTeamAccess'

/** Roles and permissions: role cards, the permission matrix, save/discard and reset. */
const toast = useToast()
const { can } = useTeamAccess()
const roles = useTeamRoles()
const members = useTeamMembers({})
const save = useSaveRoles()
const reset = useResetRoles()
const editable = computed(() => can('roles.assign'))

const draft = ref<RoleEdit[]>([])
function load(list: TeamRole[] | undefined) {
  draft.value = (list ?? []).map((role) => ({
    key: role.key,
    description: role.description,
    permissions: [...role.permissions],
  }))
}
watch(() => roles.data.value, load, { immediate: true })

const roleByKey = computed(() => new Map((roles.data.value ?? []).map((role) => [role.key, role])))
const grants = computed(() => {
  const result = { owner: [], admin: [], manager: [], member: [] } as Record<
    TeamRoleKey,
    TeamPermission[]
  >
  for (const edit of draft.value) result[edit.key] = edit.permissions
  return result
})
const dirty = computed(() =>
  draft.value.some((edit) => {
    const saved = roleByKey.value.get(edit.key)
    return (
      !saved ||
      saved.description !== edit.description ||
      [...saved.permissions].sort().join() !== [...edit.permissions].sort().join()
    )
  }),
)
const counts = computed(() => {
  const result: Record<string, number> = {}
  for (const member of members.data.value ?? [])
    result[member.role] = (result[member.role] ?? 0) + 1
  return result
})

function toggle(role: TeamRoleKey, permission: TeamPermission) {
  const edit = draft.value.find((item) => item.key === role)
  if (!edit) return
  edit.permissions = edit.permissions.includes(permission)
    ? edit.permissions.filter((item) => item !== permission)
    : [...edit.permissions, permission]
}

const editing = ref<TeamRoleKey | null>(null)

async function saveChanges() {
  const saved = await save.mutateAsync(draft.value).catch(() => null)
  if (saved) {
    editing.value = null
    toast.add({ severity: 'success', summary: 'Roles saved', life: 2400 })
  }
}
function discard() {
  load(roles.data.value)
  editing.value = null
  save.reset()
}
async function resetDefaults() {
  if (
    !confirmAction(
      'Reset every role to the Kedak defaults? Custom descriptions and permissions are lost.',
    )
  )
    return
  const done = await reset.mutateAsync().catch(() => null)
  if (done) {
    editing.value = null
    toast.add({ severity: 'success', summary: 'Roles reset to defaults', life: 2400 })
  }
}

onBeforeRouteLeave(() => !dirty.value || confirmAction('Leave without saving your role changes?'))
function beforeUnload(event: BeforeUnloadEvent) {
  if (dirty.value) event.preventDefault()
}
onMounted(() => window.addEventListener('beforeunload', beforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))
</script>

<template>
  <main class="journey-main ops-main connect-page team-page" :class="{ 'has-unsaved': dirty }">
    <PageHeader
      eyebrow="KEDAK CONNECT / TEAM / ROLES"
      title="Roles and permissions."
      intro="What each role can do in your team."
    />

    <TeamGate>
      <p class="settings-note team-roles-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>
          To give someone a role, open them from
          <RouterLink :to="{ name: 'team-members' }">Members</RouterLink>, or select several members
          there and change their role together. This page decides what each role allows.
        </span>
      </p>
      <LockedNote v-if="!editable && !roles.isPending.value">
        Your role can view roles but not change them. Ask an admin or owner.
      </LockedNote>

      <NoticePanel
        v-if="roles.error.value"
        title="Roles couldn’t load."
        tone="warning"
        icon="pi pi-exclamation-triangle"
      >
        {{ errorMessage(roles.error.value) }}
      </NoticePanel>

      <template v-else>
        <div class="team-role-grid">
          <template v-if="roles.isPending.value">
            <SkeletonRows :rows="4" label="Loading roles">
              <section class="info-card ops-panel team-role-card">
                <div class="team-role-card-head">
                  <RoleBadge loading /><small><SkeletonText width="5rem" /></small>
                </div>
                <p class="team-role-description"><SkeletonText width="12rem" /></p>
              </section>
            </SkeletonRows>
          </template>
          <section
            v-for="edit in draft"
            v-else
            :key="edit.key"
            class="info-card ops-panel team-role-card"
            :aria-label="`${edit.key} role`"
          >
            <div class="team-role-card-head">
              <RoleBadge :role="edit.key" />
              <small>
                {{ counts[edit.key] ?? 0 }}
                {{ (counts[edit.key] ?? 0) === 1 ? 'member' : 'members' }} ·
                {{ edit.key === 'owner' ? 9 : edit.permissions.length }} permissions
              </small>
            </div>
            <template v-if="editing === edit.key">
              <label :for="`role-desc-${edit.key}`" class="people-label">Description</label>
              <Textarea
                :id="`role-desc-${edit.key}`"
                v-model="edit.description"
                rows="2"
                auto-resize
                maxlength="140"
                class="team-role-textarea"
                :invalid="Boolean(fieldError(save.error.value, edit.key))"
              />
              <small
                v-if="fieldError(save.error.value, edit.key)"
                class="ops-field-error"
                role="alert"
              >
                {{ fieldError(save.error.value, edit.key) }}
              </small>
              <ActionButton
                kind="cancel"
                label="Done"
                icon="pi pi-check"
                compact
                @click="editing = null"
              />
            </template>
            <template v-else>
              <p class="team-role-description">{{ edit.description }}</p>
              <ActionButton
                v-if="editable && !roleByKey.get(edit.key)?.locked"
                kind="edit"
                label="Edit description"
                compact
                @click="editing = edit.key"
              />
              <p v-if="roleByKey.get(edit.key)?.locked" class="settings-note">
                <i class="pi pi-lock" aria-hidden="true"></i
                ><span>The Owner role always has every permission.</span>
              </p>
            </template>
          </section>
        </div>

        <section class="info-card ops-panel" aria-labelledby="team-matrix-title">
          <div class="connect-card-head">
            <h2 id="team-matrix-title">Permission matrix</h2>
            <ActionButton
              v-if="editable"
              kind="delete"
              icon="pi pi-refresh"
              label="Reset to defaults"
              compact
              class="person-danger-soft"
              :loading="reset.isPending.value"
              @click="resetDefaults"
            />
          </div>
          <PermissionMatrix
            :grants="grants"
            :loading="roles.isPending.value"
            :editable="editable"
            @toggle="toggle"
          />
          <p v-if="reset.error.value" class="upload-error" role="alert">
            <i class="pi pi-exclamation-circle" aria-hidden="true"></i
            >{{ errorMessage(reset.error.value) }}
          </p>
        </section>
      </template>
    </TeamGate>

    <div v-if="dirty" class="team-unsaved-bar" role="region" aria-label="Unsaved changes">
      <span class="team-unsaved-copy">
        <i class="pi pi-pencil" aria-hidden="true"></i>
        <span>
          <strong>Unsaved changes</strong>
          <small v-if="save.error.value" class="ops-field-error">{{
            errorMessage(save.error.value)
          }}</small>
          <small v-else>Changes apply to everyone with these roles.</small>
        </span>
      </span>
      <span class="team-unsaved-actions">
        <Button
          class="kedak-action"
          icon="pi pi-save"
          label="Save changes"
          :loading="save.isPending.value"
          @click="saveChanges"
        />
        <TextButton @click="discard">Discard</TextButton>
      </span>
    </div>
  </main>
</template>
