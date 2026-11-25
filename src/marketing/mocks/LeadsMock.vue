<script setup lang="ts">
/** Decorative: the exchange form a visitor fills in, and the contact list it lands in. */
const contacts = [
  { initials: 'AP', name: 'Ana Pereira', meta: 'Lumen Studio · Today', tag: 'Web Summit' },
  { initials: 'JM', name: 'James Moore', meta: 'Northwind · Yesterday', tag: 'Partner' },
  { initials: 'LK', name: 'Lea Kraus', meta: 'Brightline · 3 days ago', tag: 'Follow up' },
]
</script>

<template>
  <div class="mk-mock-stack mk-leads" aria-hidden="true">
    <div class="mk-mock mk-leads-list">
      <div class="mk-mock-bar">
        <span class="mk-mock-title">Contacts</span>
        <span class="mk-mock-search"><i class="pi pi-search"></i> Search</span>
      </div>
      <div v-for="(contact, index) in contacts" :key="contact.name" class="mk-contact-row">
        <span class="mk-avatar" :class="`is-tone-${index}`">{{ contact.initials }}</span>
        <span class="mk-contact-copy">
          <strong>{{ contact.name }}</strong>
          <small>{{ contact.meta }}</small>
        </span>
        <span class="mk-tag">{{ contact.tag }}</span>
      </div>
      <div class="mk-note">
        <i class="pi pi-pencil"></i>
        <span>Met at the Lisbon stand. Wants a demo for 12 people in March.</span>
      </div>
    </div>
    <div class="mk-mock mk-exchange">
      <strong class="mk-exchange-title">Share your details with Sam</strong>
      <span class="mk-field"><small>Name</small>Ana Pereira</span>
      <span class="mk-field"><small>Email</small>ana@lumen.studio</span>
      <span class="mk-field"><small>Company</small>Lumen Studio</span>
      <span class="mk-exchange-button">Send my details</span>
    </div>
  </div>
</template>
