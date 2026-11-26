<script setup lang="ts">
import { useId } from 'vue'
import BarsLoader from '../../../components/BarsLoader.vue'

/**
 * Head of an ops list card (house `.ops-queue-head`): the list's h2, a search box and filter
 * dropdowns. Bind the input to useDebouncedSearch's `search` and pass its `searching`.
 *
 *   <OpsListToolbar v-model:search="search" :searching="searching" title="Accounts"
 *     title-id="accounts-title" placeholder="Name, email or slug">
 *     <template #filters>
 *       <Select v-model="status" :options="…" class="kedak-select ops-sort" aria-label="Status" />
 *     </template>
 *   </OpsListToolbar>
 *
 * Page size lives in <OpsPager> under the list (same as the shop).
 */
const props = withDefaults(
  defineProps<{
    title: string
    /** Id for the h2 (the section's aria-labelledby and OpsPager's scrollTo). */
    titleId?: string
    placeholder?: string
    searchLabel?: string
    /** Typing has not reached the API yet (or a search is loading): shows the bars. */
    searching?: boolean
    /** Hide the search box (lists without text search). */
    noSearch?: boolean
  }>(),
  {
    titleId: undefined,
    placeholder: 'Search',
    searchLabel: undefined,
    searching: false,
    noSearch: false,
  },
)
const search = defineModel<string>('search', { default: '' })
const fallbackId = useId()
</script>

<template>
  <div class="ops-queue-head ops-list-toolbar">
    <h2 :id="props.titleId ?? fallbackId">{{ props.title }}</h2>
    <span v-if="!props.noSearch" class="ops-search">
      <i class="pi pi-search" aria-hidden="true"></i>
      <input
        v-model="search"
        type="search"
        :placeholder="props.placeholder"
        :aria-label="props.searchLabel ?? `Search ${props.title.toLowerCase()}`"
        autocomplete="off"
      />
      <span v-if="props.searching" class="ops-search-busy"><BarsLoader label="Searching" /></span>
    </span>
    <slot name="filters" />
  </div>
</template>
