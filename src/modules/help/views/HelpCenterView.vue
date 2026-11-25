<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import TextLink from '../../../components/TextLink.vue'
import SectionHeading from '../../../marketing/components/SectionHeading.vue'
import HelpArticleRow from '../components/HelpArticleRow.vue'
import HelpCategoryCard from '../components/HelpCategoryCard.vue'
import HelpSupportPanel from '../components/HelpSupportPanel.vue'
import {
  ALL_ENTRIES,
  CATEGORIES,
  LAST_UPDATED,
  POPULAR_ENTRIES,
  SUPPORT_EMAIL,
  categoryEntries,
  findCategory,
  findEntry,
} from '../content'
import type { HelpEntry } from '../types'
import { searchEntries, tokenize } from '../utils/search'
import { formatUpdated } from '../utils/text'

/** Help home: hero search, start here, topics, popular articles, teams and support. */
const route = useRoute()
const router = useRouter()

const query = ref(typeof route.query.q === 'string' ? route.query.q : '')
const inputEl = ref<HTMLInputElement | null>(null)
const resultsEl = ref<HTMLElement | null>(null)

watch(query, (value) => {
  const q = value.trim()
  void router.replace({ query: q ? { q } : {} })
  filter.value = 'all'
})

const tokens = computed(() => tokenize(query.value))
const searching = computed(() => tokens.value.length > 0)
const results = computed(() => searchEntries(ALL_ENTRIES, query.value))
const countText = computed(() => {
  if (!searching.value) return ''
  const n = results.value.length
  return n === 0 ? 'No results' : `${n} ${n === 1 ? 'result' : 'results'}`
})

/** Narrow the results to one topic. */
const filter = ref<string>('all')
const filters = computed(() => {
  const counts = new Map<string, number>()
  for (const result of results.value) {
    const slug = result.entry.category.slug
    counts.set(slug, (counts.get(slug) ?? 0) + 1)
  }
  return CATEGORIES.filter((category) => counts.has(category.slug)).map((category) => ({
    slug: category.slug,
    name: category.name,
    count: counts.get(category.slug) ?? 0,
  }))
})
const visibleResults = computed(() =>
  filter.value === 'all'
    ? results.value
    : results.value.filter((result) => result.entry.category.slug === filter.value),
)

function clear() {
  query.value = ''
  inputEl.value?.focus()
}

function pick(word: string) {
  query.value = word
  inputEl.value?.focus()
}

function resultLinks(): HTMLElement[] {
  return Array.from(resultsEl.value?.querySelectorAll<HTMLElement>('a.help-row') ?? [])
}

async function focusFirstResult() {
  await nextTick()
  resultLinks()[0]?.focus()
}

/** Arrow keys move between results; Up from the first goes back to the search box. */
function onResultsKey(event: KeyboardEvent) {
  const links = resultLinks()
  const index = links.indexOf(document.activeElement as HTMLElement)
  if (index < 0) return
  event.preventDefault()
  if (event.key === 'ArrowDown') links[Math.min(index + 1, links.length - 1)]?.focus()
  else if (index === 0) inputEl.value?.focus()
  else links[index - 1]?.focus()
}

/** "/" anywhere on the page jumps to the search box. */
function onSlash(event: KeyboardEvent) {
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return
  const target = event.target as HTMLElement | null
  if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
  event.preventDefault()
  inputEl.value?.focus()
}
onMounted(() => window.addEventListener('keydown', onSlash))
onBeforeUnmount(() => window.removeEventListener('keydown', onSlash))

watchEffect(() => {
  document.title = searching.value
    ? `${countText.value} for “${query.value.trim()}” · Help center · Kedak Connect`
    : 'Help center · Kedak Connect'
})

const SUGGESTIONS = ['QR code', 'Lost card', 'Username', 'Invite', 'Email signature', 'Pro plan']

/** "Start here": the getting-started path, in order. */
const START_HERE: HelpEntry[] = [
  'what-is-kedak-connect',
  'create-your-account',
  'first-ten-minutes',
  'how-people-open-your-profile',
].flatMap((slug) => {
  const entry = findEntry('getting-started', slug)
  return entry ? [entry] : []
})
const startSlugs = new Set(START_HERE.map((entry) => entry.article.slug))
const popular = POPULAR_ENTRIES.filter(
  (entry) => !(entry.category.slug === 'getting-started' && startSlugs.has(entry.article.slug)),
)

const half = Math.ceil(popular.length / 2)
const popularColumns = [popular.slice(0, half), popular.slice(half)]

const teamCategory = findCategory('teams')
const teamEntries = teamCategory ? categoryEntries(teamCategory) : []

const articleCount = ALL_ENTRIES.length
const updatedText = formatUpdated(LAST_UPDATED)
</script>

<template>
  <main class="mk-page help-page">
    <section class="help-hero" aria-labelledby="help-title">
      <div class="help-hero-backdrop" aria-hidden="true"></div>
      <p class="mk-kicker">
        <span class="mk-kicker-dot" aria-hidden="true"></span>
        Kedak Connect help center
      </p>
      <h1 id="help-title" class="mk-page-title">How can we help?</h1>
      <p class="mk-hero-intro">
        Step-by-step guides for your profile, cards, contacts and team. Search, or pick a topic
        below.
      </p>

      <form class="help-search" role="search" @submit.prevent="focusFirstResult">
        <label class="visually-hidden" for="help-search-input">Search the help center</label>
        <i class="pi pi-search help-search-icon" aria-hidden="true"></i>
        <input
          id="help-search-input"
          ref="inputEl"
          v-model="query"
          class="help-search-input"
          type="search"
          autocomplete="off"
          enterkeyhint="search"
          placeholder="Search the help center"
          aria-describedby="help-search-hint"
          @keydown.esc="clear"
          @keydown.down.prevent="focusFirstResult"
        />
        <button
          v-if="query"
          type="button"
          class="help-search-clear"
          aria-label="Clear search"
          @click="clear"
        >
          <i class="pi pi-times" aria-hidden="true"></i>
        </button>
        <kbd v-else class="help-search-kbd" aria-hidden="true">/</kbd>
      </form>
      <p id="help-search-hint" class="visually-hidden">
        Results update as you type. Press the down arrow to move into the results.
      </p>
      <p class="visually-hidden" role="status" aria-live="polite">{{ countText }}</p>

      <div class="help-suggest">
        <span class="help-suggest-label">Popular searches</span>
        <button
          v-for="word in SUGGESTIONS"
          :key="word"
          type="button"
          class="help-pill"
          :aria-pressed="query.trim().toLowerCase() === word.toLowerCase()"
          @click="pick(word)"
        >
          {{ word }}
        </button>
      </div>
      <p class="help-hero-meta">
        {{ articleCount }} guides across {{ CATEGORIES.length }} topics · Updated
        {{ updatedText }}
      </p>
    </section>

    <section
      v-if="searching"
      class="mk-section is-tight help-results"
      aria-labelledby="help-results-title"
    >
      <h2 id="help-results-title" class="help-results-title">
        {{ countText }} <span>for “{{ query.trim() }}”</span>
      </h2>
      <template v-if="results.length">
        <div
          v-if="filters.length > 1"
          class="help-filters"
          role="group"
          aria-label="Filter results by topic"
        >
          <button
            type="button"
            class="mk-chip"
            :class="{ 'is-active': filter === 'all' }"
            :aria-pressed="filter === 'all'"
            @click="filter = 'all'"
          >
            All topics <span class="mk-chip-count">{{ results.length }}</span>
          </button>
          <button
            v-for="item in filters"
            :key="item.slug"
            type="button"
            class="mk-chip"
            :class="{ 'is-active': filter === item.slug }"
            :aria-pressed="filter === item.slug"
            @click="filter = item.slug"
          >
            {{ item.name }} <span class="mk-chip-count">{{ item.count }}</span>
          </button>
        </div>
        <div
          ref="resultsEl"
          class="help-list"
          @keydown.up="onResultsKey"
          @keydown.down="onResultsKey"
        >
          <HelpArticleRow
            v-for="result in visibleResults"
            :key="`${result.entry.category.slug}/${result.entry.article.slug}`"
            :entry="result.entry"
            :tokens="tokens"
            :snippet="result.snippet"
            show-category
          />
        </div>
      </template>
      <div v-else class="help-empty">
        <span class="mk-icon-tile" aria-hidden="true"><i class="pi pi-search"></i></span>
        <h3>No guides match “{{ query.trim() }}”.</h3>
        <p>Check the spelling, or try fewer or simpler words. These are often searched for:</p>
        <div class="help-empty-pills">
          <button
            v-for="word in SUGGESTIONS"
            :key="word"
            type="button"
            class="help-pill"
            @click="pick(word)"
          >
            {{ word }}
          </button>
        </div>
        <p class="help-empty-foot">
          Still stuck?
          <a :href="`mailto:${SUPPORT_EMAIL}`">Email {{ SUPPORT_EMAIL }}</a>
          and tell us what you were looking for.
        </p>
      </div>
    </section>

    <section v-if="!searching" class="mk-section help-start-section" aria-labelledby="start-title">
      <SectionHeading
        id="start-title"
        eyebrow="START HERE"
        title="New to Kedak Connect? Start here."
        intro="Four short guides that take you from a new account to your first shared profile."
      >
        <TextLink :to="{ name: 'help-category', params: { category: 'getting-started' } }"
          >All getting started guides</TextLink
        >
      </SectionHeading>
      <ol class="help-start">
        <li v-for="(entry, index) in START_HERE" :key="entry.article.slug">
          <RouterLink
            class="help-start-card"
            :to="{
              name: 'help-article',
              params: { category: entry.category.slug, article: entry.article.slug },
            }"
          >
            <span class="help-start-number" aria-hidden="true">{{
              String(index + 1).padStart(2, '0')
            }}</span>
            <span class="visually-hidden">Step {{ index + 1 }}:</span>
            <strong>{{ entry.article.title }}</strong>
            <span class="help-start-text">{{ entry.article.summary }}</span>
            <span class="help-start-foot">
              {{ entry.minutes }} min read
              <i class="pi pi-arrow-right" aria-hidden="true"></i>
            </span>
          </RouterLink>
        </li>
      </ol>
    </section>

    <section
      class="mk-section"
      :class="{ 'help-topics-after-results': searching }"
      aria-labelledby="topics-title"
    >
      <SectionHeading
        id="topics-title"
        eyebrow="BROWSE BY TOPIC"
        title="Find your way around."
        intro="Every guide, grouped by the part of Kedak Connect it covers."
        center
      />
      <ul class="help-topics">
        <li v-for="category in CATEGORIES" :key="category.slug">
          <HelpCategoryCard :category="category" />
        </li>
      </ul>
    </section>

    <section v-if="!searching" class="mk-section" aria-labelledby="popular-title">
      <SectionHeading
        id="popular-title"
        eyebrow="POPULAR ARTICLES"
        title="Quick answers to everyday questions."
      />
      <div class="help-list help-list--columns">
        <div v-for="(column, col) in popularColumns" :key="col" class="help-col">
          <HelpArticleRow
            v-for="entry in column"
            :key="`${entry.category.slug}/${entry.article.slug}`"
            :entry="entry"
            show-category
          />
        </div>
      </div>
    </section>

    <section
      v-if="!searching && teamCategory"
      class="mk-section help-teams"
      aria-labelledby="teams-title"
    >
      <div class="help-teams-copy">
        <p class="eyebrow mk-eyebrow is-accent">FOR TEAMS</p>
        <h2 id="teams-title" class="mk-title">Rolling Kedak out to a team?</h2>
        <p class="mk-intro">
          Invite colleagues, choose who can do what and keep every lead with the company. These
          guides cover the Team plan from first invite to shared cards.
        </p>
        <div class="mk-actions">
          <Button
            as="router-link"
            :to="{ name: 'help-category', params: { category: 'teams' } }"
            class="kedak-action mk-cta-button"
            label="All team guides"
          />
          <TextLink :to="{ name: 'pricing' }">See the Team plan</TextLink>
        </div>
      </div>
      <div class="help-list help-list--plain">
        <HelpArticleRow
          v-for="(entry, index) in teamEntries"
          :key="entry.article.slug"
          :entry="entry"
          :number="index + 1"
        />
      </div>
    </section>

    <HelpSupportPanel />
  </main>
</template>
