<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PendingIntegration from '../../../components/PendingIntegration.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import {
  useConnectIntegration,
  useIntegration,
  useSaveIntegrationConfig,
  useTestIntegration,
} from '../../../queries/integrations'
import { exportContactsCsv } from '../../../services/contacts'
import { errorMessage, isPending, type PendingIntegrationError } from '../../../services/errors'
import { downloadFile } from '../../../utils/clipboard'
import { formatDateTime } from '../../../utils/format'
import IntegrationConfigForm from '../components/IntegrationConfigForm.vue'
import IntegrationStatus from '../components/IntegrationStatus.vue'

/** One integration: what it does, settings (saved locally), connect and test (need the API). */
const route = useRoute()
const toast = useToast()
const id = computed(() => String(route.params.id))
const integration = useIntegration(id)
const save = useSaveIntegrationConfig()
const connect = useConnectIntegration()
const test = useTestIntegration()

const data = computed(() => integration.data.value ?? null)
const loading = computed(() => integration.isPending.value)
const saveError = ref<unknown>(null)
const actionError = ref<unknown>(null)
const pending = ref<PendingIntegrationError | null>(null)
const STATUS_LABELS: Record<string, string> = {
  connected: 'Connected',
  'not-connected': 'Not connected',
  planned: 'Planned',
  error: 'Needs attention',
}

async function saveConfig(config: Record<string, string | boolean>) {
  saveError.value = null
  try {
    await save.mutateAsync({ id: id.value, config })
    toast.add({ severity: 'success', summary: 'Settings saved', life: 2400 })
  } catch (error) {
    saveError.value = error
  }
}

async function run(action: 'connect' | 'test') {
  actionError.value = null
  pending.value = null
  try {
    if (action === 'test') {
      const result = await test.mutateAsync(id.value)
      toast.add({ severity: 'success', summary: result.message, life: 2400 })
    } else {
      await connect.mutateAsync(id.value)
    }
  } catch (error) {
    if (isPending(error)) pending.value = error
    else actionError.value = error
  }
}

const exporting = ref(false)
async function exportAll() {
  exporting.value = true
  try {
    const result = await exportContactsCsv({})
    downloadFile(result.filename, result.csv, 'text/csv;charset=utf-8')
    toast.add({ severity: 'success', summary: `Exported ${result.count} contacts`, life: 2400 })
  } catch (error) {
    actionError.value = error
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <main class="journey-main ops-main connect-page conn-module">
    <TextLink :to="{ name: 'integrations' }" direction="back" class="conn-back"
      >All integrations</TextLink
    >

    <NoticePanel
      v-if="integration.error.value"
      title="This integration couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(integration.error.value) }}
      <template #actions
        ><TextLink :to="{ name: 'integrations' }">All integrations</TextLink></template
      >
    </NoticePanel>

    <template v-else>
      <header class="order-header connect-page-header conn-person-header">
        <span class="icon-tile conn-integration-hero-icon" aria-hidden="true"
          ><i :class="data?.icon ?? 'pi pi-link'"></i
        ></span>
        <div class="conn-person-title">
          <p class="eyebrow">KEDAK CONNECT / INTEGRATIONS</p>
          <h1 class="page-title">
            <SkeletonText v-if="loading" width="10rem" />
            <template v-else>{{ data?.name }}.</template>
          </h1>
          <p class="intro-copy">
            <SkeletonText v-if="loading" width="16rem" />
            <template v-else>{{ data?.description }}</template>
          </p>
        </div>
        <IntegrationStatus :integration="data" :loading="loading" />
      </header>

      <PendingIntegration
        v-if="pending"
        :feature="pending.feature"
        :doc="data?.doc"
        class="conn-gap-bottom"
      >
        {{ pending.message }} Nothing was sent, and the status stays “not connected”.
      </PendingIntegration>

      <div class="order-layout conn-detail-layout">
        <div class="order-primary">
          <section class="info-card ops-panel" aria-labelledby="integration-does-title">
            <h2 id="integration-does-title">What it does</h2>
            <ul class="conn-feature-list">
              <SkeletonRows v-if="loading" :rows="3" label="Loading details">
                <li>
                  <i class="pi pi-check" aria-hidden="true"></i><SkeletonText width="14rem" />
                </li>
              </SkeletonRows>
              <li v-for="feature in data?.features ?? []" v-else :key="feature">
                <i class="pi pi-check" aria-hidden="true"></i><span>{{ feature }}</span>
              </li>
            </ul>
            <p v-if="data?.plannedNote" class="settings-note">
              <i class="pi pi-clock" aria-hidden="true"></i><span>{{ data.plannedNote }}</span>
            </p>
          </section>

          <section
            v-if="loading || data?.fields.length"
            class="info-card ops-panel"
            aria-labelledby="integration-settings-title"
          >
            <div class="connect-card-head">
              <h2 id="integration-settings-title">Settings</h2>
              <small v-if="data?.savedAt" class="conn-muted"
                >Saved {{ formatDateTime(data.savedAt) }}</small
              >
            </div>
            <SkeletonRows v-if="loading" :rows="2" label="Loading settings">
              <div class="conn-skeleton-field"><SkeletonText width="100%" /></div>
            </SkeletonRows>
            <IntegrationConfigForm
              v-else-if="data"
              :integration="data"
              :saving="save.isPending.value"
              :error="saveError"
              :disabled="data.status === 'planned'"
              @save="saveConfig"
            />
          </section>
        </div>

        <aside class="order-secondary">
          <section class="info-card ops-panel" aria-labelledby="integration-connect-title">
            <h2 id="integration-connect-title">
              {{ data?.worksOffline ? 'Export' : 'Connection' }}
            </h2>
            <dl class="conn-facts is-stacked">
              <div>
                <dt>How it connects</dt>
                <dd>
                  <SkeletonText v-if="loading" width="10rem" /><template v-else>{{
                    data?.authMethod
                  }}</template>
                </dd>
              </div>
              <div v-if="!data?.worksOffline">
                <dt>Status</dt>
                <dd>
                  <SkeletonText v-if="loading" width="6rem" /><template v-else>{{
                    STATUS_LABELS[data?.status ?? 'not-connected']
                  }}</template>
                </dd>
              </div>
            </dl>
            <template v-if="data?.worksOffline">
              <div class="connect-inline-actions">
                <Button
                  class="kedak-action conn-auto-button"
                  icon="pi pi-download"
                  label="Download all contacts"
                  :loading="exporting"
                  @click="exportAll"
                />
                <TextLink :to="{ name: 'contacts' }">Filter, then export</TextLink>
              </div>
            </template>
            <template v-else-if="data">
              <div class="conn-row-actions">
                <Button
                  class="kedak-action conn-auto-button"
                  icon="pi pi-link"
                  :label="`Connect ${data.name}`"
                  :loading="connect.isPending.value"
                  @click="run('connect')"
                />
                <ActionButton
                  v-if="data.status !== 'planned'"
                  kind="edit"
                  icon="pi pi-send"
                  label="Send test"
                  :loading="test.isPending.value"
                  @click="run('test')"
                />
              </div>
            </template>
            <p v-if="actionError" class="upload-error" role="alert">
              <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
              {{ errorMessage(actionError) }}
            </p>
          </section>
        </aside>
      </div>
    </template>
  </main>
</template>
