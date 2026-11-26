<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { yearlyDiscountPercent, type BillingInterval } from '../features/plans'
import { usePublicPlans } from '../queries/plans'
import TextLink from '../components/TextLink.vue'
import BillingToggle from '../marketing/components/BillingToggle.vue'
import MarketingCta from '../marketing/components/MarketingCta.vue'
import MarketingFaq from '../marketing/components/MarketingFaq.vue'
import PlanCards from '../marketing/components/PlanCards.vue'
import PlanCompareTable from '../marketing/components/PlanCompareTable.vue'
import SectionHeading from '../marketing/components/SectionHeading.vue'
import { intervalFromQuery, intervalToQuery } from '../marketing/pricing'
import type { FaqItem } from '../marketing/types'

/** Public pricing page, generated from features/plans.ts and features/catalog.ts. */
const route = useRoute()

/**
 * Billing interval, kept in the URL (?billing=yearly|monthly) so links are shareable. Default:
 * yearly. The URL is updated with history.replaceState rather than router.replace, because the
 * router's scrollBehavior would jump to the top on every toggle.
 */
const interval = ref<BillingInterval>(intervalFromQuery(route.query.billing))
watch(interval, (value) => {
  const url = new URL(window.location.href)
  url.searchParams.set('billing', intervalToQuery(value))
  window.history.replaceState(window.history.state, '', url)
})

usePublicPlans()

const faq = computed<FaqItem[]>(() => [
  {
    question: 'Can I start without paying?',
    answer:
      'Yes. The Free plan gives you a profile, contact exchange, tags and notes, your email signature and card management, with no time limit.',
  },
  {
    question: 'When can I buy a paid plan?',
    answer:
      'Checkout opens with the full launch of Kedak Connect. Until then you can explore every plan in your workspace preview; nothing is charged.',
  },
  {
    question: 'Which currency are prices in?',
    answer:
      'Prices are shown in euros as a guide. Final prices, including any taxes where you live, are confirmed at checkout when billing opens.',
  },
  {
    question: 'How does yearly billing work?',
    answer: `You pay for 12 months up front at ${yearlyDiscountPercent()}% off the monthly price, and the plan renews once a year. You can switch between monthly and yearly at any time. Checkout launches with the full release; nothing is charged in the preview.`,
  },
  {
    question: 'How do team seats work?',
    answer:
      'The Team plan is billed per member per month. Add or remove members as your team changes, and you pay for the seats in use.',
  },
  {
    question: 'Can I cancel any time?',
    answer:
      'Yes. Paid plans run month to month. When you cancel, your plan stays active until the end of the period you paid for.',
  },
  {
    question: 'What happens to my data if I downgrade?',
    answer:
      'Nothing is deleted. Your profiles, contacts and notes are kept; features outside your new plan are paused until you upgrade again.',
  },
])
</script>

<template>
  <main class="mk-page mk-pricing-page">
    <header class="mk-page-header is-center">
      <p class="eyebrow">KEDAK CONNECT / PRICING</p>
      <h1 class="mk-page-title">Pricing.</h1>
      <p class="mk-hero-intro">
        Start with a free profile for your Kedak card. Upgrade for branding, media and deeper
        analytics, or bring your whole team onto one plan.
      </p>
    </header>

    <section class="mk-section is-tight" aria-labelledby="plans-title">
      <h2 id="plans-title" class="sr-only">Plans</h2>
      <div class="mk-billing-row">
        <BillingToggle v-model="interval" />
      </div>
      <PlanCards :interval="interval" />
      <p class="mk-honest-note is-center">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        Checkout isn’t open yet: prices show what plans will cost at launch. Explore any plan in
        your workspace preview in the meantime.
      </p>
      <p class="mk-center-link mk-demo-link">
        Choosing for a team?
        <TextLink :to="{ name: 'demo-request', query: { from: 'pricing' } }"
          >Request a demo</TextLink
        >
      </p>
    </section>

    <section id="compare" class="mk-section" aria-labelledby="compare-title">
      <SectionHeading
        id="compare-title"
        eyebrow="COMPARE PLANS"
        title="Everything in each plan."
        intro="Every feature and limit, side by side."
        center
      />
      <PlanCompareTable :interval="interval" />
    </section>

    <section class="mk-section mk-faq-section" aria-labelledby="pricing-faq-title">
      <SectionHeading
        id="pricing-faq-title"
        eyebrow="BILLING"
        title="Billing questions."
        intro="Straight answers about plans, seats and your data."
      />
      <MarketingFaq :items="faq" />
    </section>

    <MarketingCta
      title="Start with a free profile."
      text="Create your profile in minutes and upgrade only when it pays off."
    />
  </main>
</template>
