<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import TextLink from '../components/TextLink.vue'
import IntegrationCard from '../marketing/components/IntegrationCard.vue'
import MarketingCta from '../marketing/components/MarketingCta.vue'
import SectionHeading from '../marketing/components/SectionHeading.vue'
import {
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  INTEGRATIONS,
  type IntegrationCategory,
} from '../marketing/integrations'

/** Public integrations page. Cards come from marketing/integrations.ts (shared with the landing). */
const filter = ref<IntegrationCategory | 'all'>('all')

const filters = computed(() => [
  { key: 'all' as const, label: 'All', count: INTEGRATIONS.length },
  ...CATEGORY_ORDER.map((key) => ({
    key,
    label: CATEGORY_LABELS[key],
    count: INTEGRATIONS.filter((item) => item.category === key).length,
  })),
])

const visible = computed(() =>
  filter.value === 'all'
    ? INTEGRATIONS
    : INTEGRATIONS.filter((item) => item.category === filter.value),
)

const steps = [
  {
    icon: 'pi pi-link',
    title: 'Connect once',
    text: 'Sign in to the app from your Kedak workspace. No code, no copying API keys around.',
  },
  {
    icon: 'pi pi-sync',
    title: 'Sync automatically',
    text: 'New leads and contacts are sent as they arrive, from your card, QR code or profile.',
  },
  {
    icon: 'pi pi-sliders-h',
    title: 'Choose what goes where',
    text: 'Pick which fields, tags and notes to send, and whether contacts, leads or both sync.',
  },
  {
    icon: 'pi pi-code',
    title: 'Build your own',
    text: 'Webhooks deliver signed events to any URL, for in-house tools and custom workflows.',
  },
]

const REQUEST_URL = `mailto:support@kedak.site?subject=${encodeURIComponent('Integration request')}`
</script>

<template>
  <main class="mk-page mk-integrations-page">
    <header class="mk-page-header">
      <p class="eyebrow">KEDAK CONNECT / INTEGRATIONS</p>
      <h1 class="mk-page-title">Integrations.</h1>
      <p class="mk-hero-intro">
        Keep the people you meet flowing into the tools you already use: your CRM, your address
        book, your automations and your wallet. Connect once and Kedak does the rest.
      </p>
      <p class="mk-honest-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        Kedak Connect is in preview. Integrations marked “Coming soon” switch on with the full
        launch; the ones marked “Available” work today.
      </p>
    </header>

    <section class="mk-section is-tight" aria-labelledby="directory-title">
      <h2 id="directory-title" class="sr-only">All integrations</h2>
      <div class="mk-chips" role="group" aria-label="Filter by category">
        <button
          v-for="item in filters"
          :key="item.key"
          type="button"
          class="mk-chip"
          :class="{ 'is-active': filter === item.key }"
          :aria-pressed="filter === item.key"
          @click="filter = item.key"
        >
          {{ item.label }}
          <span class="mk-chip-count">{{ item.count }}</span>
        </button>
      </div>
      <p class="sr-only" aria-live="polite">{{ visible.length }} integrations shown</p>
      <div class="mk-integration-grid is-page">
        <IntegrationCard v-for="item in visible" :key="item.id" :item="item" detailed />
      </div>
    </section>

    <section class="mk-section" aria-labelledby="how-integrations-title">
      <SectionHeading
        id="how-integrations-title"
        eyebrow="HOW IT WORKS"
        title="Set it up once. Forget about it."
        intro="Integrations run in the background, so a handshake at an event becomes a record in your CRM before you’re back at your desk."
        center
      />
      <ol class="mk-explainer">
        <li v-for="(step, index) in steps" :key="step.title">
          <span class="mk-icon-tile" aria-hidden="true"><i :class="step.icon"></i></span>
          <span class="mk-step-number">Step {{ index + 1 }}</span>
          <h3>{{ step.title }}</h3>
          <p>{{ step.text }}</p>
        </li>
      </ol>
    </section>

    <section class="mk-section mk-dev" aria-labelledby="dev-title">
      <div class="mk-dev-copy">
        <p class="eyebrow mk-eyebrow is-accent">FOR DEVELOPERS</p>
        <h2 id="dev-title" class="mk-title">Build on an open contract.</h2>
        <p class="mk-intro">
          The Kedak Connect API is described in an OpenAPI 3.1 contract: profiles, contacts, leads,
          tags and webhooks. Read it now and plan your integration ahead of launch.
        </p>
        <ul class="mk-checks">
          <li>
            <i class="pi pi-check" aria-hidden="true"></i>
            <span>Webhook events: lead.created, contact.created, contact.updated</span>
          </li>
          <li>
            <i class="pi pi-check" aria-hidden="true"></i>
            <span>Signed payloads so you can verify every request</span>
          </li>
          <li>
            <i class="pi pi-check" aria-hidden="true"></i>
            <span>Team permissions respected on every endpoint</span>
          </li>
        </ul>
        <div class="mk-actions">
          <Button
            as="a"
            href="/api-docs/"
            class="kedak-action mk-cta-button"
            label="Read the API reference"
          />
          <TextLink :to="{ name: 'help' }">Webhooks in the help center</TextLink>
        </div>
      </div>
      <div class="mk-code" aria-hidden="true">
        <div class="mk-code-bar">
          <span class="mk-mock-dots"><i></i><i></i><i></i></span>
          <span>POST /your-endpoint</span>
        </div>
        <pre><code><span class="c">// Example lead.created event</span>
{
  <span class="k">"type"</span>: <span class="s">"lead.created"</span>,
  <span class="k">"data"</span>: {
    <span class="k">"name"</span>: <span class="s">"Ana Pereira"</span>,
    <span class="k">"email"</span>: <span class="s">"ana@lumen.studio"</span>,
    <span class="k">"company"</span>: <span class="s">"Lumen Studio"</span>,
    <span class="k">"source"</span>: <span class="s">"nfc-card"</span>,
    <span class="k">"tags"</span>: [<span class="s">"Web Summit"</span>]
  }
}</code></pre>
      </div>
    </section>

    <section class="mk-section mk-request" aria-labelledby="request-title">
      <span class="mk-icon-tile" aria-hidden="true"><i class="pi pi-th-large"></i></span>
      <div class="mk-request-copy">
        <h2 id="request-title">Need another app?</h2>
        <p>Tell us which tool your team relies on. Requests help decide what we build next.</p>
      </div>
      <div class="mk-actions">
        <Button
          as="a"
          :href="REQUEST_URL"
          class="kedak-action mk-cta-button"
          label="Request an integration"
        />
        <TextLink :to="{ name: 'help' }">Browse the help center</TextLink>
      </div>
    </section>

    <MarketingCta />
  </main>
</template>
