<script setup lang="ts">
/**
 * Decorative: the roles and permissions matrix. Mirrors DEFAULT_ROLES in services/team.ts (kept
 * as data here so the marketing bundle doesn't pull in the mock services).
 */
const roles = [
  { name: 'Owner', icon: 'pi pi-crown' },
  { name: 'Admin', icon: 'pi pi-shield' },
  { name: 'Manager', icon: 'pi pi-briefcase' },
  { name: 'Member', icon: 'pi pi-user' },
]

const rows: { label: string; grants: boolean[] }[] = [
  { label: 'Invite members', grants: [true, true, true, false] },
  { label: 'Suspend and remove', grants: [true, true, false, false] },
  { label: 'Assign roles', grants: [true, true, false, false] },
  { label: 'See all team contacts', grants: [true, true, true, false] },
  { label: 'Export contacts', grants: [true, true, false, false] },
  { label: 'See team analytics', grants: [true, true, true, false] },
  { label: 'Manage smart cards', grants: [true, true, false, false] },
  { label: 'Manage the team', grants: [true, false, false, false] },
]
</script>

<template>
  <div class="mk-mock tm-roles" aria-hidden="true">
    <div class="mk-mock-bar">
      <span class="mk-mock-title">Roles and permissions</span>
      <span class="tm-muted"><i class="pi pi-lock"></i> Owner locked</span>
    </div>
    <div class="tm-roles-grid">
      <span class="tm-roles-corner">Permission</span>
      <span v-for="role in roles" :key="role.name" class="tm-roles-role">
        <i :class="role.icon"></i>
        <span>{{ role.name }}</span>
      </span>
      <template v-for="row in rows" :key="row.label">
        <span class="tm-roles-label">{{ row.label }}</span>
        <span
          v-for="(granted, index) in row.grants"
          :key="index"
          class="tm-roles-cell"
          :class="{ 'is-on': granted, 'is-locked': index === 0 }"
        >
          <i v-if="granted" class="pi pi-check"></i>
          <span v-else>—</span>
        </span>
      </template>
    </div>
  </div>
</template>
