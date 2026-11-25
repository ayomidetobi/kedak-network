<script setup lang="ts">
/** Decorative: the team's smart cards with who holds each, one reported lost, and the redirect. */
const cards = [
  { serial: '4F2A', finish: 'is-black', holder: 'Daniel Okafor', status: 'Active', tone: 'ok' },
  { serial: '9C71', finish: 'is-steel', holder: 'Inês Costa', status: 'Active', tone: 'ok' },
  { serial: '2B08', finish: 'is-gold', holder: 'Not assigned', status: 'Unassigned', tone: 'off' },
  { serial: '7D3E', finish: 'is-black', holder: 'Tom Becker', status: 'Lost', tone: 'warn' },
]
</script>

<template>
  <div class="mk-mock-stack tm-fleet" aria-hidden="true">
    <div class="mk-mock tm-fleet-list">
      <div class="mk-mock-bar">
        <span class="mk-mock-title">Team cards</span>
        <span class="tm-muted">4 cards</span>
      </div>
      <div v-for="card in cards" :key="card.serial" class="tm-fleet-row">
        <span class="tm-fleet-chip" :class="card.finish"><i class="pi pi-wifi"></i></span>
        <span class="tm-fleet-copy">
          <strong>Card ·· {{ card.serial }}</strong>
          <small>{{ card.holder }}</small>
        </span>
        <span class="tm-status" :class="`is-${card.tone}`">{{ card.status }}</span>
      </div>
    </div>
    <div class="mk-mock tm-redirect">
      <span class="mk-mock-label">Card URL</span>
      <span class="tm-redirect-line">
        <code>kedak.site/c/4F2A</code>
        <i class="pi pi-arrow-right"></i>
        <code class="is-accent">@daniel-okafor</code>
      </span>
      <small>Reassign the card and the same URL opens the new holder’s profile.</small>
    </div>
  </div>
</template>
