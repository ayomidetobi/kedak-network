<script setup lang="ts">
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { ALL_PERMISSIONS, OWNER_ONLY_PERMISSIONS } from '../../../services/team'
import type { TeamPermission, TeamRoleKey } from '../../../types/network'
import { PERMISSION_META, ROLE_KEYS, ROLE_META } from '../meta'

/**
 * Permissions (rows) by roles (columns). The Owner column is locked (always everything);
 * owner-only permissions can't be granted to other roles. On narrow screens each permission
 * becomes a card with labelled checkboxes.
 */
const props = withDefaults(
  defineProps<{
    grants: Record<TeamRoleKey, TeamPermission[]>
    loading?: boolean
    editable?: boolean
  }>(),
  { loading: false, editable: false },
)
const emit = defineEmits<{ toggle: [role: TeamRoleKey, permission: TeamPermission] }>()

function locked(role: TeamRoleKey, permission: TeamPermission) {
  return !props.editable || role === 'owner' || OWNER_ONLY_PERMISSIONS.includes(permission)
}
</script>

<template>
  <div class="team-matrix" role="table" aria-label="Permissions by role">
    <div class="team-matrix-row team-matrix-head" role="row">
      <span role="columnheader">Permission</span>
      <span v-for="role in ROLE_KEYS" :key="role" role="columnheader" class="team-matrix-role">
        <i :class="ROLE_META[role].icon" aria-hidden="true"></i>{{ ROLE_META[role].label }}
        <i v-if="role === 'owner'" class="pi pi-lock team-matrix-lock" aria-label="locked"></i>
      </span>
    </div>
    <template v-if="loading">
      <SkeletonRows :rows="ALL_PERMISSIONS.length" label="Loading permissions">
        <div class="team-matrix-row" role="row">
          <span class="team-matrix-copy" role="rowheader">
            <strong><SkeletonText width="9rem" /></strong>
            <small><SkeletonText width="14rem" /></small>
          </span>
          <span v-for="role in ROLE_KEYS" :key="role" class="team-matrix-cell" role="cell">
            <span class="team-matrix-cell-label">{{ ROLE_META[role].label }}</span>
            <input type="checkbox" disabled aria-hidden="true" tabindex="-1" />
          </span>
        </div>
      </SkeletonRows>
    </template>
    <div
      v-for="permission in ALL_PERMISSIONS"
      v-else
      :key="permission"
      class="team-matrix-row"
      role="row"
    >
      <span class="team-matrix-copy" role="rowheader">
        <strong>{{ PERMISSION_META[permission].label }}</strong>
        <small>{{ PERMISSION_META[permission].description }}</small>
      </span>
      <label
        v-for="role in ROLE_KEYS"
        :key="role"
        class="team-matrix-cell"
        :class="{ 'is-locked': locked(role, permission) }"
        role="cell"
      >
        <span class="team-matrix-cell-label">{{ ROLE_META[role].label }}</span>
        <input
          type="checkbox"
          :checked="grants[role]?.includes(permission)"
          :disabled="locked(role, permission)"
          :aria-label="`${ROLE_META[role].label}: ${PERMISSION_META[permission].label}`"
          @change="emit('toggle', role, permission)"
        />
      </label>
    </div>
  </div>
</template>
