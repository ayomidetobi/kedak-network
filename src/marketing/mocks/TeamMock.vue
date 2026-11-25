<script setup lang="ts">
/** Decorative: team members with roles, shared leads and assigned cards. */
const members = [
  { initials: 'MS', name: 'Marta Silva', role: 'Admin', leads: 42, card: true },
  { initials: 'DO', name: 'Daniel Okafor', role: 'Manager', leads: 31, card: true },
  { initials: 'IC', name: 'Inês Costa', role: 'Member', leads: 18, card: true },
  { initials: 'TB', name: 'Tom Becker', role: 'Member', leads: 0, card: false },
]
</script>

<template>
  <div class="mk-mock mk-team" aria-hidden="true">
    <div class="mk-mock-bar">
      <span class="mk-mock-title">Team</span>
      <span class="mk-mock-pill is-accent"><i class="pi pi-user-plus"></i> Invite</span>
    </div>
    <div class="mk-team-head">
      <span>Member</span>
      <span>Role</span>
      <span>Leads</span>
      <span>Card</span>
    </div>
    <div v-for="(member, index) in members" :key="member.name" class="mk-team-row">
      <span class="mk-team-person">
        <span class="mk-avatar" :class="`is-tone-${index}`">{{ member.initials }}</span>
        <strong>{{ member.name }}</strong>
      </span>
      <span class="mk-role" :class="`is-${member.role.toLowerCase()}`">{{ member.role }}</span>
      <span class="mk-team-leads">{{ member.leads || '—' }}</span>
      <span class="mk-team-card" :class="{ 'is-on': member.card }">
        <i :class="member.card ? 'pi pi-check' : 'pi pi-clock'"></i>
        {{ member.card ? 'Active' : 'Invited' }}
      </span>
    </div>
  </div>
</template>
