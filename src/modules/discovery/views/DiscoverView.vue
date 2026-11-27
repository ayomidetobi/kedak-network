<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import EmptyState from '../../../components/EmptyState.vue'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import TextLink from '../../../components/TextLink.vue'
import SkeletonRows from '../../../components/skeletons/SkeletonRows.vue'
import SkeletonText from '../../../components/skeletons/SkeletonText.vue'
import { useDemoMode } from '../../../composables/useDemoMode'
import {
  useDirectoryFacets,
  useDirectorySearch,
  usePopularIndustries,
  useSavePerson,
  useSavedPersonKeys,
  useSuggestedPeople,
} from '../../../queries/discovery'
import { useProfiles } from '../../../queries/profiles'
import { personKey, type DirectoryFilters, type DirectoryPerson } from '../../../services/discovery'
import { errorMessage } from '../../../services/errors'
import DiscoveryFilters from '../components/DiscoveryFilters.vue'
import PersonCard from '../components/PersonCard.vue'

/**
 * People discovery: search Kedak members who chose to be discoverable. Query and filters live
 * in the URL (?q=&industry=&location=&company=), so results can be shared and the back button
 * works. A read-only demo only lists the demo workspace's own people (the API decides), which
 * may be nobody: the empty state then explains what a real account shows.
 */
const route = useRoute()
const router = useRouter()
const toast = useToast()
const { isDemo } = useDemoMode()

const FILTER_KEYS = ['q', 'industry', 'location', 'company'] as const
type FilterKey = (typeof FILTER_KEYS)[number]

function queryValue(key: FilterKey): string {
  const value = route.query[key]
  return typeof value === 'string' ? value : ''
}

const filters = computed<DirectoryFilters>(() => {
  const result: DirectoryFilters = {}
  for (const key of FILTER_KEYS) {
    const value = queryValue(key)
    if (value) result[key] = value
  }
  return result
})
const hasFilters = computed(() => Object.keys(filters.value).length > 0)

/** Typing replaces the history entry; picking a filter adds one (back undoes it). */
function setFilter(key: FilterKey, value: string) {
  if (value === queryValue(key)) return
  const query: LocationQueryRaw = { ...route.query, [key]: value || undefined }
  void (key === 'q' ? router.replace({ query }) : router.push({ query }))
}

function clearFilters() {
  const query = { ...route.query }
  for (const key of FILTER_KEYS) delete query[key]
  void router.push({ query })
}

function model(key: FilterKey) {
  return computed({ get: () => queryValue(key), set: (value: string) => setFilter(key, value) })
}
const q = model('q')
const industry = model('industry')
const location = model('location')
const company = model('company')

const profiles = useProfiles()
const search = useDirectorySearch(filters)
const facets = useDirectoryFacets()
const popular = usePopularIndustries()
const suggestions = useSuggestedPeople(6)
const saved = useSavedPersonKeys(() =>
  [...(search.data.value ?? []), ...(suggestions.data.value ?? [])].map(personKey),
)
const savePerson = useSavePerson()

const primary = computed(() => profiles.data.value?.find((profile) => profile.isPrimary) ?? null)
const results = computed(() => search.data.value ?? [])
const savedSet = computed(() => new Set(saved.data.value ?? []))
const searching = computed(
  () => search.isPending.value || (search.isFetching.value && search.isPlaceholderData.value),
)

const countText = computed(() => {
  if (search.isPending.value) return 'Searching…'
  const n = results.value.length
  const people = `${n} ${n === 1 ? 'person' : 'people'}`
  return hasFilters.value ? `${people} found` : `${people} in the directory`
})

function isSaved(person: DirectoryPerson) {
  return savedSet.value.has(personKey(person))
}

function isSaving(person: DirectoryPerson) {
  return savePerson.isPending.value && savePerson.variables.value?.person.slug === person.slug
}

async function save(person: DirectoryPerson) {
  try {
    await savePerson.mutateAsync({ person, profileId: primary.value?.id ?? null })
    toast.add({
      severity: 'success',
      summary: 'Saved to contacts',
      detail: `${person.fullName} is in your contacts.`,
      life: 2400,
    })
  } catch (error) {
    toast.add({
      severity: 'error',
      summary: 'Couldn’t save',
      detail: errorMessage(error),
      life: 4000,
    })
  }
}

const loadError = computed(() => search.error.value ?? facets.error.value)
const contactsRoute = computed(() => (router.hasRoute('contacts') ? { name: 'contacts' } : null))
</script>

<template>
  <main class="journey-main ops-main connect-page discovery-page">
    <PageHeader
      eyebrow="KEDAK CONNECT / DISCOVER"
      title="Discover people."
      intro="Find Kedak members by name, job title, company, industry or city, and save them to your contacts."
    >
      <template #actions>
        <TextLink :to="{ name: 'privacy' }">Privacy &amp; discovery</TextLink>
      </template>
    </PageHeader>

    <NoticePanel
      v-if="primary && !primary.isPublished"
      title="Your profile is unpublished."
      tone="warning"
      icon="pi pi-eye-slash"
      class="discovery-banner"
    >
      Your link shows “not available” and you aren’t listed in search.
      <template #actions>
        <Button
          as="router-link"
          :to="{ name: 'privacy' }"
          class="kedak-action"
          icon="pi pi-cog"
          label="Review privacy"
        />
      </template>
    </NoticePanel>
    <NoticePanel
      v-else-if="primary && !primary.discoverable"
      title="You’re hidden from search. People can still open your link."
      icon="pi pi-eye-slash"
      class="discovery-banner"
    >
      Others can’t find you here, but your profile link, card taps and QR code keep working for
      anyone. Turn on search visibility if you’d like to be found.
      <template #actions>
        <Button
          as="router-link"
          :to="{ name: 'privacy' }"
          class="kedak-action"
          icon="pi pi-eye"
          label="Privacy & discovery"
        />
      </template>
    </NoticePanel>

    <section
      class="info-card ops-panel discovery-search-panel"
      aria-labelledby="discovery-search-title"
    >
      <h2 id="discovery-search-title" class="visually-hidden">Search and filters</h2>
      <DiscoveryFilters
        v-model:q="q"
        v-model:industry="industry"
        v-model:location="location"
        v-model:company="company"
        :facets="facets.data.value"
        :facets-loading="facets.isPending.value"
        @clear="clearFilters"
      />
      <div v-if="!hasFilters" class="discovery-quick" aria-labelledby="discovery-quick-title">
        <span id="discovery-quick-title" class="people-label">Popular industries</span>
        <div class="discovery-chips">
          <template v-if="popular.isPending.value">
            <span v-for="n in 5" :key="n" class="discovery-chip is-placeholder" aria-hidden="true"
              ><SkeletonText width="5.5rem"
            /></span>
          </template>
          <button
            v-for="item in popular.data.value ?? []"
            v-else
            :key="item.industry"
            type="button"
            class="discovery-chip"
            @click="industry = item.industry"
          >
            <span>{{ item.industry }}</span>
            <small>{{ item.count }}</small>
          </button>
        </div>
      </div>
      <p class="settings-note discovery-explainer">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span>
          Only people who turned on discoverability appear here. Private profiles’ links still work,
          they just aren’t listed.
        </span>
      </p>
    </section>

    <NoticePanel
      v-if="loadError"
      title="People search couldn’t load."
      tone="warning"
      icon="pi pi-exclamation-triangle"
    >
      {{ errorMessage(loadError) }}
      <template #actions>
        <Button
          class="kedak-action"
          icon="pi pi-refresh"
          label="Try again"
          @click="search.refetch()"
        />
      </template>
    </NoticePanel>

    <section
      v-if="!hasFilters"
      class="discovery-section"
      aria-labelledby="discovery-suggested-title"
    >
      <div class="connect-card-head">
        <h2 id="discovery-suggested-title">Suggested for you</h2>
        <small class="discovery-section-note">Same industry or city as your profile</small>
      </div>
      <div class="discovery-grid">
        <SkeletonRows v-if="suggestions.isPending.value" :rows="3" label="Loading suggestions">
          <PersonCard loading />
        </SkeletonRows>
        <PersonCard
          v-for="person in suggestions.data.value ?? []"
          v-else
          :key="person.slug"
          :person="person"
          :saved="isSaved(person)"
          :saving="isSaving(person)"
          @save="save"
        />
      </div>
      <p
        v-if="!suggestions.isPending.value && !suggestions.data.value?.length"
        class="settings-note"
      >
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        <span
          >No suggestions right now. Add your industry and city to your profile for better
          matches.</span
        >
      </p>
    </section>

    <section class="discovery-section" aria-labelledby="discovery-results-title">
      <div class="connect-card-head">
        <h2 id="discovery-results-title">
          {{ hasFilters ? 'Results' : 'Everyone in the directory' }}
        </h2>
        <p class="discovery-count" aria-live="polite" aria-atomic="true">
          <span v-if="searching && !search.isPending.value" class="discovery-updating"
            >Updating…</span
          >
          <template v-else>{{ countText }}</template>
        </p>
      </div>

      <div v-if="search.isPending.value" class="discovery-grid">
        <SkeletonRows :rows="6" label="Loading people">
          <PersonCard loading />
        </SkeletonRows>
      </div>
      <div v-else-if="results.length" class="discovery-grid" :class="{ 'is-updating': searching }">
        <PersonCard
          v-for="person in results"
          :key="person.slug"
          :person="person"
          :saved="isSaved(person)"
          :saving="isSaving(person)"
          @save="save"
        />
      </div>
      <div v-else-if="!loadError && isDemo && !hasFilters" class="info-card ops-panel">
        <EmptyState
          icon="pi pi-users"
          title="No one to discover in the demo"
          text="In your own account, people who choose to be found appear here."
        >
          <TextLink v-if="contactsRoute" :to="contactsRoute">Go to contacts</TextLink>
        </EmptyState>
      </div>
      <div v-else-if="!loadError" class="info-card ops-panel">
        <EmptyState
          icon="pi pi-search"
          title="No one matches that search"
          text="Try a shorter word, check the spelling, or remove a filter. People who keep their profile private aren’t listed."
        >
          <Button
            class="kedak-action"
            icon="pi pi-filter-slash"
            label="Clear filters"
            @click="clearFilters"
          />
          <TextLink v-if="contactsRoute" :to="contactsRoute">Go to contacts</TextLink>
        </EmptyState>
      </div>
    </section>
  </main>
</template>
