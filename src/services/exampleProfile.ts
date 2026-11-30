/**
 * The built-in example shown at /@example (the landing hero art and the 404 page's "See an example
 * profile"). Every section is filled in so visitors see everything a profile can hold. Static
 * content in the frontend: not stored on the API, never counted in analytics.
 *
 * Media lives in public/media/example/ (photo and logo are illustrations, not a real person) and
 * on Kedak's Cloudinary (stills from the Kedak ad). Contact details are Kedak's real support
 * channels, so a visitor who taps "Call" or "Email" reaches Kedak, never a stranger.
 */
import type { Profile } from '../types/network'

const CREATED = '2026-01-01T00:00:00.000Z'
const MEDIA = '/media/example'
/** A still from the Kedak ad on Cloudinary, at second `at`, 800px square. */
const adStill = (at: number) =>
  `https://res.cloudinary.com/dihwzqias/video/upload/so_${at},w_800,q_auto/KEDAK_ADS_vwuwgr.jpg`

export function exampleProfile(): Profile {
  return {
    id: 'prf_example',
    slug: 'example',
    label: 'Main',
    isPrimary: true,
    isPublished: true,
    discoverable: false,
    fullName: 'Sam Rivers',
    jobTitle: 'Head of Partnerships',
    company: 'Kedak Tech',
    bio: 'I help teams turn every handshake into a relationship. Tap or scan my card, connect, follow up.',
    photoUrl: `${MEDIA}/sam-rivers.svg`,
    email: 'support@kedak.site',
    phone: '+351 960 266 915',
    website: 'https://kedak.site',
    location: 'Lisbon, Portugal',
    industry: 'Technology',
    branding: {
      accent: '#c4622d',
      cardTone: 'dark',
      cardStyle: 'default',
      coverUrl: `${MEDIA}/cover.webp`,
      logoUrl: `${MEDIA}/kedak-logo.svg`,
    },
    socialLinks: [
      { id: 'soc_ex1', platform: 'linkedin', value: 'https://linkedin.com/company/kedak' },
      { id: 'soc_ex2', platform: 'instagram', value: '@kedak_tech' },
      { id: 'soc_ex3', platform: 'youtube', value: 'https://www.youtube.com/@NgKedak' },
      { id: 'soc_ex4', platform: 'x', value: '@kedakcard' },
      { id: 'soc_ex5', platform: 'whatsapp', value: '+351960266915' },
    ],
    customLinks: [
      {
        id: 'lnk_ex1',
        title: 'Order a metal card',
        url: 'https://kedak-card.netlify.app',
        icon: 'pi pi-credit-card',
      },
      {
        id: 'lnk_ex2',
        title: 'Book a demo',
        url: 'https://kedak.site/demo',
        icon: 'pi pi-calendar',
      },
      {
        id: 'lnk_ex3',
        title: 'Plans and pricing',
        url: 'https://kedak.site/pricing',
        icon: 'pi pi-tag',
      },
      {
        id: 'lnk_ex4',
        title: 'Help center',
        url: 'https://kedak.site/help',
        icon: 'pi pi-question-circle',
      },
    ],
    gallery: [
      {
        id: 'img_ex1',
        url: `${MEDIA}/kedak-tech-card.webp`,
        caption: 'Tap the Kedak card on any phone',
      },
      { id: 'img_ex2', url: adStill(2), caption: 'An NFC chip inside every metal card' },
      { id: 'img_ex3', url: `${MEDIA}/paper-cards.webp`, caption: 'Paper cards with a QR code' },
      { id: 'img_ex4', url: adStill(8), caption: 'One tap, instant connection' },
      { id: 'img_ex5', url: adStill(18), caption: 'Premium designs, fully customisable' },
      { id: 'img_ex6', url: `${MEDIA}/how-it-works.webp`, caption: 'How it works in 3 steps' },
    ],
    videos: [
      {
        id: 'vid_ex1',
        title: 'Kedak cards in action',
        url: 'https://www.youtube.com/watch?v=ks-tP0fFYCU',
      },
    ],
    files: [
      {
        id: 'fil_ex1',
        name: 'Kedak Connect overview.pdf',
        size: 270594,
        type: 'application/pdf',
        url: `${MEDIA}/kedak-connect-overview.pdf`,
      },
    ],
    leadCapture: {
      enabled: true,
      headline: 'Let’s stay in touch',
      fields: { phone: true, company: true, jobTitle: true, message: true },
      autoPrompt: false,
    },
    companyProfile: {
      name: 'Kedak Tech',
      description:
        'Metal NFC cards, paper business cards and digital profiles that make networking effortless. One tap or scan shares who you are; every lead lands in one workspace.',
      website: 'https://kedak.site',
      industry: 'Technology',
      size: '11–50 people',
      address: 'Lisbon, Portugal',
      logoUrl: `${MEDIA}/kedak-logo.svg`,
    },
    showTeam: false,
    createdAt: CREATED,
    updatedAt: CREATED,
  }
}
