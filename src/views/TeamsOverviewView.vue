<script setup lang="ts">
import { computed, ref } from 'vue'
import Button from 'primevue/button'
import type { RouteLocationRaw } from 'vue-router'
import BrandMark from '../components/BrandMark.vue'
import TextLink from '../components/TextLink.vue'
import { FEATURES } from '../features/catalog'
import { usePublicPlans } from '../queries/plans'
import {
  PLAN_LIMITS,
  yearlyDiscountPercent,
  planByKey,
  planPrice,
  type BillingInterval,
} from '../features/plans'
import BillingToggle from '../marketing/components/BillingToggle.vue'
import IntegrationCard from '../marketing/components/IntegrationCard.vue'
import MarketingFaq from '../marketing/components/MarketingFaq.vue'
import SectionHeading from '../marketing/components/SectionHeading.vue'
import { INTEGRATIONS } from '../marketing/integrations'
import { intervalToQuery, limitLines, planAdds } from '../marketing/pricing'
import BrandProfilesMock from '../marketing/teams/BrandProfilesMock.vue'
import CardFleetMock from '../marketing/teams/CardFleetMock.vue'
import InviteMock from '../marketing/teams/InviteMock.vue'
import LeaderboardMock from '../marketing/teams/LeaderboardMock.vue'
import MailLink from '../marketing/teams/MailLink.vue'
import RolesMock from '../marketing/teams/RolesMock.vue'
import TeamContactsMock from '../marketing/teams/TeamContactsMock.vue'
import TeamHeroArt from '../marketing/teams/TeamHeroArt.vue'
import type { FaqItem } from '../marketing/types'
import { useAuthStore } from '../stores/auth'

/**
 * Public "Kedak Connect for teams" page. Prices and limits come from features/plans.ts, the
 * plan's features from features/catalog.ts, integrations from marketing/integrations.ts.
 */
const auth = useAuthStore()
const interval = ref<BillingInterval>('year')

const SEATS = PLAN_LIMITS.team.teamSeats ?? 0
const TALK_URL = 'mailto:support@kedak.site?subject=Kedak%20Connect%20for%20teams'
const SHOP_URL = 'https://kedak-card.netlify.app'

const startTeam = computed<RouteLocationRaw>(() =>
  auth.isSignedIn
    ? { name: 'plans', query: { billing: 'yearly' } }
    : { name: 'signup', query: { plan: 'team', billing: 'year' } },
)

const problems = [
  {
    icon: 'pi pi-id-card',
    problem: 'Paper cards run out, date fast and end up in a drawer.',
    fix: 'One metal card per person, with a profile you update without reprinting.',
  },
  {
    icon: 'pi pi-mobile',
    problem: 'Leads live in personal phones and leave when people do.',
    fix: 'Every lead lands in shared team contacts, with a clear owner.',
  },
  {
    icon: 'pi pi-palette',
    problem: 'Each colleague presents the company a little differently.',
    fix: 'Profiles share your colours, logo and company details.',
  },
]

const features = [
  {
    id: 'brand',
    eyebrow: 'BRANDED PROFILES',
    title: 'Every member, on brand.',
    text: 'Each colleague gets a profile in your company’s look: your accent colour, logo and cover, with their own photo, role and links. Admins can keep company details correct on every profile.',
    points: [
      'Accent colour, logo and cover image on every profile',
      'Admins edit team profiles and shared company details',
      'Profiles can show the rest of the team to visitors',
    ],
    mock: BrandProfilesMock,
  },
  {
    id: 'contacts',
    eyebrow: 'SHARED TEAM CONTACTS',
    title: 'Leads stay with the company.',
    text: 'Everyone your team meets lands in one shared list, with the colleague who met them and how. Managers see the whole picture; members keep sight of their own and anything shared with the team.',
    points: [
      'Each contact has an owner: the member who met them',
      'Reassign a contact when accounts change hands',
      'Export team contacts as a CSV file',
    ],
    mock: TeamContactsMock,
  },
  {
    id: 'roles',
    eyebrow: 'ROLES AND PERMISSIONS',
    title: 'The right access for each person.',
    text: 'Four roles cover most teams: Owner, Admin, Manager and Member. Adjust what Admins, Managers and Members can do; the Owner keeps full control.',
    points: [
      'Separate permissions for members, contacts, cards and analytics',
      'Change one person’s role or several at once',
      'At least one owner, always: the team can’t lock itself out',
    ],
    mock: RolesMock,
  },
  {
    id: 'cards',
    eyebrow: 'SMART CARD MANAGEMENT',
    title: 'Every card accounted for.',
    text: 'See which card each person holds. Each card carries a fixed Kedak link, so handing it to someone new changes where it opens, without rewriting the chip.',
    points: [
      'Assign, unassign and reassign cards to members',
      'Mark a lost card in one click; it stops opening the profile',
      'Turn a card back on when it turns up',
    ],
    mock: CardFleetMock,
  },
  {
    id: 'analytics',
    eyebrow: 'TEAM ANALYTICS',
    title: 'See what each event brings in.',
    text: 'Views, exchanges and leads for the whole team, with a leaderboard per member, so you can tell which people, events and cards are paying off.',
    points: [
      'Team totals for 7, 30 and 90 days or 12 months',
      'Compare members side by side',
      'Recent activity across the team',
    ],
    mock: LeaderboardMock,
  },
  {
    id: 'onboarding',
    eyebrow: 'ONBOARDING',
    title: 'New starters ready in minutes.',
    text: 'Invite colleagues by email with the role they need. They accept, set up their profile in your look and start sharing the same day.',
    points: [
      'Invite by name and work email, with a role',
      'See who is active, invited or suspended',
      'Seats used and seats left at a glance',
    ],
    mock: InviteMock,
  },
]

const crmIds = ['hubspot', 'salesforce', 'zapier']
const crmIntegrations = INTEGRATIONS.filter((item) => crmIds.includes(item.id))

const security = [
  {
    icon: 'pi pi-link',
    title: 'Profile links always work',
    text: 'A published profile opens for anyone with the link or the card, whatever else is switched off.',
  },
  {
    icon: 'pi pi-eye-slash',
    title: 'Search visibility per member',
    text: 'Each person decides whether they appear in Kedak people search. Their link keeps working either way.',
  },
  {
    icon: 'pi pi-lock',
    title: 'Private notes and contacts',
    text: 'Notes stay with the contact. Members see their own and shared contacts; wider access comes with the role.',
  },
  {
    icon: 'pi pi-shield',
    title: 'Roles checked on every action',
    text: 'Each change is checked against the member’s role. With the full launch the Kedak server enforces the same rules.',
  },
  {
    icon: 'pi pi-user-minus',
    title: 'Leavers don’t take your data',
    text: 'Removing a member moves their team contacts to you and frees their cards for the next person.',
  },
  {
    icon: 'pi pi-history',
    title: 'Activity and audit history',
    text: 'A team activity feed shows joins, role changes and card assignments today. A full audit log arrives with the API.',
  },
]

usePublicPlans()
const price = computed(() => planPrice('team', interval.value))
const listPrice = computed(() => planPrice('team', 'month'))
const teamPlan = planByKey('team')
const teamLimits = limitLines('team')
const teamFeatures = planAdds('team').map((key) => FEATURES[key].label)

const planTarget = computed<RouteLocationRaw>(() =>
  auth.isSignedIn
    ? { name: 'plans', query: { billing: intervalToQuery(interval.value) } }
    : { name: 'signup', query: { plan: 'team', billing: interval.value } },
)

const rollout = [
  {
    icon: 'pi pi-building',
    title: 'Create your team',
    text: 'Name the team and set up your company look: colours, logo and details.',
  },
  {
    icon: 'pi pi-send',
    title: 'Invite and assign roles',
    text: 'Invite colleagues by email and give each one the role that fits.',
  },
  {
    icon: 'pi pi-id-card',
    title: 'Order or register cards',
    text: 'Order cards from the Kedak shop or register ones you have, then assign them.',
  },
  {
    icon: 'pi pi-chart-line',
    title: 'Track the results',
    text: 'Watch leads arrive in team contacts and compare events and members.',
  },
]

const faq = computed<FaqItem[]>(() => [
  {
    question: 'How many people can join a team?',
    answer: `The Team plan includes up to ${SEATS} seats. Active, invited and suspended members each use a seat. For a larger team, talk to us and we’ll set it up with you.`,
  },
  {
    question: 'Can we add or remove members at any time?',
    answer:
      'Yes. Owners, Admins and Managers can invite people by email. Owners and Admins can suspend someone (access is blocked, their data stays) or remove them from the team.',
  },
  {
    question: 'What happens to a leaver’s contacts and card?',
    answer:
      'When a member is removed, the team contacts they collected move to the person who removed them, so nothing is lost. Their cards are unassigned and stop opening their profile, ready to hand to someone else.',
  },
  {
    question: 'Can we order cards for the whole team?',
    answer:
      'Yes. Order the cards you need from the Kedak shop, then register them to your account and assign each one to a member. For a large order, get in touch and we’ll help.',
  },
  {
    question: 'How is the Team plan billed?',
    answer: `Per member per month, so you pay for the seats you use. Yearly billing saves ${yearlyDiscountPercent()}%. Checkout opens with the full launch; nothing is charged in the preview.`,
  },
  {
    question: 'Can we export our data?',
    answer:
      'Yes. Owners and Admins can download team contacts, with their owner, source and company, as a CSV file at any time. It opens in Excel, Google Sheets or any CRM.',
  },
  {
    question: 'Are CRM integrations included?',
    answer:
      'CRM integrations are part of the Team plan. HubSpot, Salesforce and Zapier switch on with the full launch; CSV export works today and webhooks can already be set up.',
  },
])
</script>

<template>
  <main class="mk-page tm-page">
    <section class="mk-hero tm-hero" aria-labelledby="teams-hero-title">
      <div class="mk-hero-copy">
        <p class="mk-kicker">
          <span class="mk-kicker-dot" aria-hidden="true"></span>
          Kedak Connect for teams
        </p>
        <h1 id="teams-hero-title" class="mk-hero-title tm-hero-title">
          One brand. Every lead. Every card.
        </h1>
        <p class="mk-hero-intro">
          Give your team branded digital profiles and Kedak metal cards, keep every lead they meet
          in one shared place, and manage who holds which card from a single dashboard.
        </p>
        <div class="mk-actions">
          <Button
            as="router-link"
            :to="startTeam"
            class="kedak-action mk-cta-button"
            label="Start a team"
          />
          <TextLink :to="{ name: 'demo-request', query: { from: 'teams' } }"
            >Request a demo</TextLink
          >
        </div>
        <ul class="mk-trust" aria-label="Good to know">
          <li><i class="pi pi-check" aria-hidden="true"></i> Up to {{ SEATS }} seats per team</li>
          <li><i class="pi pi-check" aria-hidden="true"></i> Four roles, adjustable permissions</li>
          <li><i class="pi pi-check" aria-hidden="true"></i> No app for the people you meet</li>
        </ul>
      </div>
      <TeamHeroArt />
    </section>

    <section class="mk-section tm-problems" aria-labelledby="problems-title">
      <SectionHeading
        id="problems-title"
        eyebrow="WHY TEAMS SWITCH"
        title="Networking that the company keeps."
        intro="Most teams lose more from events than they realise. Kedak closes the three usual gaps."
        center
      />
      <ul class="tm-problem-list">
        <li v-for="item in problems" :key="item.problem" class="tm-problem">
          <span class="mk-icon-tile" aria-hidden="true"><i :class="item.icon"></i></span>
          <p class="tm-problem-before">
            <span class="tm-problem-label">Today</span>
            {{ item.problem }}
          </p>
          <p class="tm-problem-after">
            <span class="tm-problem-label is-accent">With Kedak</span>
            {{ item.fix }}
          </p>
        </li>
      </ul>
    </section>

    <section id="features" class="mk-section" aria-labelledby="teams-features-title">
      <SectionHeading
        id="teams-features-title"
        eyebrow="BUILT FOR TEAMS"
        title="Everything a team lead needs."
        intro="Branded profiles, shared leads, roles, cards and results, in one workspace."
        center
      />
      <div class="mk-features">
        <article
          v-for="(feature, index) in features"
          :key="feature.id"
          class="mk-feature"
          :class="{ 'is-reversed': index % 2 === 1 }"
          :aria-labelledby="`teams-feature-${feature.id}`"
        >
          <div class="mk-feature-copy">
            <p class="eyebrow mk-eyebrow is-accent">{{ feature.eyebrow }}</p>
            <h3 :id="`teams-feature-${feature.id}`" class="mk-feature-title">
              {{ feature.title }}
            </h3>
            <p class="mk-feature-text">{{ feature.text }}</p>
            <ul class="mk-checks">
              <li v-for="point in feature.points" :key="point">
                <i class="pi pi-check" aria-hidden="true"></i>
                <span>{{ point }}</span>
              </li>
            </ul>
          </div>
          <div class="mk-feature-visual">
            <component :is="feature.mock" />
          </div>
        </article>
      </div>
    </section>

    <section id="integrations" class="mk-section" aria-labelledby="teams-integrations-title">
      <SectionHeading
        id="teams-integrations-title"
        eyebrow="INTEGRATIONS"
        title="Leads into the CRM your sales team lives in."
        intro="CRM integrations are part of the Team plan: each new lead arrives with the colleague who met them, the event and their notes."
      >
        <TextLink :to="{ name: 'integrations-overview' }">See all integrations</TextLink>
      </SectionHeading>
      <div class="mk-integration-grid tm-crm-grid">
        <IntegrationCard v-for="item in crmIntegrations" :key="item.id" :item="item" />
      </div>
      <p class="mk-honest-note">
        <i class="pi pi-info-circle" aria-hidden="true"></i>
        CRM sync switches on with the full launch. CSV export works today, and webhooks can already
        be set up for delivery at launch.
      </p>
    </section>

    <section id="security" class="mk-section tm-security" aria-labelledby="security-title">
      <SectionHeading
        id="security-title"
        eyebrow="SECURITY AND CONTROL"
        title="Control for admins. Privacy for people."
        intro="Admins decide who can see and change what. Each member still decides how visible they are."
      />
      <ul class="tm-security-list">
        <li v-for="item in security" :key="item.title">
          <span class="mk-icon-tile" aria-hidden="true"><i :class="item.icon"></i></span>
          <span>
            <strong>{{ item.title }}</strong>
            <span>{{ item.text }}</span>
          </span>
        </li>
      </ul>
    </section>

    <section id="pricing" class="mk-section tm-pricing" aria-labelledby="teams-pricing-title">
      <div class="tm-pricing-copy">
        <SectionHeading
          id="teams-pricing-title"
          eyebrow="PRICING"
          title="One plan, priced per member."
          :intro="`Everything in Pro for each member, plus the team tools. Pay for the seats you use, up to ${SEATS} per team.`"
        />
        <ul class="mk-checks">
          <li>
            <i class="pi pi-check" aria-hidden="true"></i>
            <span>Add or remove members as the team changes</span>
          </li>
          <li>
            <i class="pi pi-check" aria-hidden="true"></i>
            <span>Save {{ yearlyDiscountPercent() }}% with yearly billing</span>
          </li>
          <li>
            <i class="pi pi-check" aria-hidden="true"></i>
            <span>Cards are ordered separately from the Kedak shop</span>
          </li>
        </ul>
        <p class="mk-honest-note">
          <i class="pi pi-info-circle" aria-hidden="true"></i>
          Checkout opens with the full launch. Prices show what the plan will cost; explore it in
          your workspace preview in the meantime.
        </p>
        <TextLink :to="{ name: 'pricing' }" class="tm-pricing-link">Compare all plans</TextLink>
      </div>

      <article class="mk-plan is-highlight tm-plan" aria-labelledby="teams-plan-name">
        <div class="mk-plan-top">
          <p class="mk-plan-audience">For teams</p>
          <BillingToggle v-model="interval" />
        </div>
        <h3 id="teams-plan-name" class="mk-plan-name">{{ teamPlan.name }}</h3>
        <p class="mk-plan-price">
          <s v-if="price.savingPercent" class="mk-plan-list">
            <span class="sr-only">Usually</span> {{ listPrice.amount }}
          </s>
          <strong>{{ price.amount }}</strong>
          <span>{{ price.period }}</span>
        </p>
        <p class="mk-plan-note">
          <span>{{ price.note }}</span>
          <span v-if="price.savingPercent" class="mk-plan-save">
            Save {{ price.savingPercent }}%
          </span>
        </p>
        <p class="mk-plan-tagline">{{ teamPlan.tagline }}</p>
        <Button
          as="router-link"
          :to="planTarget"
          :label="auth.isSignedIn ? 'Compare in your workspace' : 'Start a team'"
          class="kedak-action mk-plan-cta"
        />
        <ul class="mk-plan-limits" aria-label="Limits">
          <li v-for="line in teamLimits" :key="line">{{ line }}</li>
        </ul>
        <p class="mk-plan-lead">Everything in Pro, plus</p>
        <ul class="mk-plan-features">
          <li v-for="feature in teamFeatures" :key="feature">
            <i class="pi pi-check" aria-hidden="true"></i>
            <span>{{ feature }}</span>
          </li>
        </ul>
      </article>
    </section>

    <section id="rollout" class="mk-section" aria-labelledby="rollout-title">
      <SectionHeading
        id="rollout-title"
        eyebrow="ROLLOUT"
        title="Up and running in an afternoon."
        intro="No IT project and no app to install. Four steps from sign-up to your first team lead."
        center
      />
      <ol class="mk-explainer tm-rollout">
        <li v-for="(step, index) in rollout" :key="step.title">
          <span class="mk-icon-tile" aria-hidden="true"><i :class="step.icon"></i></span>
          <span class="mk-step-number">Step {{ index + 1 }}</span>
          <h3>{{ step.title }}</h3>
          <p>{{ step.text }}</p>
        </li>
      </ol>
    </section>

    <section id="faq" class="mk-section mk-faq-section" aria-labelledby="teams-faq-title">
      <SectionHeading
        id="teams-faq-title"
        eyebrow="FAQ"
        title="Questions from team leads."
        intro="Seats, leavers, cards and billing. Anything else, ask us directly."
      >
        <div class="tm-faq-links">
          <MailLink :href="TALK_URL">Talk to us</MailLink>
          <a :href="SHOP_URL" target="_blank" rel="noopener" class="tm-shop-link">
            Order cards from the Kedak shop
            <i class="pi pi-external-link" aria-hidden="true"></i>
            <span class="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      </SectionHeading>
      <MarketingFaq :items="faq" />
    </section>

    <section class="mk-cta" aria-labelledby="teams-cta-title">
      <BrandMark class="mk-cta-mark" :size="40" />
      <h2 id="teams-cta-title" class="mk-title">Bring your whole team onto Kedak.</h2>
      <p class="mk-intro">
        Set up your team in minutes, invite your colleagues and give every lead a home.
      </p>
      <div class="mk-actions is-center">
        <Button
          as="router-link"
          :to="startTeam"
          class="kedak-action mk-cta-button"
          label="Start a team"
        />
        <MailLink :href="TALK_URL">Talk to us</MailLink>
      </div>
      <p class="mk-cta-note">
        Need cards for everyone?
        <a :href="SHOP_URL" target="_blank" rel="noopener">Order them from the Kedak shop</a>
      </p>
    </section>
  </main>
</template>
