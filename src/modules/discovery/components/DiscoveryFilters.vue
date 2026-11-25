<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Select from 'primevue/select'
import type { DirectoryFacets } from '../../../services/discovery'

/**
 * Search box (debounced 300 ms) and the industry / country / company dropdowns, with chips for
 * the active filters and "Clear all". The parent owns the values (kept in the URL query).
 */
const props = withDefaults(
  defineProps<{ facets?: DirectoryFacets | null; facetsLoading?: boolean }>(),
  {
    facets: null,
    facetsLoading: false,
  },
)
const q = defineModel<string>('q', { default: '' })
const industry = defineModel<string>('industry', { default: '' })
const location = defineModel<string>('location', { default: '' })
const company = defineModel<string>('company', { default: '' })
const emit = defineEmits<{ clear: [] }>()

const DEBOUNCE_MS = 300
const text = ref(q.value)
let timer: ReturnType<typeof setTimeout> | undefined

watch(text, (value) => {
  clearTimeout(timer)
  timer = setTimeout(() => {
    if (value.trim() !== q.value) q.value = value.trim()
  }, DEBOUNCE_MS)
})
// Back/forward navigation or "Clear all" changes the query from outside.
watch(q, (value) => {
  if (value !== text.value.trim()) {
    clearTimeout(timer)
    text.value = value
  }
})
onBeforeUnmount(() => clearTimeout(timer))

function submitNow() {
  clearTimeout(timer)
  q.value = text.value.trim()
}

const options = (values: string[] | undefined) =>
  (values ?? []).map((value) => ({ label: value, value }))
const industryOptions = computed(() => options(props.facets?.industries))
const locationOptions = computed(() => options(props.facets?.locations))
const companyOptions = computed(() => options(props.facets?.companies))

const chips = computed(() =>
  [
    {
      key: 'q',
      label: q.value ? `“${q.value}”` : '',
      icon: 'pi pi-search',
      clear: () => (q.value = ''),
    },
    {
      key: 'industry',
      label: industry.value,
      icon: 'pi pi-briefcase',
      clear: () => (industry.value = ''),
    },
    {
      key: 'location',
      label: location.value,
      icon: 'pi pi-map-marker',
      clear: () => (location.value = ''),
    },
    {
      key: 'company',
      label: company.value,
      icon: 'pi pi-building',
      clear: () => (company.value = ''),
    },
  ].filter((chip) => chip.label),
)
</script>

<template>
  <div class="discovery-filters">
    <form class="discovery-search" role="search" @submit.prevent="submitNow">
      <label for="discovery-q" class="visually-hidden">Search people</label>
      <i class="pi pi-search" aria-hidden="true"></i>
      <input
        id="discovery-q"
        v-model="text"
        type="search"
        autocomplete="off"
        placeholder="Search people, titles, companies, cities"
        @keydown.esc="text = ''"
      />
      <button
        v-if="text"
        type="button"
        class="discovery-search-clear"
        aria-label="Clear search"
        @click="text = ''"
      >
        <i class="pi pi-times" aria-hidden="true"></i>
      </button>
    </form>

    <div class="discovery-selects">
      <div class="people-field">
        <span id="discovery-industry-label" class="people-label">Industry</span>
        <Select
          :model-value="industry || null"
          class="kedak-select"
          :options="industryOptions"
          option-label="label"
          option-value="value"
          placeholder="All industries"
          show-clear
          :loading="props.facetsLoading"
          aria-labelledby="discovery-industry-label"
          @update:model-value="(value: string | null) => (industry = value ?? '')"
        />
      </div>
      <div class="people-field">
        <span id="discovery-location-label" class="people-label">Country</span>
        <Select
          :model-value="location || null"
          class="kedak-select"
          :options="locationOptions"
          option-label="label"
          option-value="value"
          placeholder="All countries"
          show-clear
          :loading="props.facetsLoading"
          aria-labelledby="discovery-location-label"
          @update:model-value="(value: string | null) => (location = value ?? '')"
        />
      </div>
      <div class="people-field">
        <span id="discovery-company-label" class="people-label">Company</span>
        <Select
          :model-value="company || null"
          class="kedak-select"
          :options="companyOptions"
          option-label="label"
          option-value="value"
          placeholder="All companies"
          show-clear
          filter
          filter-placeholder="Find a company"
          :loading="props.facetsLoading"
          aria-labelledby="discovery-company-label"
          @update:model-value="(value: string | null) => (company = value ?? '')"
        />
      </div>
    </div>

    <div v-if="chips.length" class="discovery-chips" aria-label="Active filters">
      <button
        v-for="chip in chips"
        :key="chip.key"
        type="button"
        class="discovery-chip is-active"
        :aria-label="`Remove filter ${chip.label}`"
        @click="chip.clear()"
      >
        <i :class="chip.icon" aria-hidden="true"></i>
        <span>{{ chip.label }}</span>
        <i class="pi pi-times" aria-hidden="true"></i>
      </button>
      <button type="button" class="settings-link discovery-clear-all" @click="emit('clear')">
        Clear all
      </button>
    </div>
  </div>
</template>
