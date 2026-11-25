<script setup lang="ts">
import { computed, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import NoticePanel from '../../../components/NoticePanel.vue'
import HelpArticleRow from '../components/HelpArticleRow.vue'
import HelpBreadcrumb from '../components/HelpBreadcrumb.vue'
import HelpSupportPanel from '../components/HelpSupportPanel.vue'
import { CATEGORIES, categoryEntries, findCategory } from '../content'

/** One topic: header, its articles and a list of every topic. */
const route = useRoute()
const category = computed(() => findCategory(String(route.params.category)))
const entries = computed(() => (category.value ? categoryEntries(category.value) : []))
const totalMinutes = computed(() => entries.value.reduce((sum, entry) => sum + entry.minutes, 0))

watchEffect(() => {
  document.title = `${category.value?.name ?? 'Not found'} · Help center · Kedak Connect`
})
</script>

<template>
  <main class="mk-page help-page">
    <NoticePanel
      v-if="!category"
      :level="1"
      tone="warning"
      icon="pi pi-search"
      title="We could not find that topic."
    >
      The link may be old or mistyped. Head back to the help center to search or browse.
      <template #actions>
        <Button
          as="router-link"
          :to="{ name: 'help' }"
          class="kedak-action"
          label="Back to help center"
        />
      </template>
    </NoticePanel>
    <template v-else>
      <HelpBreadcrumb
        :items="[{ label: 'Help center', to: { name: 'help' } }, { label: category.name }]"
      />

      <header class="help-topic-head">
        <div class="help-hero-backdrop is-left" aria-hidden="true"></div>
        <span class="help-topic-head-icon" aria-hidden="true"><i :class="category.icon"></i></span>
        <div class="help-topic-head-copy">
          <p class="eyebrow mk-eyebrow is-accent">HELP CENTER / TOPIC</p>
          <h1 class="help-topic-title">{{ category.name }}.</h1>
          <p class="mk-hero-intro">{{ category.description }}</p>
          <p class="help-meta">
            <span><i class="pi pi-file" aria-hidden="true"></i>{{ entries.length }} articles</span>
            <span
              ><i class="pi pi-clock" aria-hidden="true"></i>About {{ totalMinutes }} min to read
              them all</span
            >
          </p>
        </div>
      </header>

      <div class="help-topic-layout">
        <section class="help-topic-main" aria-labelledby="help-articles-title">
          <h2 id="help-articles-title" class="visually-hidden">Articles in {{ category.name }}</h2>
          <div class="help-list">
            <HelpArticleRow
              v-for="(entry, index) in entries"
              :key="entry.article.slug"
              :entry="entry"
              :number="index + 1"
            />
          </div>
        </section>
        <nav class="help-topic-nav" aria-labelledby="help-topics-nav-title">
          <h2 id="help-topics-nav-title" class="help-aside-title">All topics</h2>
          <ul>
            <li v-for="item in CATEGORIES" :key="item.slug">
              <RouterLink
                :to="{ name: 'help-category', params: { category: item.slug } }"
                :class="{ 'is-active': item.slug === category.slug }"
                :aria-current="item.slug === category.slug ? 'page' : undefined"
              >
                <i :class="item.icon" aria-hidden="true"></i>
                <span>{{ item.name }}</span>
                <small>{{ item.articles.length }}</small>
              </RouterLink>
            </li>
          </ul>
        </nav>
      </div>

      <HelpSupportPanel />
    </template>
  </main>
</template>
