<script setup lang="ts">
/** Decorative: shared team contacts with the member who met them, and a reassignment in progress. */
const contacts = [
  {
    initials: 'AP',
    name: 'Ana Pereira',
    company: 'Lumen Studio',
    owner: 'DO',
    source: 'Card scan',
    open: true,
  },
  {
    initials: 'JM',
    name: 'James Moore',
    company: 'Northwind',
    owner: 'MS',
    source: 'Lead form',
    open: false,
  },
  {
    initials: 'RV',
    name: 'Rita Vaz',
    company: 'Atlas Freight',
    owner: 'IC',
    source: 'Exchange',
    open: false,
  },
]
</script>

<template>
  <div class="mk-mock tm-contacts" aria-hidden="true">
    <div class="mk-mock-bar">
      <span class="mk-mock-title">Team contacts</span>
      <span class="tm-contacts-tools">
        <span class="mk-mock-search"><i class="pi pi-search"></i> Search</span>
      </span>
    </div>
    <div class="tm-contacts-head">
      <span>Contact</span>
      <span>Met by</span>
      <span>Source</span>
    </div>
    <template v-for="(contact, index) in contacts" :key="contact.name">
      <div class="tm-contacts-row" :class="{ 'is-open': contact.open }">
        <span class="tm-contacts-person">
          <span class="mk-avatar" :class="`is-tone-${(index + 1) % 4}`">{{
            contact.initials
          }}</span>
          <span>
            <strong>{{ contact.name }}</strong>
            <small>{{ contact.company }}</small>
          </span>
        </span>
        <span class="tm-owner">{{ contact.owner }}</span>
        <span class="tm-contacts-source">{{ contact.source }}</span>
      </div>
      <div v-if="contact.open" class="tm-reassign">
        <span class="tm-reassign-field">
          <small>Owner</small>
          <span><span class="tm-owner is-small">MS</span> Marta Silva</span>
          <i class="pi pi-chevron-down"></i>
        </span>
        <span class="tm-reassign-shared">
          <span class="mk-toggle is-on"></span>
          <small>Shared with team</small>
        </span>
      </div>
    </template>
  </div>
</template>
