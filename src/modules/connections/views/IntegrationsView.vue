<script setup lang="ts">
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import { useIntegrations } from '../../../queries/integrations'
import { errorMessage } from '../../../services/errors'
import IntegrationCard from '../components/IntegrationCard.vue'

/** Integrations: CRMs, address books, Zapier, webhooks and CSV export. */
const integrations = useIntegrations()
</script>

<template>
  <main class="journey-main ops-main connect-page conn-module">
    <PageHeader
      eyebrow="KEDAK CONNECT / INTEGRATIONS"
      title="Integrations."
      intro="Send new contacts and leads to the tools you already use."
    />

    <NoticePanel
      v-if="integrations.error.value"
      title="Integrations couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(integrations.error.value) }}
    </NoticePanel>

    <NoticePanel
      title="Connections arrive with the API"
      icon="pi pi-info-circle"
      class="conn-gap-bottom"
    >
      You can explore and save settings now. Connecting an account needs the Kedak Connect API, so
      nothing is sent anywhere yet. CSV export already works.
    </NoticePanel>

    <section class="conn-integration-grid" aria-label="Integrations">
      <template v-if="integrations.isPending.value">
        <IntegrationCard v-for="index in 6" :key="index" loading />
      </template>
      <IntegrationCard
        v-for="integration in integrations.data.value ?? []"
        v-else
        :key="integration.id"
        :integration="integration"
      />
    </section>
  </main>
</template>
