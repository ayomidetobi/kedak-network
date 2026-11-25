<script setup lang="ts">
import { computed, ref, watch, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import NoticePanel from '../../../components/NoticePanel.vue'
import HelpArticleBody from '../components/HelpArticleBody.vue'
import HelpArticleCard from '../components/HelpArticleCard.vue'
import HelpBreadcrumb from '../components/HelpBreadcrumb.vue'
import HelpSupportPanel from '../components/HelpSupportPanel.vue'
import HelpToc from '../components/HelpToc.vue'
import { SUPPORT_EMAIL, findCategory, findEntry, resolveRelated } from '../content'
import { formatUpdated, slugify, withFullStop } from '../utils/text'

/** One article: reading layout, table of contents, feedback, related and next/previous. */
const route = useRoute()
const entry = computed(() => findEntry(String(route.params.category), String(route.params.article)))
const category = computed(() => findCategory(String(route.params.category)))

const related = computed(() => resolveRelated(entry.value?.article.related))
const siblings = computed(() => category.value?.articles ?? [])
const index = computed(() =>
  siblings.value.findIndex((item) => item.slug === entry.value?.article.slug),
)
const prev = computed(() => siblings.value[index.value - 1])
const next = computed(() => siblings.value[index.value + 1])

/** A table of contents only for articles with several headings. */
const toc = computed(() =>
  (entry.value?.article.body ?? []).flatMap((block) =>
    block.type === 'h' ? [{ id: slugify(block.text), text: block.text }] : [],
  ),
)
const showToc = computed(() => toc.value.length >= 2)

/** "Was this helpful?" is kept on this page only; nothing is sent anywhere. */
const vote = ref<'yes' | 'no' | null>(null)
watch(
  () => route.fullPath,
  () => (vote.value = null),
)

watchEffect(() => {
  document.title = entry.value
    ? `${entry.value.article.title} · Help center · Kedak Connect`
    : 'Not found · Help center · Kedak Connect'
})
</script>

<template>
  <main class="mk-page help-page">
    <NoticePanel
      v-if="!entry"
      :level="1"
      tone="warning"
      icon="pi pi-search"
      title="We could not find that article."
    >
      It may have moved, or the link may be mistyped. Head back to the help center to search or
      browse.
      <template #actions>
        <Button
          as="router-link"
          :to="{ name: 'help' }"
          class="kedak-action"
          label="Back to help center"
        />
      </template>
    </NoticePanel>
    <template v-else-if="category">
      <HelpBreadcrumb
        :items="[
          { label: 'Help center', to: { name: 'help' } },
          {
            label: category.name,
            to: { name: 'help-category', params: { category: category.slug } },
          },
          { label: entry.article.title },
        ]"
      />

      <div class="help-article-layout">
        <article class="help-article" aria-labelledby="help-article-title">
          <header class="help-article-head">
            <RouterLink
              class="help-chip-label is-link"
              :to="{ name: 'help-category', params: { category: category.slug } }"
            >
              <i :class="category.icon" aria-hidden="true"></i>{{ category.name }}
            </RouterLink>
            <h1 id="help-article-title" class="help-article-title">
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
              <span
                ><i class="pi pi-clock" aria-hidden="true"></i>{{ entry.minutes }} min read</span
              >
            </p>
          </header>

          <details v-if="showToc" class="help-toc-mobile">
            <summary>
              <span>On this page</span>
              <i class="pi pi-angle-down" aria-hidden="true"></i>
            </summary>
            <ul>
              <li v-for="item in toc" :key="item.id">
                <a :href="`#${item.id}`">{{ item.text }}</a>
              </li>
            </ul>
          </details>

          <HelpArticleBody :key="route.fullPath" :blocks="entry.article.body" />

          <section class="help-feedback" aria-labelledby="help-feedback-title">
            <div class="help-feedback-copy">
              <h2 id="help-feedback-title">Was this article helpful?</h2>
              <p v-if="!vote">Your answer stays on this page. Nothing is sent.</p>
              <p v-else-if="vote === 'yes'" role="status">Thank you. Glad it helped.</p>
              <p v-else role="status">
                Thanks for telling us.
                <a
                  :href="`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(entry.article.title)}`"
                  >Email {{ SUPPORT_EMAIL }}</a
                >
                and let us know what was missing.
              </p>
            </div>
            <div v-if="!vote" class="help-feedback-actions">
              <button type="button" class="help-vote" @click="vote = 'yes'">
                <i class="pi pi-thumbs-up" aria-hidden="true"></i>Yes
              </button>
              <button type="button" class="help-vote" @click="vote = 'no'">
                <i class="pi pi-thumbs-down" aria-hidden="true"></i>No
              </button>
            </div>
            <span v-else class="help-feedback-done" aria-hidden="true"
              ><i class="pi pi-check"></i
            ></span>
          </section>

          <nav v-if="prev || next" class="help-pager" :aria-label="`More in ${category.name}`">
            <RouterLink
              v-if="prev"
              class="help-pager-link is-prev"
              :to="{
                name: 'help-article',
                params: { category: category.slug, article: prev.slug },
              }"
            >
              <small><i class="pi pi-arrow-left" aria-hidden="true"></i>Previous</small>
              <strong>{{ prev.title }}</strong>
            </RouterLink>
            <span v-else class="help-pager-spacer"></span>
            <RouterLink
              v-if="next"
              class="help-pager-link is-next"
              :to="{
                name: 'help-article',
                params: { category: category.slug, article: next.slug },
              }"
            >
              <small>Next<i class="pi pi-arrow-right" aria-hidden="true"></i></small>
              <strong>{{ next.title }}</strong>
            </RouterLink>
          </nav>
        </article>

        <aside class="help-article-aside" aria-label="Article tools">
          <div class="help-aside-sticky">
            <HelpToc v-if="showToc" :items="toc" title-id="help-toc-title" />
            <nav class="help-aside-topic" aria-labelledby="help-in-topic-title">
              <h2 id="help-in-topic-title" class="help-aside-title">In {{ category.name }}</h2>
              <ul>
                <li v-for="item in siblings" :key="item.slug">
                  <RouterLink
                    :to="{
                      name: 'help-article',
                      params: { category: category.slug, article: item.slug },
                    }"
                    :class="{ 'is-active': item.slug === entry.article.slug }"
                    :aria-current="item.slug === entry.article.slug ? 'page' : undefined"
                    >{{ item.title }}</RouterLink
                  >
                </li>
              </ul>
            </nav>
            <p class="help-aside-help">
              <i class="pi pi-envelope" aria-hidden="true"></i>
              <span
                >Stuck? <a :href="`mailto:${SUPPORT_EMAIL}`">Email support</a> and we will
                help.</span
              >
            </p>
          </div>
        </aside>
      </div>

      <section
        v-if="related.length"
        class="mk-section help-related"
        aria-labelledby="related-title"
      >
        <h2 id="related-title" class="help-related-title">Related articles.</h2>
        <div class="help-cards">
          <HelpArticleCard
            v-for="item in related"
            :key="`${item.category.slug}/${item.article.slug}`"
            :entry="item"
          />
        </div>
      </section>

      <HelpSupportPanel />
    </template>
  </main>
</template>
