/**
 * The built-in example shown at /@example (the landing hero art and the 404 page's "See an example profile"). Static content in
 * the frontend: not stored on the API, never counted in analytics.
 */
import type { Profile } from '../types/network'

const CREATED = '2026-01-01T00:00:00.000Z'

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
    photoUrl: null,
    email: 'sam@kedak.site',
    phone: '+351 912 000 111',
    website: 'https://kedak.site',
    location: 'Lisbon, Portugal',
    industry: '',
    branding: {
      accent: '#c4622d',
      cardTone: 'dark',
      cardStyle: 'default',
      coverUrl: null,
      logoUrl: null,
    },
    socialLinks: [
      { id: 'soc_ex1', platform: 'linkedin', value: 'https://linkedin.com/company/kedak' },
      { id: 'soc_ex2', platform: 'instagram', value: '@kedak.card' },
      { id: 'soc_ex3', platform: 'x', value: '@kedakcard' },
      { id: 'soc_ex4', platform: 'whatsapp', value: '+351912000111' },
    ],
    customLinks: [
      {
        id: 'lnk_ex1',
        title: 'Order a metal card',
        url: 'https://kedak-card.netlify.app',
        icon: 'pi pi-credit-card',
      },
      { id: 'lnk_ex2', title: 'Book a call', url: 'https://cal.com/kedak', icon: 'pi pi-calendar' },
    ],
    gallery: [],
    videos: [],
    files: [],
    leadCapture: {
      enabled: true,
      headline: 'Let’s stay in touch',
      fields: { phone: true, company: true, jobTitle: false, message: true },
      autoPrompt: false,
    },
    companyProfile: {
      name: 'Kedak Tech',
      description: 'Metal NFC cards and digital profiles that make networking effortless.',
      website: 'https://kedak.site',
      industry: 'Technology',
      size: '11–50 people',
      address: 'Lisbon, Portugal',
      logoUrl: null,
    },
    showTeam: false,
    createdAt: CREATED,
    updatedAt: CREATED,
  }
}
