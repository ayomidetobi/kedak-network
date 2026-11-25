<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Select from 'primevue/select'
import CopyButton from '../../../components/CopyButton.vue'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useLeadCounts, useLeads } from '../../../queries/leads'
import { useProfiles } from '../../../queries/profiles'
import { errorMessage } from '../../../services/errors'
import { LEAD_STATUSES } from '../../../services/leads'
import type { LeadStatus } from '../../../types/network'
import { profileUrl } from '../../../utils/format'
import LeadRow from '../components/LeadRow.vue'
import ListPager from '../components/ListPager.vue'
import { useDebouncedRef, usePageSize } from '../composables/useListControls'

/** Leads: details visitors share through a profile's exchange form. */
const route = useRoute()
const router = useRouter()
const search = ref('')
const q = useDebouncedRef(search, 300)
const status = computed<LeadStatus | null>(() => {
  const value = route.query.status
  return LEAD_STATUSES.some((item) => item.value === value) ? (value as LeadStatus) : null
})
const profileId = ref<string>('all')
const page = ref(1)
const pageSize = usePageSize('leads')

const baseFilters = computed(() => ({
  q: q.value.trim() || undefined,
  profileId: profileId.value === 'all' ? undefined : profileId.value,
}))
const leads = useLeads(() => ({ ...baseFilters.value, status: status.value ?? undefined }))
const counts = useLeadCounts(baseFilters)
const profiles = useProfiles()
watch([baseFilters, status], () => (page.value = 1))

const list = computed(() => leads.data.value ?? [])
const shown = computed(() =>
  list.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value),
)
watch(list, () => {
  const pages = Math.max(1, Math.ceil(list.value.length / pageSize.value))
  if (page.value > pages) page.value = pages
})
const hasFilters = computed(() => Boolean(baseFilters.value.q || baseFilters.value.profileId))

const tabs = computed(() => [
  { value: null, label: 'All', count: counts.data.value?.all },
  ...LEAD_STATUSES.map((item) => ({ ...item, count: counts.data.value?.[item.value] })),
])
function setStatus(value: LeadStatus | null) {
  void router.replace({ query: { ...route.query, status: value ?? undefined } })
}

const profileOptions = computed(() => [
  { value: 'all', label: 'All profiles' },
  ...(profiles.data.value ?? []).map((profile) => ({
    value: profile.id,
    label: `${profile.label} (/@${profile.slug})`,
  })),
])
const profileLabels = computed(
  () => new Map((profiles.data.value ?? []).map((profile) => [profile.id, profile.label])),
)
const primary = computed(
  () =>
    profiles.data.value?.find((profile) => profile.isPrimary) ?? profiles.data.value?.[0] ?? null,
)

function clearFilters() {
  search.value = ''
  profileId.value = 'all'
}
</script>

<template>
  <main class="journey-main ops-main connect-page conn-module">
    <PageHeader
      eyebrow="KEDAK CONNECT / LEADS"
      title="Leads."
      intro="People who shared their details from your profile. Follow up, then save them to contacts."
    />

    <NoticePanel
      v-if="leads.error.value"
      title="Your leads couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(leads.error.value) }}
    </NoticePanel>

    <div class="order-layout conn-leads-layout">
      <div class="order-primary">
        <section class="info-card ops-panel conn-list-card" aria-labelledby="leads-title">
          <h2 id="leads-title" class="visually-hidden">Lead inbox</h2>
          <div class="ops-tabs conn-tabs" role="tablist" aria-label="Lead status">
            <button
              v-for="tab in tabs"
              :key="tab.label"
              type="button"
              role="tab"
              class="ops-tab"
              :class="{ 'is-active': status === tab.value }"
              :aria-selected="status === tab.value"
              @click="setStatus(tab.value)"
            >
              {{ tab.label }}
              <span class="conn-tab-count">
                <SkeletonText v-if="counts.isPending.value" width="1.2ch" />
                <template v-else>{{ tab.count ?? 0 }}</template>
              </span>
            </button>
          </div>

          <div class="conn-toolbar">
            <label class="ops-search conn-search">
              <i class="pi pi-search" aria-hidden="true"></i>
              <span class="visually-hidden">Search leads</span>
              <input v-model="search" type="search" placeholder="Search name, email, company…" />
            </label>
            <Select
              v-model="profileId"
              :options="profileOptions"
              option-label="label"
              option-value="value"
              class="kedak-select conn-toolbar-select"
              aria-label="Filter by profile"
            />
          </div>

          <ul class="conn-lead-list" :aria-busy="leads.isPending.value || undefined">
            <SkeletonRows v-if="leads.isPending.value" :rows="5" label="Loading leads">
              <LeadRow loading />
            </SkeletonRows>
            <LeadRow
              v-for="lead in shown"
              v-else
              :key="lead.id"
              :lead="lead"
              :profile-label="
                (profiles.data.value?.length ?? 0) > 1 ? profileLabels.get(lead.profileId) : ''
              "
            />
          </ul>
          <EmptyState
            v-if="!leads.isPending.value && !list.length && (hasFilters || status)"
            icon="pi pi-search"
            title="No leads here"
            :text="hasFilters ? 'Try another search or profile.' : 'No leads with this status yet.'"
          >
            <button v-if="hasFilters" type="button" class="conn-link-button" @click="clearFilters">
              Clear filters
            </button>
          </EmptyState>
          <EmptyState
            v-else-if="!leads.isPending.value && !list.length && !leads.error.value"
            icon="pi pi-inbox"
            title="No leads yet"
            text="When someone taps your card and shares their details, they land here."
          >
            <TextLink :to="{ name: 'share' }">Share your profile</TextLink>
          </EmptyState>
          <ListPager
            v-if="list.length > 10"
            v-model:page="page"
            v-model:page-size="pageSize"
            :total="list.length"
            noun="leads"
            id-prefix="leads-pager"
          />
        </section>
      </div>

      <aside class="order-secondary">
        <section class="info-card ops-panel" aria-labelledby="exchange-title">
          <h2 id="exchange-title">Your exchange form</h2>
          <p class="conn-panel-copy">
            Visitors to your public profile can leave their name, email and a message. Each one
            becomes a lead here, and you get their details even if they never save yours.
          </p>
          <p class="connect-profile-url">
            <SkeletonText v-if="profiles.isPending.value" width="12rem" />
            <template v-else-if="primary">{{ profileUrl(primary.slug) }}</template>
          </p>
          <p v-if="primary" class="conn-panel-copy">
            <span class="settings-badge" :class="primary.leadCapture.enabled ? 'is-ok' : 'is-warn'">
              {{ primary.leadCapture.enabled ? 'Form on' : 'Form off' }}
            </span>
          </p>
          <div v-if="primary" class="connect-inline-actions">
            <Button
              as="router-link"
              :to="{
                name: 'profile-edit',
                params: { id: primary.id },
                query: { tab: 'lead-capture' },
              }"
              class="kedak-action conn-auto-button"
              icon="pi pi-sliders-h"
              label="Configure form"
            />
            <CopyButton :text="profileUrl(primary.slug)" label="Copy link" compact />
          </div>
        </section>
      </aside>
    </div>
  </main>
</template>
