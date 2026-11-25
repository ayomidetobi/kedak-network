<script setup lang="ts">
import Button from 'primevue/button'
import TextLink from '../../../components/TextLink.vue'
import { SUPPORT_EMAIL } from '../content'

/** Closing support band, in the style of the marketing call to action. */
withDefaults(defineProps<{ title?: string; text?: string }>(), {
  title: 'Still need help?',
  text: 'Tell us what you were trying to do and we will help. We reply by email.',
})

/** The shop sells and delivers the Kedak card; its help covers orders. */
const SHOP_URL = 'https://kedak-card.netlify.app'
</script>

<template>
  <section class="help-support" aria-labelledby="help-support-title">
    <span class="help-support-icon" aria-hidden="true"><i class="pi pi-comments"></i></span>
    <h2 id="help-support-title" class="mk-title">{{ title }}</h2>
    <p class="mk-intro">{{ text }}</p>
    <div class="mk-actions is-center">
      <Button
        as="a"
        class="kedak-action mk-cta-button"
        :href="`mailto:${SUPPORT_EMAIL}`"
        icon="pi pi-envelope"
        label="Email support"
      />
      <TextLink :to="{ name: 'integrations-overview' }">Browse integrations</TextLink>
    </div>
    <ul class="help-support-links">
      <li>
        <i class="pi pi-at" aria-hidden="true"></i>
        <span
          >Write to <a :href="`mailto:${SUPPORT_EMAIL}`">{{ SUPPORT_EMAIL }}</a></span
        >
      </li>
      <li>
        <i class="pi pi-code" aria-hidden="true"></i>
        <span>Building on Kedak? <a href="/api-docs/">Read the API docs</a></span>
      </li>
      <li>
        <i class="pi pi-credit-card" aria-hidden="true"></i>
        <span
          >Ordering a card?
          <a :href="SHOP_URL" target="_blank" rel="noopener">Visit the Kedak shop</a></span
        >
      </li>
    </ul>
  </section>
</template>
