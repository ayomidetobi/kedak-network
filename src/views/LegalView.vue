<script setup lang="ts">
import { computed, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import NoticePanel from '../components/NoticePanel.vue'
import SkeletonText from '../components/skeletons/SkeletonText.vue'
import { useLegalPage } from '../queries/legal'
import { errorMessage } from '../services/errors'
import { LEGAL_PAGES } from '../services/legal'

/**
 * Legal pages (/legal/terms, privacy, refunds, withdrawal, notice). The text comes from the API
 * (admins edit it on /ops/legal), with company details already filled in; it is cached for an
 * hour. Headings and the page list render at once; only the text waits for the API.
 */
const route = useRoute()
const current = computed(() => LEGAL_PAGES.find((item) => item.page === route.params.page))
const query = useLegalPage(() => current.value?.slug ?? null)
const page = computed(() =>
  query.data.value?.slug === current.value?.slug ? query.data.value : null,
)

watchEffect(() => {
  if (current.value) document.title = `${current.value.label} · Kedak Connect`
})

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}
</script>

<template>
  <main class="mk-page legal-page">
    <NoticePanel
      v-if="!current"
      :level="1"
      tone="warning"
      icon="pi pi-search"
      title="We could not find that page."
    >
      The link may be mistyped. Our legal pages are listed in the footer.
      <template #actions>
        <Button
          as="router-link"
          :to="{ name: 'legal', params: { page: 'terms' } }"
          class="kedak-action"
          label="Terms of service"
        />
      </template>
    </NoticePanel>

    <div v-else class="legal-layout">
      <nav class="legal-nav" aria-label="Legal pages">
        <p class="eyebrow">LEGAL</p>
        <ul>
          <li v-for="item in LEGAL_PAGES" :key="item.page">
            <RouterLink
              :to="{ name: 'legal', params: { page: item.page } }"
              :class="{ 'is-active': item.page === current.page }"
              :aria-current="item.page === current.page ? 'page' : undefined"
            >
              <i :class="item.icon" aria-hidden="true"></i>
              <span>{{ item.label }}</span>
            </RouterLink>
          </li>
        </ul>
      </nav>

      <article class="legal-article" aria-labelledby="legal-title" :aria-busy="!page || undefined">
        <header class="legal-head">
          <p class="eyebrow mk-eyebrow is-accent">KEDAK CONNECT</p>
          <h1 id="legal-title" class="legal-title">
            <template v-if="page">{{ page.title }}.</template>
            <template v-else>{{ current.label }}.</template>
          </h1>
          <p class="legal-summary">
            <template v-if="page">{{ page.summary }}</template>
            <template v-else-if="!query.isError.value"
              ><SkeletonText width="100%" /><br /><SkeletonText width="60%"
            /></template>
          </p>
          <p class="legal-updated">
            <i class="pi pi-calendar" aria-hidden="true"></i>
            <template v-if="page"
              >Last updated
              <time :datetime="page.lastUpdated">{{ formatDate(page.lastUpdated) }}</time></template
            >
            <SkeletonText v-else width="9rem" />
          </p>
        </header>

        <p v-if="query.isError.value" class="upload-error" role="alert">
          <i class="pi pi-exclamation-circle" aria-hidden="true"></i>
          <span>{{
            errorMessage(query.error.value, 'This page couldn’t load. Please try again.')
          }}</span>
        </p>

        <template v-else-if="page">
          <section
            v-for="section in page.sections"
            :id="section.id"
            :key="section.id"
            class="legal-section"
          >
            <h2>{{ section.heading }}</h2>
            <p v-for="(paragraph, index) in section.paragraphs ?? []" :key="index">
              {{ paragraph }}
            </p>
            <ul v-if="section.bullets?.length">
              <li v-for="(bullet, index) in section.bullets" :key="index">{{ bullet }}</li>
            </ul>
          </section>
        </template>

        <template v-else>
          <section v-for="n in 3" :key="n" class="legal-section" aria-hidden="true">
            <h2><SkeletonText :width="n === 2 ? '9rem' : '13rem'" /></h2>
            <p>
              <SkeletonText width="100%" /><br /><SkeletonText width="100%" /><br /><SkeletonText
                width="70%"
              />
            </p>
          </section>
        </template>
      </article>
    </div>
  </main>
</template>
