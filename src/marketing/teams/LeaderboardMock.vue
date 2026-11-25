<script setup lang="ts">
/** Decorative: team analytics leaderboard (illustrative numbers). */
const totals = [
  { label: 'Profile views', value: '3,912', change: '+16%' },
  { label: 'Exchanges', value: '348', change: '+11%' },
  { label: 'Leads', value: '214', change: '+22%' },
]

const members = [
  { initials: 'MS', name: 'Marta Silva', leads: 42 },
  { initials: 'DO', name: 'Daniel Okafor', leads: 38 },
  { initials: 'IC', name: 'Inês Costa', leads: 31 },
  { initials: 'TB', name: 'Tom Becker', leads: 27 },
  { initials: 'LK', name: 'Lea Kraus', leads: 19 },
]
const max = Math.max(...members.map((member) => member.leads))
</script>

<template>
  <div class="mk-mock tm-board" aria-hidden="true">
    <div class="mk-mock-bar">
      <span class="mk-mock-title">Team analytics</span>
      <span class="tm-muted">Last 30 days</span>
    </div>
    <div class="mk-analytics-stats tm-board-stats">
      <span v-for="total in totals" :key="total.label">
        <small>{{ total.label }}</small>
        <strong>{{ total.value }}</strong>
        <em>{{ total.change }}</em>
      </span>
    </div>
    <div class="tm-board-list">
      <span class="mk-mock-label">Leads by member</span>
      <span v-for="(member, index) in members" :key="member.name" class="tm-board-row">
        <span class="tm-board-rank">{{ index + 1 }}</span>
        <span class="mk-avatar" :class="`is-tone-${index % 4}`">{{ member.initials }}</span>
        <span class="tm-board-name">{{ member.name }}</span>
        <span class="tm-board-bar"
          ><i :style="{ width: `${Math.round((member.leads / max) * 100)}%` }"></i
        ></span>
        <strong>{{ member.leads }}</strong>
      </span>
    </div>
  </div>
</template>
