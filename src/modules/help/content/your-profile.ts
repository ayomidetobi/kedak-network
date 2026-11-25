import type { HelpArticle } from '../types'

const UPDATED = '2026-11-24'

export const yourProfile: HelpArticle[] = [
  {
    slug: 'edit-your-profile',
    title: 'Edit your profile',
    summary: 'Change your details and see a live preview before you save.',
    updated: UPDATED,
    popular: true,
    body: [
      {
        type: 'p',
        text: 'The profile editor is split into tabs: **Details**, **Branding**, **Links**, **Media**, **Lead capture**, **Company** and **Team**. A live phone preview beside the form shows your changes as you type.',
      },
      {
        type: 'steps',
        items: [
          'Open **My profiles** and choose the profile you want to edit.',
          'Pick a tab and change what you need.',
          'Check the preview.',
          'Choose **Save** in the bar at the bottom. **Discard** throws away your changes.',
        ],
      },
      {
        type: 'note',
        text: 'If you leave with unsaved changes, Kedak Connect asks before closing the editor.',
      },
      { type: 'go', to: 'profiles', label: 'Go to My profiles' },
    ],
    related: [
      'your-profile/choose-your-username',
      'your-profile/links-and-socials',
      'your-profile/publish-or-unpublish',
    ],
  },
  {
    slug: 'choose-your-username',
    title: 'Choose your username',
    summary: 'Your username is the end of your profile link. Pick one you can keep.',
    updated: UPDATED,
    popular: true,
    body: [
      {
        type: 'p',
        text: 'Your profile link is `/@` followed by your username. If your username is `ada`, your link is `/@ada`.',
      },
      { type: 'h', text: 'Change your username' },
      {
        type: 'steps',
        items: [
          'Open your profile and stay on the **Details** tab.',
          'Edit the **Username** field. Use letters, numbers and hyphens.',
          'Save. If the name is taken you will be asked to choose another.',
        ],
      },
      { type: 'h', text: 'Before you change it' },
      {
        type: 'warning',
        text: 'Changing your username changes your link. Anywhere you have already shared the old link, such as printed material or old emails, will stop working. Choose carefully, and change it rarely.',
      },
      {
        type: 'tip',
        text: 'Your Kedak card does not depend on your username. It uses its own fixed link, so a card keeps working after a change.',
      },
    ],
    related: ['smart-cards/how-cards-work', 'sharing/qr-code-and-link'],
  },
  {
    slug: 'links-and-socials',
    title: 'Add links and social profiles',
    summary: 'Point visitors to your website, socials and anything else.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'Use the **Links** tab for social profiles and custom links.',
      },
      {
        type: 'steps',
        items: [
          'Open the **Links** tab on your profile.',
          'Fill in the social profiles you use.',
          'Add custom links with a label and a web address, for example a booking page.',
          'Use the arrows beside a link to change its order. The top link is seen first.',
          'Save.',
        ],
      },
      {
        type: 'tip',
        text: 'Keep it short. Three to six links get more clicks than twenty. Analytics shows which ones people use.',
      },
      { type: 'go', to: 'analytics', label: 'Go to Analytics' },
    ],
    related: ['analytics/link-clicks', 'your-profile/edit-your-profile'],
  },
  {
    slug: 'branding',
    title: 'Colours, cover image and logo',
    summary: 'Make your profile look like your business. Pro and Team plans.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'The **Branding** tab lets you set your own accent colour, a cover image and a logo. It is included in Pro and Team.',
      },
      {
        type: 'steps',
        items: [
          'Open the **Branding** tab.',
          'Choose an accent colour.',
          'Upload a cover image and a logo.',
          'Check the preview, then save.',
        ],
      },
      {
        type: 'note',
        text: 'On Free, this tab shows an upgrade prompt instead. Your profile still looks good with the Kedak defaults.',
      },
      {
        type: 'p',
        text: 'Paid plans can also hide the small “Made with Kedak Connect” badge at the bottom of your public profile.',
      },
    ],
    related: ['plans-billing/compare-plans', 'your-profile/photo-gallery-videos-files'],
  },
  {
    slug: 'photo-gallery-videos-files',
    title: 'Photo gallery, videos and files',
    summary: 'Show your work and offer downloads from your profile.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'The **Media** tab holds your gallery images, embedded videos and downloadable files. It is part of Pro and Team.',
      },
      {
        type: 'list',
        items: [
          '**Gallery:** up to 24 images on Pro and Team. Visitors can open them full screen.',
          '**Videos:** paste a video link and it is embedded on your profile.',
          '**Files:** share a brochure, CV or price list as a download.',
        ],
      },
      {
        type: 'tip',
        text: 'Use compressed images. Your profile loads quickly on mobile data when pictures are small.',
      },
      {
        type: 'note',
        text: 'The Free plan does not include gallery images.',
      },
    ],
    related: ['your-profile/branding', 'plans-billing/limits-explained'],
  },
  {
    slug: 'multiple-profiles',
    title: 'Create more than one profile',
    summary: 'Keep work, speaking and side projects separate.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'Each profile has its own username, details, links and lead form. A Kedak card can open any one of them.',
      },
      {
        type: 'steps',
        items: [
          'Open **My profiles**.',
          'Choose **New profile**.',
          'Give it a label and a username, then create it.',
          'Fill in its details and publish it.',
        ],
      },
      {
        type: 'p',
        text: 'Free includes 1 profile, Pro includes 5 and Team includes 3 per member. At your limit the button reads **More profiles** and takes you to the plans page.',
      },
      { type: 'go', to: 'profiles', label: 'Go to My profiles' },
    ],
    related: ['plans-billing/limits-explained', 'smart-cards/choose-what-a-card-opens'],
  },
  {
    slug: 'publish-or-unpublish',
    title: 'Publish or unpublish a profile',
    summary: 'The published switch decides whether your link works at all.',
    updated: UPDATED,
    body: [
      {
        type: 'p',
        text: 'A published profile opens for anyone who has the link. An unpublished one does not open for visitors. Use this switch for a draft you are not ready to show.',
      },
      {
        type: 'steps',
        items: [
          'Open the profile in the editor.',
          'Choose **Publish now** (or switch it off to unpublish).',
          'Open **View public page** to check the result.',
        ],
      },
      {
        type: 'note',
        text: 'This is different from hiding yourself from people search. Search visibility never affects your link. See “Search visibility is not your link”.',
      },
    ],
    related: ['privacy-discovery/search-visibility-vs-link', 'your-profile/edit-your-profile'],
  },
]
