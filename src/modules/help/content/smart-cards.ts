import type { HelpArticle } from '../types'

const UPDATED = '2026-11-24'

export const smartCards: HelpArticle[] = [
  {
    slug: 'how-cards-work',
    title: 'How smart cards work',
    summary: 'Each card holds a fixed link that redirects to the profile you choose.',
    updated: UPDATED,
    popular: true,
    body: [
      {
        type: 'p',
        text: 'A Kedak metal card carries a link that never changes, in the form `/c/` followed by the card’s serial number. When someone taps it, Kedak Connect counts the tap and sends them to the profile you chose for that card.',
      },
      { type: 'h', text: 'Why it works this way' },
      {
        type: 'list',
        items: [
          'You can **switch profiles** any time without touching the card.',
          'Changing your username does **not** break the card.',
          'Every tap is counted and shows in Analytics as an **NFC** visit.',
          'A lost card can be switched off.',
        ],
      },
      { type: 'go', to: 'nfc-cards', label: 'Go to Smart cards' },
    ],
    related: [
      'smart-cards/register-a-card',
      'smart-cards/choose-what-a-card-opens',
      'smart-cards/lost-or-deactivated',
    ],
  },
  {
    slug: 'register-a-card',
    title: 'Register a new card',
    summary: 'Add the serial number from the back of your card.',
    updated: UPDATED,
    body: [
      {
        type: 'steps',
        items: [
          'Open **Smart cards**.',
          'In **Register a card**, enter the serial printed on the back, which looks like `KD-NFC-000000`.',
          'Choose the profile the card should open.',
          'Register the card. It appears in **My cards**, marked Active.',
        ],
      },
      {
        type: 'note',
        text: 'Your card’s serial is already tied to its link. Registering links it to your account, so you can pick its profile and see its taps.',
      },
      { type: 'go', to: 'nfc-cards', label: 'Go to Smart cards' },
      {
        type: 'p',
        text: 'Do not have a card yet? You can order one from the Kedak shop. The link in the footer of this site takes you there.',
      },
    ],
    related: ['smart-cards/how-cards-work', 'smart-cards/choose-what-a-card-opens'],
  },
  {
    slug: 'choose-what-a-card-opens',
    title: 'Choose what a card opens',
    summary: 'Point a card at a different profile in a couple of clicks.',
    updated: UPDATED,
    body: [
      {
        type: 'steps',
        items: [
          'Open **Smart cards** and choose the card.',
          'In **What this card opens**, pick a profile under **Opens profile**.',
          'The change is saved straight away. The next tap goes to the new profile.',
        ],
      },
      {
        type: 'p',
        text: 'You can also rename a card in **Card name**, so you can tell your cards apart.',
      },
      {
        type: 'tip',
        text: 'Giving cards to colleagues? Name each one after the person, then reassign it if they move on.',
      },
    ],
    related: ['your-profile/multiple-profiles', 'teams/team-cards'],
  },
  {
    slug: 'lost-or-deactivated',
    title: 'Lost, stolen or deactivated cards',
    summary: 'Stop a card showing your profile, and turn it back on if you find it.',
    updated: UPDATED,
    popular: true,
    body: [
      {
        type: 'p',
        text: 'Open the card and use its **Status** section. There are three choices.',
      },
      {
        type: 'list',
        items: [
          '**Mark as lost:** taps show a “card reported lost” page instead of your profile.',
          '**Deactivate:** taps will not open your profile until you reactivate the card.',
          '**Reactivate:** puts the card back to normal.',
        ],
      },
      {
        type: 'note',
        text: 'You will be asked to confirm before a card is marked lost or deactivated. **Remove card** takes it off your account altogether.',
      },
      { type: 'go', to: 'nfc-cards', label: 'Go to Smart cards' },
    ],
    related: ['smart-cards/how-cards-work', 'teams/team-cards'],
  },
  {
    slug: 'card-taps-and-analytics',
    title: 'Where card taps show up',
    summary: 'Tap counts on each card, and NFC visits in Analytics.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'Each card shows its **Taps**, its **Last tap** and when it was **Registered**. The cards page also totals taps across all your cards.',
      },
      {
        type: 'p',
        text: 'In Analytics, taps count as visits from the **NFC** source, so you can compare them with QR scans, links and wallet passes.',
      },
      { type: 'go', to: 'analytics', label: 'Go to Analytics' },
    ],
    related: ['analytics/traffic-sources', 'smart-cards/how-cards-work'],
  },
]
