import type { HelpArticle } from '../types'

const UPDATED = '2026-11-24'

export const gettingStarted: HelpArticle[] = [
  {
    slug: 'what-is-kedak-connect',
    title: 'What is Kedak Connect?',
    summary: 'A short tour of profiles, cards, contacts and sharing.',
    updated: UPDATED,
    popular: true,
    body: [
      {
        type: 'p',
        text: 'Kedak Connect gives you a digital business profile that opens when someone taps your Kedak metal card, scans your QR code or follows your link. It is your details, kept up to date in one place.',
      },
      { type: 'h', text: 'What you can do' },
      {
        type: 'list',
        items: [
          '**Share a profile** at `/@yourname` that anyone can open, with no app and no account.',
          '**Collect details back.** Visitors can leave their name and email from your profile.',
          '**Keep contacts** with tags and private notes, and see where each one came from.',
          '**See what works** in Analytics: views, clicks and exchanges by source.',
          '**Share in more places** with a QR code, a wallet pass, an email signature or a video call background.',
          '**Work as a team** with shared branding, roles, contacts and cards.',
        ],
      },
      {
        type: 'note',
        text: 'Kedak Connect works with or without a Kedak card. The card is the quickest way to share, but your link and QR code do the same job.',
      },
      { type: 'h', text: 'Who it is for' },
      {
        type: 'p',
        text: 'Anyone who meets people for work: freelancers, founders, sales teams and whole companies. Start free, and move to Pro or Team when you need more.',
      },
      { type: 'go', to: 'dashboard', label: 'Open your workspace' },
    ],
    related: [
      'getting-started/create-your-account',
      'getting-started/first-ten-minutes',
      'plans-billing/compare-plans',
    ],
  },
  {
    slug: 'create-your-account',
    title: 'Create your account',
    summary: 'Sign up with your email and get a starter profile straight away.',
    updated: UPDATED,
    body: [
      { type: 'h', text: 'Sign up' },
      {
        type: 'steps',
        items: [
          'Open **Create an account** from the top of any Kedak Connect page.',
          'Enter your name, email and a password.',
          'Submit the form. You land in your workspace with one starter profile already made.',
        ],
      },
      {
        type: 'p',
        text: 'New accounts start on the Free plan. You can upgrade later without losing anything.',
      },
      {
        type: 'tip',
        text: 'Want to look around first? Choose **Try the demo** on the log in page. It shows a workspace filled with example data.',
      },
      { type: 'h', text: 'Preview mode' },
      {
        type: 'p',
        text: 'While Kedak Connect is in preview, your data is stored in the browser you are using. It will not appear on another device or browser. A banner in the workspace tells you when this applies.',
      },
    ],
    related: ['getting-started/first-ten-minutes', 'account-security/forgot-password'],
  },
  {
    slug: 'first-ten-minutes',
    title: 'Your first ten minutes',
    summary: 'The five things worth doing first, in the order that helps most.',
    updated: UPDATED,
    popular: true,
    body: [
      {
        type: 'p',
        text: 'You do not need to finish everything today. This order gets you sharing quickly.',
      },
      {
        type: 'steps',
        items: [
          '**Fill in your details.** Add a photo, your name, role and company on your profile.',
          '**Choose your username.** It becomes your link, for example `/@ada`.',
          '**Add your links.** Website, LinkedIn, booking page, whatever people should reach next.',
          '**Publish.** A profile only opens for visitors once it is published.',
          '**Share it.** Copy your link, or download your QR code.',
        ],
      },
      { type: 'go', to: 'profiles', label: 'Go to My profiles' },
      {
        type: 'tip',
        text: 'Open your public page in a private window to see exactly what a visitor sees.',
      },
    ],
    related: [
      'your-profile/edit-your-profile',
      'your-profile/choose-your-username',
      'sharing/qr-code-and-link',
    ],
  },
  {
    slug: 'how-people-open-your-profile',
    title: 'How people open your profile',
    summary:
      'Card tap, QR scan, link, wallet pass or email signature: they all land on the same page.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'Your public profile lives at `/@yourname`. Each way of sharing simply points to it, and adds a small label so Analytics can show where the visit came from.',
      },
      {
        type: 'list',
        items: [
          '**Kedak card:** a tap opens your card link, which redirects to your profile.',
          '**QR code:** a scan opens your link directly.',
          '**Link:** pasted into a message, a bio or a document.',
          '**Wallet pass:** shows your QR code from Apple Wallet or Google Wallet.',
          '**Email signature:** your name and a button linking to your profile.',
        ],
      },
      {
        type: 'note',
        text: 'Visitors do not need an account. Anyone can open a published profile, whether or not they are signed in.',
      },
    ],
    related: [
      'sharing/qr-code-and-link',
      'smart-cards/how-cards-work',
      'analytics/traffic-sources',
    ],
  },
  {
    slug: 'tour-of-the-workspace',
    title: 'A tour of the workspace',
    summary: 'What each section of the sidebar is for.',
    updated: UPDATED,
    body: [
      { type: 'p', text: 'The sidebar is grouped by what you are trying to do.' },
      {
        type: 'list',
        items: [
          '**Overview:** Home, and Discover people.',
          '**Profile:** My profiles, and Privacy & discovery.',
          '**Connections:** Contacts, Leads, Tags, Analytics and Integrations.',
          '**Share:** QR code & link, Wallet pass, Smart cards, Email signature and Virtual backgrounds.',
          '**Team:** overview, members, roles, contacts, analytics and cards (Team plan).',
          '**Plan & billing** and **Settings** sit at the bottom.',
        ],
      },
      {
        type: 'p',
        text: 'A small lock beside an item means your plan does not include it yet. Open it to see which plan does.',
      },
      { type: 'go', to: 'dashboard', label: 'Go to Home' },
    ],
    related: ['getting-started/first-ten-minutes', 'plans-billing/what-the-lock-means'],
  },
]
