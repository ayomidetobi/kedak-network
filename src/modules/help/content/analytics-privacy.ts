import type { HelpArticle } from '../types'

const UPDATED = '2026-11-24'

export const analytics: HelpArticle[] = [
  {
    slug: 'read-your-analytics',
    title: 'Read your analytics',
    summary: 'What each number means and how to change the date range.',
    updated: UPDATED,
    popular: true,
    body: [
      {
        type: 'p',
        text: 'Analytics shows how people interact with your profile. You can look at all profiles together or one at a time.',
      },
      {
        type: 'list',
        items: [
          '**Profile views:** how many times your profile was opened.',
          '**Unique visitors:** how many different people that was.',
          '**Link clicks:** taps on the links on your profile.',
          '**Exchanges:** visitors who shared their details with you.',
          '**Leads:** the leads those exchanges and forms created.',
        ],
      },
      {
        type: 'p',
        text: 'Each tile compares the period with the one before it, so you can see whether things are going up.',
      },
      { type: 'go', to: 'analytics', label: 'Go to Analytics' },
    ],
    related: ['analytics/date-ranges', 'analytics/traffic-sources', 'analytics/link-clicks'],
  },
  {
    slug: 'date-ranges',
    title: 'Date ranges and plan limits',
    summary: 'Free shows the last 7 days. Pro and Team go back 12 months.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'Every plan includes the last 7 days. Pro and Team add 30 days, 90 days and 12 months.',
      },
      {
        type: 'note',
        text: 'On Free, choosing a longer range shows an upgrade prompt and keeps you on 7 days.',
      },
      {
        type: 'tip',
        text: 'Use 30 days to judge a campaign, and 12 months to spot seasonal patterns.',
      },
    ],
    related: ['plans-billing/compare-plans', 'analytics/read-your-analytics'],
  },
  {
    slug: 'traffic-sources',
    title: 'See where visits come from',
    summary: 'Compare card taps, QR scans, links, wallet passes and email signatures.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'Every way of sharing adds a small label to the link, so Kedak Connect knows how someone arrived.',
      },
      {
        type: 'list',
        items: [
          '**NFC:** a tap on your card.',
          '**QR:** a scan of your QR code.',
          '**Link:** a plain link.',
          '**Wallet:** a wallet pass.',
          '**Email signature:** a click in your signature.',
        ],
      },
      {
        type: 'note',
        text: 'The source breakdown is part of advanced analytics (Pro and Team).',
      },
      { type: 'go', to: 'analytics', label: 'Go to Analytics' },
    ],
    related: ['analytics/date-ranges', 'smart-cards/card-taps-and-analytics'],
  },
  {
    slug: 'link-clicks',
    title: 'Which links get clicked',
    summary: 'Use link engagement to decide what to keep on your profile.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'Advanced analytics ranks the links on your profile by clicks. Links nobody uses are good candidates to remove or move down.',
      },
      {
        type: 'steps',
        items: [
          'Open **Analytics** and look at link engagement.',
          'Open your profile’s **Links** tab.',
          'Reorder or remove links, then save.',
        ],
      },
    ],
    related: ['your-profile/links-and-socials', 'analytics/read-your-analytics'],
  },
]

export const privacyDiscovery: HelpArticle[] = [
  {
    slug: 'search-visibility-vs-link',
    title: 'Search visibility is not your link',
    summary: 'Hiding from search never breaks your profile link. They are separate settings.',
    updated: UPDATED,
    popular: true,
    body: [
      {
        type: 'p',
        text: 'There are two different things, and people often mix them up.',
      },
      {
        type: 'list',
        items: [
          '**Your profile link** (`/@yourname`) opens for anyone who has it, as long as the profile is **published**.',
          '**Search visibility** only decides whether you appear in Kedak people search and suggestions.',
        ],
      },
      {
        type: 'note',
        text: 'Switching off search visibility never breaks your link, your QR code or your card. Everything you have already shared keeps working.',
      },
      {
        type: 'p',
        text: 'To take a profile off the internet entirely, unpublish it instead.',
      },
      { type: 'go', to: 'privacy', label: 'Go to Privacy & discovery' },
    ],
    related: ['privacy-discovery/appear-in-people-search', 'your-profile/publish-or-unpublish'],
  },
  {
    slug: 'appear-in-people-search',
    title: 'Appear in (or hide from) people search',
    summary: 'Choose whether other Kedak users can find this profile.',
    updated: UPDATED,
    body: [
      {
        type: 'steps',
        items: [
          'Open **Privacy & discovery**.',
          'Choose the profile from the **Profile** menu if you have more than one.',
          'Turn **Show me in Kedak people search** on or off.',
          'Read **What this changes** and **How others see you** to check the result.',
        ],
      },
      {
        type: 'p',
        text: 'The setting is off by default for new profiles. Each profile has its own switch.',
      },
      { type: 'go', to: 'privacy', label: 'Go to Privacy & discovery' },
    ],
    related: ['privacy-discovery/search-visibility-vs-link', 'privacy-discovery/find-people'],
  },
  {
    slug: 'what-is-public',
    title: 'What is public on your profile',
    summary: 'Only what you add to a published profile is shown to visitors.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'A visitor sees the details, links, media and company information you have put on that profile. Your private notes, contacts and analytics are never shown.',
      },
      {
        type: 'p',
        text: 'The **What’s public** section on Privacy & discovery lists exactly what visitors can see, and **Open my public profile** lets you check it for yourself.',
      },
      {
        type: 'tip',
        text: 'Not comfortable sharing a phone number or address? Leave the field empty. A field you do not fill in is not shown.',
      },
      { type: 'go', to: 'privacy', label: 'Go to Privacy & discovery' },
    ],
    related: ['your-profile/edit-your-profile', 'privacy-discovery/search-visibility-vs-link'],
  },
  {
    slug: 'find-people',
    title: 'Find people on Kedak',
    summary: 'Search, filter and browse people who chose to be found.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: '**Discover people** lists published profiles whose owners switched on search visibility. Use the search box and filters, or browse **Suggested for you**.',
      },
      {
        type: 'note',
        text: 'If you have not switched on your own search visibility, Discover reminds you and links to Privacy & discovery.',
      },
      { type: 'go', to: 'discover', label: 'Go to Discover people' },
    ],
    related: ['privacy-discovery/appear-in-people-search'],
  },
]
