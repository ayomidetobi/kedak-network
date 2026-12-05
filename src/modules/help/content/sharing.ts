import type { HelpArticle } from '../types'

const UPDATED = '2026-11-24'

export const sharing: HelpArticle[] = [
  {
    slug: 'qr-code-and-link',
    title: 'Share your QR code and profile link',
    summary: 'Copy your link, show your QR code or download it as an image.',
    updated: UPDATED,
    popular: true,
    body: [
      {
        type: 'p',
        text: 'The **QR code & link** page is the fastest way to share without a card. It shows your profile link, a QR code and a **Share profile** button.',
      },
      { type: 'h', text: 'Copy your link or download the code' },
      {
        type: 'steps',
        items: [
          'Open **QR code & link**.',
          'If you have more than one profile, choose which one.',
          'Copy the link, or choose **Download PNG** to save the QR code.',
        ],
      },
      { type: 'h', text: 'Scans and printing' },
      {
        type: 'p',
        text: 'Every scan is counted in Analytics as a visit from **QR**.',
      },
      {
        type: 'tip',
        text: 'Test your QR code with your own phone before you print it anywhere.',
      },
      { type: 'go', to: 'share', label: 'Go to QR code & link' },
    ],
    related: ['sharing/style-your-qr-code', 'analytics/traffic-sources', 'sharing/wallet-passes'],
  },
  {
    slug: 'style-your-qr-code',
    title: 'Style your QR code',
    summary: 'Custom colours, the Kedak mark and a print-ready table card. Pro and Team.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'QR styling is part of Pro and Team. On the QR code & link page you can change colours, add the Kedak mark and download a print-ready card for a table or desk.',
      },
      {
        type: 'steps',
        items: [
          'Open **QR code & link**.',
          'Change the colours and options in the style panel.',
          'Check the contrast. Dark on light scans best.',
          'Download the PNG. **Reset style** goes back to the default.',
        ],
      },
      {
        type: 'note',
        text: 'Low contrast or very light colours can make a code hard to scan. When in doubt, keep it simple.',
      },
      {
        type: 'p',
        text: '**Brand colour** uses the accent from your profile’s Branding tab, and it’s the starting colour on Pro and Team. If you change your accent later, the code follows it. The table card uses your brand colour too. If the colour is too light to scan, the code is drawn in ink.',
      },
    ],
    related: ['sharing/qr-code-and-link', 'plans-billing/compare-plans'],
  },
  {
    slug: 'wallet-passes',
    title: 'Add your profile to Apple or Google Wallet',
    summary: 'Keep your QR code on your phone for events, ready without opening an app.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'A wallet pass shows your profile QR code and name from your phone’s wallet. It is included in Pro and Team.',
      },
      { type: 'go', to: 'wallet', label: 'Go to Wallet pass' },
      {
        type: 'steps',
        items: [
          'Open **Wallet pass**.',
          'Choose **Apple Wallet** on an iPhone or **Google Wallet** on Android.',
          'Add the pass when your phone asks.',
        ],
      },
      {
        type: 'note',
        text: 'Creating passes needs the Kedak Connect server. While the app is in preview, the page tells you that wallet passes arrive with the API rather than pretending to make one.',
      },
    ],
    related: ['sharing/qr-code-and-link', 'plans-billing/checkout-and-the-api'],
  },
  {
    slug: 'email-signature',
    title: 'Create an email signature',
    summary: 'A branded signature that links to your profile, for Gmail, Outlook and Apple Mail.',
    updated: UPDATED,
    popular: true,
    body: [
      {
        type: 'steps',
        items: [
          'Open **Email signature**.',
          'Check your details and choose a design.',
          'Choose **Save signature**. **Reset from profile** brings back your profile details.',
          'Choose **Copy signature** (or **Download .html**).',
          'Paste it into your email app’s signature settings.',
        ],
      },
      {
        type: 'p',
        text: 'The page has an **Add it to your email** section with notes for each app. Visits from your signature are counted in Analytics as **Email signature**.',
      },
      {
        type: 'tip',
        text: 'Send yourself a test email and open it on your phone. Some apps hide images until you allow them, so your name and link should still make sense without the picture.',
      },
      { type: 'go', to: 'email-signature', label: 'Go to Email signature' },
    ],
    related: ['analytics/traffic-sources', 'sharing/qr-code-and-link'],
  },
  {
    slug: 'virtual-backgrounds',
    title: 'Use a virtual background on video calls',
    summary: 'A branded background with your name and QR code for Zoom, Teams and Meet.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'Virtual backgrounds are part of Pro and Team. Each one shows your name and a QR code to your profile. The **Brand** template uses the accent from your profile’s Branding tab, and the other templates pick up its highlights.',
      },
      {
        type: 'steps',
        items: [
          'Open **Virtual backgrounds**.',
          'Pick a template and adjust the options.',
          'Check the preview, then choose **Download PNG**.',
          'In Zoom, Teams or Google Meet, add the image as a custom background.',
        ],
      },
      {
        type: 'tip',
        text: 'Video can flip the image, so test it. Most apps have a “mirror” setting you can turn off, so the QR code reads correctly to others.',
      },
      { type: 'go', to: 'backgrounds', label: 'Go to Virtual backgrounds' },
    ],
    related: ['sharing/qr-code-and-link', 'plans-billing/compare-plans'],
  },
]
