<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import Select from 'primevue/select'
import { useToast } from 'primevue/usetoast'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import {
  useExportTeamContacts,
  useReassignTeamContact,
  useSetTeamContactShared,
  useTeamContacts,
  useTeamMembers,
} from '../../../queries/team'
import { errorMessage } from '../../../services/errors'
import type { TeamContact } from '../../../services/team'
import type { ContactSource } from '../../../types/network'
import { downloadFile } from '../../../utils/clipboard'
import { confirmAction } from '../../../utils/format'
import LockedNote from '../components/LockedNote.vue'
import TeamContactRow from '../components/TeamContactRow.vue'
import TeamGate from '../components/TeamGate.vue'
import TeamPager from '../components/TeamPager.vue'
import TextButton from '../components/TextButton.vue'
import { SOURCE_LABELS } from '../meta'
import { useDebounced, useTeamAccess } from '../useTeamAccess'

/** Contacts collected by anyone on the team: search, filters, owners, sharing and CSV export. */
const route = useRoute()
const toast = useToast()
const { me, hasTeam, can } = useTeamAccess()
const members = useTeamMembers({})

const PAGE_SIZE_KEY = 'kedak-team-page-size'
function savedSize(): number {
  try {
    const value = Number(localStorage.getItem(PAGE_SIZE_KEY))
    return [10, 20, 50].includes(value) ? value : 10
  } catch {
    return 10
  }
}

const search = ref('')
const q = useDebounced(search)
const ownerId = ref<string | null>(typeof route.query.owner === 'string' ? route.query.owner : null)
const source = ref<ContactSource | null>(null)
const page = ref(1)
const pageSize = ref(savedSize())
watch([q, ownerId, source, pageSize], () => (page.value = 1))
watch(pageSize, (size) => {
  try {
    localStorage.setItem(PAGE_SIZE_KEY, String(size))
  } catch {
    // Storage blocked: the size lasts for this visit only.
  }
})

const filters = computed(() => ({
  q: q.value,
  ownerId: ownerId.value,
  source: source.value,
  page: page.value,
  pageSize: pageSize.value,
}))
const contacts = useTeamContacts(filters, hasTeam)
const rows = computed(() => contacts.data.value?.data ?? [])
const total = computed(() => contacts.data.value?.total ?? 0)

const names = computed(
  () => new Map((members.data.value ?? []).map((member) => [member.id, member.fullName])),
)
const ownerFilterOptions = computed(() => [
  { value: null, label: 'All owners' },
  ...(members.data.value ?? [])
    .filter((member) => member.status !== 'invited')
    .map((member) => ({ value: member.id, label: member.fullName })),
])
const reassignOptions = computed(() =>
  (members.data.value ?? [])
    .filter((member) => member.status !== 'invited')
    .map((member) => ({
      value: member.id,
      label: member.status === 'active' ? member.fullName : member.fullName + ' (suspended)',
      disabled: member.status !== 'active',
    })),
)
const sourceOptions = [
  { value: null, label: 'All sources' },
  ...(Object.keys(SOURCE_LABELS) as ContactSource[]).map((value) => ({
    value,
    label: SOURCE_LABELS[value],
  })),
]

const reassign = useReassignTeamContact()
const share = useSetTeamContactShared()
const busyId = ref<string | null>(null)

async function reassignContact(contact: TeamContact, nextOwner: string) {
  if (nextOwner === contact.ownerId) return
  const name = names.value.get(nextOwner) ?? 'this member'
  if (
    !confirmAction(`Make ${name} the owner of ${contact.fullName}? They’ll follow up from now on.`)
  )
    return
  busyId.value = contact.id
  const updated = await reassign
    .mutateAsync({ id: contact.id, ownerId: nextOwner })
    .catch(() => null)
  busyId.value = null
  if (updated)
    toast.add({
      severity: 'success',
      summary: `${contact.fullName} now belongs to ${name}`,
      life: 2400,
    })
}

async function shareContact(contact: TeamContact, shared: boolean) {
  busyId.value = contact.id
  const updated = await share.mutateAsync({ id: contact.id, shared }).catch(() => null)
  busyId.value = null
  if (updated) {
    toast.add({
      severity: 'success',
      summary: shared ? 'Shared with the team' : 'Now private to its owner',
      life: 2400,
    })
  }
}

const exporter = useExportTeamContacts()
async function exportCsv() {
  const csv = await exporter
    .mutateAsync({ q: q.value, ownerId: ownerId.value, source: source.value })
    .catch(() => null)
  if (csv === null) return
  downloadFile(`team-contacts-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv')
  toast.add({ severity: 'success', summary: 'CSV downloaded', life: 2400 })
}

const actionError = computed(
  () => reassign.error.value ?? share.error.value ?? exporter.error.value,
)
const filtered = computed(() => Boolean(q.value || ownerId.value || source.value))
function clearFilters() {
  search.value = ''
  ownerId.value = null
  source.value = null
}
</script>

<template>
  <main class="journey-main ops-main connect-page team-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / TEAM / CONTACTS"
      title="Team contacts."
      intro="Everyone your team has met, who owns each relationship, and what’s shared."
    >
      <template v-if="hasTeam && can('contacts.export')" #actions>
        <Button
          class="kedak-outline-action"
          severity="secondary"
          outlined
          icon="pi pi-download"
          label="Export CSV"
          :loading="exporter.isPending.value"
          @click="exportCsv"
        />
      </template>
    </PageHeader>

    <TeamGate>
      <section class="info-card ops-panel" aria-labelledby="team-contacts-title">
        <div class="ops-queue-head people-head team-list-head">
          <h2 id="team-contacts-title">Contacts</h2>
          <label class="ops-search">
            <i class="pi pi-search" aria-hidden="true"></i>
            <span class="visually-hidden">Search contacts</span>
            <input v-model="search" type="search" placeholder="Search name, email or company" />
          </label>
        </div>
        <div class="team-filters">
          <Select
            v-model="ownerId"
            :options="ownerFilterOptions"
            option-label="label"
            option-value="value"
            class="kedak-select"
            aria-label="Filter by owner"
            placeholder="All owners"
          />
          <Select
            v-model="source"
            :options="sourceOptions"
            option-label="label"
            option-value="value"
            class="kedak-select"
            aria-label="Filter by source"
            placeholder="All sources"
          />
        </div>

        <p v-if="actionError" class="upload-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i>{{ errorMessage(actionError) }}
        </p>

        <NoticePanel
          v-if="contacts.error.value"
          title="Contacts couldn’t load."
          tone="warning"
          icon="pi pi-exclamation-triangle"
        >
          {{ errorMessage(contacts.error.value) }}
        </NoticePanel>
        <div v-else class="team-table team-contacts-table" role="list" aria-label="Team contacts">
          <div class="team-table-head team-contact-row" aria-hidden="true">
            <span>Contact</span>
            <span>Owner</span>
            <span>Source</span>
            <span>Visibility</span>
            <span>Added</span>
          </div>
          <SkeletonRows
            v-if="contacts.isPending.value"
            :rows="pageSize > 10 ? 10 : pageSize"
            label="Loading contacts"
          >
            <TeamContactRow loading />
          </SkeletonRows>
          <EmptyState
            v-else-if="!rows.length"
            icon="pi pi-address-book"
            :title="filtered ? 'No contacts match' : 'No team contacts yet'"
            :text="
              filtered
                ? 'Try another search or filter.'
                : 'Contacts your members collect through exchanges, lead forms and card scans appear here.'
            "
          >
            <TextButton v-if="filtered" @click="clearFilters">Clear filters</TextButton>
          </EmptyState>
          <template v-else>
            <TeamContactRow
              v-for="contact in rows"
              :key="contact.id"
              role="listitem"
              :contact="contact"
              :owner-name="names.get(contact.ownerId ?? '')"
              :owner-options="reassignOptions"
              :can-reassign="can('contacts.view-all')"
              :can-share="can('contacts.view-all') || contact.ownerId === me?.id"
              :busy="busyId === contact.id"
              @reassign="(owner: string) => reassignContact(contact, owner)"
              @share="(shared: boolean) => shareContact(contact, shared)"
            />
          </template>
        </div>

        <TeamPager
          v-if="total > 0"
          v-model:page="page"
          v-model:page-size="pageSize"
          :total="total"
          label="contacts"
        />

        <LockedNote v-if="!can('contacts.view-all') && hasTeam">
          You see your own contacts and the ones teammates share. Admins and managers see everything
          and can reassign owners.
        </LockedNote>
        <LockedNote v-if="!can('contacts.export') && hasTeam"
          >Only admins and owners can export contacts.</LockedNote
        >
      </section>
    </TeamGate>
  </main>
</template>
