<script setup lang="ts">
/** Decorative: the invite form and the invitations it creates. */
const invites = [
  { initials: 'LK', name: 'Lea Kraus', role: 'Member', status: 'Active', tone: 'ok' },
  { initials: 'RB', name: 'Rui Batista', role: 'Manager', status: 'Invited', tone: 'warn' },
  { initials: 'SN', name: 'Sofia Nunes', role: 'Member', status: 'Invited', tone: 'warn' },
]
</script>

<template>
  <div class="mk-mock-stack tm-invite" aria-hidden="true">
    <div class="mk-mock tm-invite-form">
      <strong class="mk-exchange-title">Invite a member</strong>
      <span class="mk-field"><small>Full name</small>Sofia Nunes</span>
      <span class="mk-field"><small>Work email</small>sofia@kedak.tech</span>
      <span class="mk-field tm-invite-role">
        <span><small>Role</small>Member</span>
        <i class="pi pi-chevron-down"></i>
      </span>
      <span class="mk-exchange-button">Send invitation</span>
    </div>
    <div class="mk-mock tm-invite-list">
      <div class="mk-mock-bar">
        <span class="mk-mock-title">Members</span>
        <span class="tm-muted">7 of 10 seats</span>
      </div>
      <div v-for="(invite, index) in invites" :key="invite.name" class="tm-invite-row">
        <span class="mk-avatar" :class="`is-tone-${(index + 1) % 4}`">{{ invite.initials }}</span>
        <span class="tm-fleet-copy">
          <strong>{{ invite.name }}</strong>
          <small>{{ invite.role }}</small>
        </span>
        <span class="tm-status" :class="`is-${invite.tone}`">{{ invite.status }}</span>
      </div>
    </div>
  </div>
</template>
