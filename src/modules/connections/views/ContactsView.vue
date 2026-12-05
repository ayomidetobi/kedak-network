<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Select from 'primevue/select'
import { useToast } from 'primevue/usetoast'
import ActionButton from '../../../components/ActionButton.vue'
import FeatureGate from '../../../features/FeatureGate.vue'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import TextLink from '../../../components/TextLink.vue'
import { useContactsPage, useDeleteContacts, useSetTags, useTags } from '../../../queries/contacts'
import {
  CONTACT_SOURCES,
  exportContactsCsv,
  type ContactFilters,
  type ContactSort,
} from '../../../services/contacts'
import { errorMessage } from '../../../services/errors'
import type { ContactSource, Tag } from '../../../types/network'
import { downloadFile } from '../../../utils/clipboard'
import { confirmAction } from '../../../utils/format'
import ContactRow from '../components/ContactRow.vue'
import CsvImportPanel from '../components/CsvImportPanel.vue'
import ListPager from '../components/ListPager.vue'
import TagChip from '../components/TagChip.vue'
import { useDebouncedRef, usePageSize } from '../composables/useListControls'

/** Contacts: search, filter, sort, select (bulk tags / delete), import and export. */
const route = useRoute()
const router = useRouter()
const toast = useToast()

const search = ref(typeof route.query.q === 'string' ? route.query.q : '')
const q = useDebouncedRef(search, 300)
const source = ref<ContactSource | 'all'>('all')
const favourites = ref(false)
const sort = ref<ContactSort>('recent')
const page = ref(1)
const pageSize = usePageSize('contacts')

/** Tag filter lives in the URL (?tag=a&tag=b), so other pages can link to it. */
const tagIds = computed<string[]>(() => {
  const value = route.query.tag
  return (Array.isArray(value) ? value : value ? [value] : []).filter(
    (id): id is string => typeof id === 'string',
  )
})

function toggleTagFilter(id: string) {
  const next = tagIds.value.includes(id)
    ? tagIds.value.filter((tagId) => tagId !== id)
    : [...tagIds.value, id]
  void router.replace({ query: { ...route.query, tag: next.length ? next : undefined } })
}

const filters = computed<ContactFilters>(() => ({
  q: q.value.trim() || undefined,
  tagIds: tagIds.value.length ? tagIds.value : undefined,
  source: source.value === 'all' ? undefined : source.value,
  favourites: favourites.value || undefined,
  sort: sort.value,
}))
const hasFilters = computed(() =>
  Boolean(filters.value.q || filters.value.tagIds || filters.value.source || favourites.value),
)
watch(
  () => JSON.stringify(filters.value),
  () => (page.value = 1),
)

const contacts = useContactsPage(() => ({
  ...filters.value,
  page: page.value,
  pageSize: pageSize.value,
}))
const tags = useTags()
const tagMap = computed(() => new Map((tags.data.value ?? []).map((tag) => [tag.id, tag])))
const rows = computed(() => contacts.data.value?.data ?? [])
const total = computed(() => contacts.data.value?.total ?? 0)
const pending = computed(() => contacts.isPending.value)
// The service clamps the page when a delete empties the last one.
watch(
  () => contacts.data.value?.page,
  (served) => {
    if (served && served !== page.value) page.value = served
  },
)

function clearFilters() {
  search.value = ''
  source.value = 'all'
  favourites.value = false
  void router.replace({ query: { ...route.query, tag: undefined } })
}

const sourceOptions = [
  { value: 'all', label: 'All sources' },
  ...CONTACT_SOURCES.map((item) => ({ value: item.value, label: item.label })),
]
const sortOptions: { value: ContactSort; label: string }[] = [
  { value: 'recent', label: 'Newest first' },
  { value: 'name', label: 'Name (A–Z)' },
  { value: 'company', label: 'Company (A–Z)' },
]

// --- Selection and bulk actions --------------------------------------------------------------

const selected = ref<string[]>([])
const pageIds = computed(() => rows.value.map((contact) => contact.id))
const allOnPage = computed(
  () => pageIds.value.length > 0 && pageIds.value.every((id) => selected.value.includes(id)),
)
const someOnPage = computed(() => pageIds.value.some((id) => selected.value.includes(id)))

function toggleRow(id: string) {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((item) => item !== id)
    : [...selected.value, id]
}

function togglePage() {
  selected.value = allOnPage.value
    ? selected.value.filter((id) => !pageIds.value.includes(id))
    : [...new Set([...selected.value, ...pageIds.value])]
}

const setTags = useSetTags()
const deleteContacts = useDeleteContacts()
const bulkTag = ref<string | null>(null)
const bulkError = ref<unknown>(null)

async function applyBulkTag(mode: 'add' | 'remove') {
  const tag: Tag | undefined = bulkTag.value ? tagMap.value.get(bulkTag.value) : undefined
  if (!tag) return
  bulkError.value = null
  const count = selected.value.length
  try {
    await setTags.mutateAsync({
      contactIds: selected.value,
      add: mode === 'add' ? [tag.id] : [],
      remove: mode === 'remove' ? [tag.id] : [],
    })
    toast.add({
      severity: 'success',
      summary:
        mode === 'add'
          ? `Tagged ${count} contact${count === 1 ? '' : 's'} “${tag.name}”`
          : `Removed “${tag.name}” from ${count} contact${count === 1 ? '' : 's'}`,
      life: 2400,
    })
    bulkTag.value = null
  } catch (error) {
    bulkError.value = error
  }
}

async function deleteSelected() {
  const count = selected.value.length
  if (
    !confirmAction(
      `Delete ${count} contact${count === 1 ? '' : 's'}? Their notes are deleted too. This can’t be undone.`,
    )
  ) {
    return
  }
  bulkError.value = null
  try {
    await deleteContacts.mutateAsync(selected.value)
    selected.value = []
    toast.add({
      severity: 'success',
      summary: `${count} contact${count === 1 ? '' : 's'} deleted`,
      life: 2400,
    })
  } catch (error) {
    bulkError.value = error
  }
}

// --- Import / export -------------------------------------------------------------------------

const importing = ref(route.query.import === '1')
const exporting = ref(false)

async function exportCsv() {
  exporting.value = true
  try {
    const result = await exportContactsCsv(filters.value)
    downloadFile(result.filename, result.csv, 'text/csv;charset=utf-8')
    toast.add({
      severity: 'success',
      summary: `Exported ${result.count} contact${result.count === 1 ? '' : 's'}`,
      life: 2400,
    })
  } catch (error) {
    toast.add({
      severity: 'error',
      summary: 'Export failed',
      detail: errorMessage(error),
      life: 4000,
    })
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <main class="journey-main ops-main connect-page conn-module">
    <PageHeader
      eyebrow="KEDAK CONNECT / CONTACTS"
      title="Contacts."
      intro="Everyone you’ve met through your card, profile and exchange form."
    >
      <template #actions>
        <Button
          as="router-link"
          :to="{ name: 'contact-new' }"
          class="kedak-action"
          icon="pi pi-user-plus"
          label="Add contact"
        />
        <TextLink :to="{ name: 'contact-scan' }">Scan a card</TextLink>
      </template>
    </PageHeader>

    <CsvImportPanel v-if="importing" class="conn-gap-bottom" @close="importing = false" />

    <NoticePanel
      v-if="contacts.error.value"
      title="Your contacts couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(contacts.error.value) }}
    </NoticePanel>

    <section class="info-card ops-panel conn-list-card" aria-labelledby="contacts-title">
      <div class="connect-card-head">
        <h2 id="contacts-title">All contacts</h2>
        <FeatureGate feature="connections.import-export" mode="inline">
          <div class="conn-row-actions">
            <ActionButton
              kind="edit"
              icon="pi pi-upload"
              label="Import CSV"
              compact
              :aria-expanded="importing"
              @click="importing = !importing"
            />
            <ActionButton
              kind="edit"
              icon="pi pi-download"
              label="Export CSV"
              compact
              :loading="exporting"
              :disabled="!total"
              @click="exportCsv"
            />
          </div>
        </FeatureGate>
      </div>

      <div class="conn-toolbar">
        <label class="ops-search conn-search">
          <i class="pi pi-search" aria-hidden="true"></i>
          <span class="visually-hidden">Search contacts</span>
          <input v-model="search" type="search" placeholder="Search name, email, company…" />
        </label>
        <Select
          v-model="source"
          :options="sourceOptions"
          option-label="label"
          option-value="value"
          class="kedak-select conn-toolbar-select"
          aria-label="Filter by source"
        />
        <Select
          v-model="sort"
          :options="sortOptions"
          option-label="label"
          option-value="value"
          class="kedak-select conn-toolbar-select"
          aria-label="Sort contacts"
        />
        <button
          type="button"
          class="conn-toggle"
          :class="{ 'is-active': favourites }"
          :aria-pressed="favourites"
          @click="favourites = !favourites"
        >
          <i :class="favourites ? 'pi pi-star-fill' : 'pi pi-star'" aria-hidden="true"></i>
          Favourites
        </button>
      </div>

      <div v-if="tags.isPending.value || (tags.data.value ?? []).length" class="conn-filter-tags">
        <span id="tag-filter-label" class="conn-filter-label">Tags</span>
        <div class="conn-tag-list" role="group" aria-labelledby="tag-filter-label">
          <template v-if="tags.isPending.value">
            <TagChip v-for="index in 4" :key="index" loading />
          </template>
          <TagChip
            v-for="tag in tags.data.value ?? []"
            v-else
            :key="tag.id"
            as="button"
            :name="tag.name"
            :colour="tag.colour"
            :pressed="tagIds.includes(tag.id)"
            @click="toggleTagFilter(tag.id)"
          />
        </div>
        <button v-if="hasFilters" type="button" class="conn-link-button" @click="clearFilters">
          Clear filters
        </button>
      </div>

      <div v-if="selected.length" class="conn-bulk-bar" role="region" aria-label="Bulk actions">
        <strong>{{ selected.length }} selected</strong>
        <Select
          v-model="bulkTag"
          :options="tags.data.value ?? []"
          option-label="name"
          option-value="id"
          placeholder="Choose a tag"
          class="kedak-select kedak-select--small conn-bulk-select"
          aria-label="Tag for selected contacts"
        />
        <ActionButton
          kind="edit"
          icon="pi pi-tag"
          label="Add tag"
          compact
          :disabled="!bulkTag"
          :loading="setTags.isPending.value"
          @click="applyBulkTag('add')"
        />
        <ActionButton
          kind="cancel"
          icon="pi pi-minus"
          label="Remove tag"
          compact
          :disabled="!bulkTag"
          @click="applyBulkTag('remove')"
        />
        <ActionButton
          kind="delete"
          compact
          class="person-danger-soft"
          :loading="deleteContacts.isPending.value"
          @click="deleteSelected"
        />
        <button type="button" class="conn-link-button" @click="selected = []">
          Clear selection
        </button>
        <p v-if="bulkError" class="upload-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i> {{ errorMessage(bulkError) }}
        </p>
      </div>

      <div class="conn-contact-table">
        <div class="conn-contact-head" aria-hidden="true">
          <span class="conn-row-check">
            <input
              type="checkbox"
              tabindex="-1"
              :checked="allOnPage"
              :indeterminate="someOnPage && !allOnPage"
              :disabled="!rows.length"
              @change="togglePage"
            />
          </span>
          <span>Name</span>
          <span>Tags</span>
          <span>Source</span>
          <span>Added</span>
          <span></span>
        </div>
        <label v-if="rows.length" class="conn-select-page">
          <input
            type="checkbox"
            :checked="allOnPage"
            :indeterminate="someOnPage && !allOnPage"
            @change="togglePage"
          />
          Select all on this page
        </label>
        <ul class="conn-contact-list" :aria-busy="pending || undefined">
          <SkeletonRows v-if="pending" :rows="6" label="Loading contacts">
            <ContactRow loading />
          </SkeletonRows>
          <ContactRow
            v-for="contact in rows"
            v-else
            :key="contact.id"
            :contact="contact"
            :tags="tagMap"
            :selected="selected.includes(contact.id)"
            @toggle="toggleRow(contact.id)"
          />
        </ul>
        <EmptyState
          v-if="!pending && !rows.length && hasFilters"
          icon="pi pi-search"
          title="No contacts match"
          text="Try another search, or clear the filters."
        >
          <button type="button" class="conn-link-button" @click="clearFilters">
            Clear filters
          </button>
        </EmptyState>
        <EmptyState
          v-else-if="!pending && !rows.length && !contacts.error.value"
          icon="pi pi-users"
          title="No contacts yet"
          text="Contacts appear when you exchange details, convert a lead, add someone or import a CSV."
        >
          <Button
            as="router-link"
            :to="{ name: 'contact-new' }"
            class="kedak-action conn-auto-button"
            icon="pi pi-user-plus"
            label="Add contact"
          />
          <button type="button" class="conn-link-button" @click="importing = true">
            Import a CSV
          </button>
        </EmptyState>
      </div>

      <ListPager
        v-if="total > 0"
        v-model:page="page"
        v-model:page-size="pageSize"
        :total="total"
        noun="contacts"
        id-prefix="contacts-pager"
      />
    </section>
  </main>
</template>
