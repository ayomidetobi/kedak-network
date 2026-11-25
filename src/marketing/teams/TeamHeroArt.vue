<script setup lang="ts">
/** Decorative hero visual: a calm team overview (two totals, four members) and one update. */
const members = [
  { initials: 'MS', name: 'Marta Silva', role: 'Owner', leads: 42 },
  { initials: 'DO', name: 'Daniel Okafor', role: 'Admin', leads: 38 },
  { initials: 'IC', name: 'Inês Costa', role: 'Manager', leads: 31 },
  { initials: 'TB', name: 'Tom Becker', role: 'Member', leads: 27 },
]
</script>

<template>
  <div class="mk-hero-art tm-hero-art" aria-hidden="true">
    <div class="mk-hero-glow"></div>
    <div class="mk-mock tm-dash">
      <div class="tm-dash-head">
        <span class="tm-dash-team">
          <span class="tm-dash-logo">K</span>
          <span>
            <strong>Kedak Tech</strong>
            <small>Team</small>
          </span>
        </span>
        <span class="tm-dash-invite"><i class="pi pi-plus"></i> Invite</span>
      </div>
      <div class="tm-dash-stats">
        <span>
          <small>Members</small>
          <strong>8</strong>
          <em>of 10 seats</em>
        </span>
        <span>
          <small>Leads this month</small>
          <strong>214</strong>
        </span>
      </div>
      <ul class="tm-dash-list">
        <li v-for="member in members" :key="member.name">
          <span class="tm-dash-avatar">{{ member.initials }}</span>
          <span class="tm-dash-person">
            <strong>{{ member.name }}</strong>
            <small>{{ member.role }}</small>
          </span>
          <span class="tm-dash-leads">{{ member.leads }}<small> leads</small></span>
        </li>
      </ul>
    </div>
    <div class="mk-float tm-float tm-float--lead">
      <span class="mk-float-icon"><i class="pi pi-user-plus"></i></span>
      <span>
        <strong>New team lead</strong>
        <small>Ana Pereira, met by Daniel</small>
      </span>
    </div>
  </div>
</template>
