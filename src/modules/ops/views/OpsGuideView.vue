<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import NoticePanel from '../../../components/NoticePanel.vue'
import PageHeader from '../../../components/PageHeader.vue'
import HelpArticleBody from '../../help/components/HelpArticleBody.vue'
import HelpToc from '../../help/components/HelpToc.vue'
import { formatUpdated, slugify, withFullStop } from '../../help/utils/text'
import { findGuideEntry, GUIDE_ENTRIES, OPS_GUIDE } from '../guide'

/**
 * Staff guide (/ops/guide, /ops/guide/:slug): how NFC cards, activation codes and staff sign-in
 * work, for every staff role. Content lives in ../guide.ts; articles render with the help
 * center's components.
 */
const route = useRoute()
const slug = computed(() => (typeof route.params.slug === 'string' ? route.params.slug : ''))
const entry = computed(() => (slug.value ? findGuideEntry(slug.value) : undefined))

const toc = computed(() =>
  (entry.value?.article.body ?? [])
    .filter((block) => block.type === 'h')
    .map((block) => ({ id: slugify(block.text), text: block.text })),
)
const position = computed(() =>
  GUIDE_ENTRIES.findIndex((item) => item.article.slug === entry.value?.article.slug),
)
const prev = computed(() => GUIDE_ENTRIES[position.value - 1])
const next = computed(() => (position.value >= 0 ? GUIDE_ENTRIES[position.value + 1] : undefined))
const related = computed(() =>
  (entry.value?.article.related ?? [])
    .map((item) => findGuideEntry(item))
    .filter((item) => item !== undefined),
)
</script>

<template>
  <main class="journey-main ops-main connect-page ops-page ops-guide">
    <template v-if="!slug">
      <PageHeader
        eyebrow="KEDAK CONNECT / OPS / GUIDE"
        title="Staff guide."
        intro="How NFC cards go from the factory to a customer, how activation codes work, and what to do when a card won’t activate."
      />
      <section
        v-for="section in OPS_GUIDE"
        :key="section.title"
        class="info-card ops-panel"
        :aria-labelledby="`guide-${slugify(section.title)}`"
      >
        <div class="ops-panel-head">
          <h2 :id="`guide-${slugify(section.title)}`">
            <i :class="section.icon" aria-hidden="true"></i> {{ section.title }}
          </h2>
        </div>
        <ol class="ops-guide-list">
          <li v-for="article in section.articles" :key="article.slug">
            <RouterLink
              class="ops-guide-link"
              :to="{ name: 'ops-guide', params: { slug: article.slug } }"
            >
              <span class="ops-guide-link-copy">
                <strong>{{ article.title }}</strong>
                <small>{{ article.summary }}</small>
              </span>
              <i class="pi pi-angle-right" aria-hidden="true"></i>
            </RouterLink>
          </li>
        </ol>
      </section>
    </template>

    <NoticePanel
      v-else-if="!entry"
      :level="1"
      tone="warning"
      icon="pi pi-search"
      title="That guide page doesn’t exist."
    >
      It may have moved. The guide’s contents list every page.
      <template #actions>
        <Button
          as="router-link"
          :to="{ name: 'ops-guide' }"
          class="kedak-action"
          label="Back to the guide"
        />
      </template>
    </NoticePanel>

    <div v-else class="help-article-layout ops-guide-layout">
      <article class="help-article" aria-labelledby="guide-article-title">
        <header class="help-article-head">
          <RouterLink class="help-chip-label is-link" :to="{ name: 'ops-guide' }">
            <i :class="entry.section.icon" aria-hidden="true"></i>Staff guide ·
            {{ entry.section.title }}
          </RouterLink>
          <h1 id="guide-article-title" class="help-article-title">
            {{ withFullStop(entry.article.title) }}
          </h1>
          <p class="help-article-lead">{{ entry.article.summary }}</p>
          <p class="help-meta">
            <span
              ><i class="pi pi-calendar" aria-hidden="true"></i>Updated
              <time :datetime="entry.article.updated">{{
                formatUpdated(entry.article.updated)
              }}</time></span
            >
          </p>
        </header>

        <HelpArticleBody :key="route.fullPath" :blocks="entry.article.body" go-context="In Ops" />

        <section v-if="related.length" class="ops-guide-related" aria-labelledby="guide-related">
          <h2 id="guide-related">Related</h2>
          <ul>
            <li v-for="item in related" :key="item.article.slug">
              <RouterLink :to="{ name: 'ops-guide', params: { slug: item.article.slug } }">{{
                item.article.title
              }}</RouterLink>
            </li>
          </ul>
        </section>

        <nav v-if="prev || next" class="help-pager" aria-label="More in the staff guide">
          <RouterLink
            v-if="prev"
            class="help-pager-link is-prev"
            :to="{ name: 'ops-guide', params: { slug: prev.article.slug } }"
          >
            <small><i class="pi pi-arrow-left" aria-hidden="true"></i>Previous</small>
            <strong>{{ prev.article.title }}</strong>
          </RouterLink>
          <span v-else class="help-pager-spacer"></span>
          <RouterLink
            v-if="next"
            class="help-pager-link is-next"
            :to="{ name: 'ops-guide', params: { slug: next.article.slug } }"
          >
            <small>Next<i class="pi pi-arrow-right" aria-hidden="true"></i></small>
            <strong>{{ next.article.title }}</strong>
          </RouterLink>
        </nav>
      </article>

      <aside class="help-article-aside" aria-label="Guide pages">
        <div class="help-aside-sticky">
          <HelpToc v-if="toc.length >= 2" :items="toc" title-id="guide-toc-title" />
          <nav class="help-aside-topic" aria-labelledby="guide-pages-title">
            <h2 id="guide-pages-title" class="help-aside-title">Staff guide</h2>
            <ul>
              <li v-for="item in GUIDE_ENTRIES" :key="item.article.slug">
                <RouterLink
                  :to="{ name: 'ops-guide', params: { slug: item.article.slug } }"
                  :class="{ 'is-active': item.article.slug === entry.article.slug }"
                  :aria-current="item.article.slug === entry.article.slug ? 'page' : undefined"
                  >{{ item.article.title }}</RouterLink
                >
              </li>
            </ul>
          </nav>
        </div>
      </aside>
    </div>
  </main>
</template>
