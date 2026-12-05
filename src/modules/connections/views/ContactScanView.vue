<script setup lang="ts">
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import CardScanner from '../components/CardScanner.vue'

/** Scan a card, badge or QR code into a new contact (contacts/scan). See CardScanner. */
</script>

<template>
  <main class="journey-main ops-main connect-page conn-module">
    <TextLink :to="{ name: 'contacts' }" direction="back" class="conn-back">All contacts</TextLink>
    <PageHeader
      eyebrow="KEDAK CONNECT / CONTACTS / SCAN"
      title="Scan a card."
      intro="Take a photo of a business card, event badge or QR code. We fill in the details; you check them and save."
    />
    <CardScanner />
  </main>
</template>
