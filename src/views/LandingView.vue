<script setup lang="ts">
import { ref } from 'vue'
import Button from 'primevue/button'
import TextLink from '../components/TextLink.vue'
import type { BillingInterval } from '../features/plans'
import BillingToggle from '../marketing/components/BillingToggle.vue'
import BrandLogo from '../marketing/components/BrandLogo.vue'
import DemoVideo from '../marketing/components/DemoVideo.vue'
import HeroArt from '../marketing/components/HeroArt.vue'
import IntegrationCard from '../marketing/components/IntegrationCard.vue'
import MarketingCta from '../marketing/components/MarketingCta.vue'
import MarketingFaq from '../marketing/components/MarketingFaq.vue'
import type { FaqItem } from '../marketing/types'
import PlanCards from '../marketing/components/PlanCards.vue'
import SectionHeading from '../marketing/components/SectionHeading.vue'
import { FEATURED_INTEGRATIONS, LOGO_STRIP } from '../marketing/integrations'
import AnalyticsMock from '../marketing/mocks/AnalyticsMock.vue'
import LeadsMock from '../marketing/mocks/LeadsMock.vue'
import PaperCardMock from '../marketing/mocks/PaperCardMock.vue'
import ProfileEditorMock from '../marketing/mocks/ProfileEditorMock.vue'
import ScanMock from '../marketing/mocks/ScanMock.vue'
import ShareMock from '../marketing/mocks/ShareMock.vue'
import StepVisual from '../marketing/mocks/StepVisual.vue'
import TeamMock from '../marketing/mocks/TeamMock.vue'
import { useAuthStore } from '../stores/auth'

/** Public landing page. Plans come from features/, integrations from marketing/integrations.ts. */
const auth = useAuthStore()
const interval = ref<BillingInterval>('year')

const steps = [
  {
    kind: 'tap' as const,
    title: 'Tap or scan',
    text: 'Hold your Kedak card to a phone or show your QR code. Your profile opens in the browser, no app needed.',
  },
  {
    kind: 'exchange' as const,
    title: 'Swap details',
    text: 'They save your contact in one tap and can leave theirs on the same page. Nobody types a thing.',
  },
  {
    kind: 'follow' as const,
    title: 'Follow up',
    text: 'Everyone you meet lands in your contacts with the date, a tag and your notes, ready when you are.',
  },
]

const paperOptions = [
  {
    icon: 'pi pi-palette',
    title: 'Start from our designs',
    text: 'Pick one of our ready-made templates. Your name, role, contact details and QR code fill in from your profile, and you can change the colours and layout.',
  },
  {
    icon: 'pi pi-upload',
    title: 'Bring your own design',
    text: 'Already have a card you love? Upload your artwork for the front, the back or both, and add your QR code where it fits.',
  },
  {
    icon: 'pi pi-print',
    title: 'Print it wherever you like',
    text: 'We don’t print. Download a print-ready PDF with bleed and crop marks, or 600 dpi images, in EU or US size, and use any printer you trust.',
  },
]

const paperPoints = [
  'A scan opens your profile, no app needed',
  'People who scan can leave their details, and they land in your contacts',
  'Scans show up in your analytics, so you can see what your cards bring in',
]

const features = [
  {
    id: 'profile',
    eyebrow: 'DIGITAL PROFILE',
    title: 'A profile that looks like your brand.',
    text: 'One page with everything people need: your photo, role, links, booking page, gallery, videos and files. Update it any time and every card and QR code shows the change.',
    points: [
      'Your accent colour, cover image and logo',
      'Links, videos, a photo gallery and downloads',
      'Separate profiles for different roles',
    ],
    mock: ProfileEditorMock,
  },
  {
    id: 'leads',
    eyebrow: 'LEAD CAPTURE AND CONTACTS',
    title: 'Every conversation, remembered.',
    text: 'Visitors can share their details right from your profile. Each one becomes a contact you can tag, annotate and find again by event, company or note.',
    points: [
      'A short exchange form on your profile',
      'Tags and private notes on every contact',
      'Import and export your list as CSV',
    ],
    mock: LeadsMock,
  },
  {
    id: 'scanner',
    eyebrow: 'CARD SCANNER',
    title: 'Got a paper card? Scan it.',
    text: 'Take a photo of a business card, an event badge or a QR code and the details fill in for you. Check them, save, and they join the rest of your contacts, ready for a tag and a note.',
    points: [
      'Reads business cards, event badges and QR codes',
      'Fills in name, role, company, phone, email and website',
      'The photo is only used to read the details. It isn’t stored',
    ],
    mock: ScanMock,
  },
  {
    id: 'sharing',
    eyebrow: 'SHARING',
    title: 'Share it everywhere you meet people.',
    text: 'Tap your metal card in person, hand over a paper card with your QR code, show it on a slide, add your profile to your wallet or link it from every email and video call.',
    points: [
      'NFC card, paper card designer and QR code',
      'Apple and Google Wallet passes',
      'Email signature and virtual backgrounds',
    ],
    mock: ShareMock,
  },
  {
    id: 'analytics',
    eyebrow: 'ANALYTICS',
    title: 'See which introductions pay off.',
    text: 'Profile views, link clicks, exchanges and leads over time, with the sources behind them, so you know which events, cards and links are worth your time.',
    points: [
      'Views, clicks, exchanges and leads',
      'Traffic by source: card, QR, signature',
      'Up to 12 months of history on paid plans',
    ],
    mock: AnalyticsMock,
  },
  {
    id: 'teams',
    eyebrow: 'FOR TEAMS',
    title: 'Your whole team, on brand.',
    text: 'Give every colleague a Kedak card and a profile in your company’s look. Leads stay with the company, and you can see what each event brings in.',
    points: [
      'Roles and permissions for admins and managers',
      'Shared team contacts with lead ownership',
      'Assign and manage cards for every member',
    ],
    mock: TeamMock,
  },
]

const privacy = [
  {
    icon: 'pi pi-eye-slash',
    title: 'You choose if you can be found',
    text: 'People search is opt-in. Turn discoverability off and you won’t appear in search or suggestions.',
  },
  {
    icon: 'pi pi-link',
    title: 'Your link always works',
    text: 'Your published profile opens for anyone you share it with, whether you are discoverable or not.',
  },
  {
    icon: 'pi pi-lock',
    title: 'Your contacts stay yours',
    text: 'Contacts, tags and notes are private to you (or your team) and can be exported at any time.',
  },
]

const faq: FaqItem[] = [
  {
    question: 'Do the people I meet need an app?',
    answer:
      'No. Your profile opens in their phone’s browser when they tap your card or scan your QR code. They can save your contact and share theirs without installing anything.',
  },
  {
    question: 'Does it work with any phone?',
    answer:
      'Any recent iPhone or Android phone can read the card by tapping it. Phones without NFC can scan the QR code with the camera, and you can always send your profile link.',
  },
  {
    question: 'What’s the difference between my profile link and being discoverable?',
    answer:
      'Your profile link always opens your published profile for anyone who has it. Discoverability only controls whether you appear in Kedak people search and suggestions. You can turn it off and keep sharing your link.',
  },
  {
    question: 'Can I change what my card opens?',
    answer:
      'Yes. Each card is registered to your account and you choose which profile it opens. Change it whenever you like; the card itself never needs rewriting.',
  },
  {
    question: 'Do I need a Kedak card to use Kedak Connect?',
    answer:
      'No. You can share your profile with a paper business card, a QR code, a link, your email signature or a wallet pass. The metal card makes in-person sharing quicker and more memorable.',
  },
  {
    question: 'Do you print paper business cards?',
    answer:
      'No. On Pro and Team you design your card in the workspace, from our templates or with your own artwork, and download a print-ready PDF for any printer. Every card carries your QR code, so the people you meet can open your profile and share their details.',
  },
  {
    question: 'Can I save someone who hands me a paper card?',
    answer:
      'Yes. Scan their business card, event badge or QR code from Contacts or your QR code page, check the details and save. The Free plan includes 5 AI scans a month, and Pro and Team include 100 (per member on Team). When those run out, cards are read on your phone instead, which is a little less accurate.',
  },
  {
    question: 'How does billing work for teams?',
    answer:
      'The Team plan is priced per member per month, so you pay for the seats you use. Billing opens with the full launch; until then plans can be explored for free.',
  },
  {
    question: 'Can I export my data?',
    answer:
      'Yes. Paid plans can export contacts, tags and notes as a CSV file at any time, and import an existing list.',
  },
]
</script>

<template>
  <main class="mk-page mk-landing">
    <section class="mk-hero" aria-labelledby="hero-title">
      <div class="mk-hero-copy">
        <p class="mk-kicker">
          <span class="mk-kicker-dot" aria-hidden="true"></span>
          Digital profiles for metal and paper business cards
        </p>
        <h1 id="hero-title" class="mk-hero-title">Every introduction, unforgettable.</h1>
        <p class="mk-hero-intro">
          Share who you are with a tap of your card, capture the details of everyone you meet and
          follow up from one simple workspace, on your own or as a team.
        </p>
        <div class="mk-actions">
          <Button
            as="router-link"
            :to="auth.isSignedIn ? { name: 'dashboard' } : { name: 'signup' }"
            class="kedak-action mk-cta-button"
            :label="auth.isSignedIn ? 'Open your workspace' : 'Create your free profile'"
          />
          <TextLink :to="{ name: 'demo-request', query: { from: 'landing' } }">
            Request a demo
          </TextLink>
        </div>
        <ul class="mk-trust" aria-label="Good to know">
          <li><i class="pi pi-check" aria-hidden="true"></i> Free plan</li>
          <li><i class="pi pi-check" aria-hidden="true"></i> No app needed for your contacts</li>
          <li><i class="pi pi-check" aria-hidden="true"></i> Works with any phone</li>
        </ul>
      </div>
      <HeroArt />
    </section>

    <section class="mk-strip" aria-labelledby="strip-title">
      <p id="strip-title" class="mk-strip-title">Built to fit the tools you already use</p>
      <ul class="mk-strip-logos">
        <li v-for="item in LOGO_STRIP" :key="item.name">
          <BrandLogo v-if="item.logo.kind === 'svg'" :logo="item.logo" :name="item.name" mono />
          <span>{{ item.name }}</span>
        </li>
      </ul>
    </section>

    <section id="demo" class="mk-section mk-demo" aria-labelledby="demo-title">
      <SectionHeading
        id="demo-title"
        eyebrow="SEE IT IN ACTION"
        title="One tap. Your profile opens."
        intro="Hold your Kedak card to a phone and your profile appears in the browser. They save your contact before the conversation is over."
        center
      />
      <DemoVideo />
    </section>

    <section id="how-it-works" class="mk-section" aria-labelledby="how-title">
      <SectionHeading
        id="how-title"
        eyebrow="HOW IT WORKS"
        title="Three steps. No app needed."
        center
      />
      <ol class="mk-steps">
        <li v-for="(step, index) in steps" :key="step.title" class="mk-step">
          <StepVisual :kind="step.kind" />
          <span class="mk-step-number">Step {{ index + 1 }}</span>
          <h3>{{ step.title }}</h3>
          <p>{{ step.text }}</p>
        </li>
      </ol>
    </section>

    <section id="paper-cards" class="mk-section mk-paper-section" aria-labelledby="paper-title">
      <div class="mk-paper-copy">
        <SectionHeading
          id="paper-title"
          eyebrow="PAPER BUSINESS CARDS"
          title="Still love paper? We’ve got you covered."
          intro="Keep handing out paper cards, now with a digital side. Design one in your workspace or bring the one you already have. Your QR code turns every card into a way to capture leads."
        />
        <ul class="mk-paper-options">
          <li v-for="option in paperOptions" :key="option.title">
            <span class="mk-icon-tile" aria-hidden="true"><i :class="option.icon"></i></span>
            <span>
              <strong>{{ option.title }}</strong>
              <span>{{ option.text }}</span>
            </span>
          </li>
        </ul>
      </div>
      <div class="mk-paper-side">
        <div class="mk-feature-visual">
          <PaperCardMock />
        </div>
        <ul class="mk-checks">
          <li v-for="point in paperPoints" :key="point">
            <i class="pi pi-check" aria-hidden="true"></i>
            <span>{{ point }}</span>
          </li>
        </ul>
        <p class="mk-paper-note">
          The business card designer is part of Pro and Team.
          <TextLink :to="auth.isSignedIn ? { name: 'print-card' } : { name: 'signup' }">
            Design your card
          </TextLink>
        </p>
      </div>
    </section>

    <section id="features" class="mk-section" aria-labelledby="features-title">
      <SectionHeading
        id="features-title"
        eyebrow="FEATURES"
        title="Everything you need to network well."
        intro="One profile, every way to share it, and a tidy place for the people you meet."
        center
      />
      <div class="mk-features">
        <article
          v-for="(feature, index) in features"
          :key="feature.id"
          class="mk-feature"
          :class="{ 'is-reversed': index % 2 === 1 }"
          :aria-labelledby="`feature-${feature.id}`"
        >
          <div class="mk-feature-copy">
            <p class="eyebrow mk-eyebrow is-accent">{{ feature.eyebrow }}</p>
            <h3 :id="`feature-${feature.id}`" class="mk-feature-title">{{ feature.title }}</h3>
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

    <section id="integrations" class="mk-section" aria-labelledby="integrations-title">
      <SectionHeading
        id="integrations-title"
        eyebrow="INTEGRATIONS"
        title="Send every lead where it belongs."
        intro="Connect Kedak to your CRM, address book and automations. CRM sync and wallet passes arrive with the full launch; the email signature and CSV export work today."
      >
        <TextLink :to="{ name: 'integrations-overview' }">See all integrations</TextLink>
      </SectionHeading>
      <div class="mk-integration-grid">
        <IntegrationCard v-for="item in FEATURED_INTEGRATIONS" :key="item.id" :item="item" />
      </div>
    </section>

    <section id="privacy" class="mk-section mk-privacy" aria-labelledby="privacy-title">
      <SectionHeading
        id="privacy-title"
        eyebrow="PRIVACY"
        title="Shared on your terms."
        intro="Networking means being easy to reach, not easy to track. You decide what’s public."
      />
      <ul class="mk-privacy-list">
        <li v-for="item in privacy" :key="item.title">
          <span class="mk-icon-tile" aria-hidden="true"><i :class="item.icon"></i></span>
          <span>
            <strong>{{ item.title }}</strong>
            <span>{{ item.text }}</span>
          </span>
        </li>
      </ul>
    </section>

    <section id="pricing" class="mk-section" aria-labelledby="pricing-title">
      <SectionHeading
        id="pricing-title"
        eyebrow="PRICING"
        title="Start free. Upgrade when it pays off."
        intro="A free profile for your card, Pro for people who network every week, and Team for companies."
        center
      />
      <div class="mk-billing-row">
        <BillingToggle v-model="interval" />
      </div>
      <PlanCards compact :interval="interval" />
      <p class="mk-center-link">
        <TextLink :to="{ name: 'pricing' }">See full pricing</TextLink>
      </p>
      <p class="mk-center-link mk-demo-link">
        Buying for a team?
        <TextLink :to="{ name: 'demo-request', query: { from: 'landing' } }"
          >Request a demo</TextLink
        >
      </p>
    </section>

    <section id="faq" class="mk-section mk-faq-section" aria-labelledby="faq-title">
      <SectionHeading
        id="faq-title"
        eyebrow="FAQ"
        title="Questions, answered."
        intro="Can’t find what you’re looking for? The help center has step-by-step guides."
      >
        <TextLink :to="{ name: 'help' }">Visit the help center</TextLink>
      </SectionHeading>
      <MarketingFaq :items="faq" />
    </section>

    <MarketingCta />
  </main>
</template>
