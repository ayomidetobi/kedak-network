import type { Profile } from '../../types/network'

/** Profile editor tab that edits a field (route 'profile-edit' with ?tab=). */
export type EditTab = 'details' | 'links' | 'media' | 'lead-capture' | 'company' | 'team'

export interface PublicField {
  key: string
  label: string
  icon: string
  shown: boolean
  /** Short detail: the value or a count ("3 links"). */
  detail: string
  tab: EditTab
}

function count(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`
}

/** Every field the public page (/@slug) can show, and whether this profile shows it. */
export function publicFields(profile: Profile): PublicField[] {
  const text = (key: string, label: string, icon: string, value: string): PublicField => ({
    key,
    label,
    icon,
    shown: value.trim().length > 0,
    detail: value.trim(),
    tab: 'details',
  })
  const list = (
    key: string,
    label: string,
    icon: string,
    n: number,
    unit: string,
    tab: EditTab,
  ): PublicField => ({
    key,
    label,
    icon,
    shown: n > 0,
    detail: n > 0 ? count(n, unit) : '',
    tab,
  })
  const company = profile.companyProfile
  return [
    text('name', 'Name', 'pi pi-user', profile.fullName),
    {
      key: 'photo',
      label: 'Photo',
      icon: 'pi pi-image',
      shown: Boolean(profile.photoUrl),
      detail: '',
      tab: 'details',
    },
    text('title', 'Job title', 'pi pi-briefcase', profile.jobTitle),
    text('company', 'Company', 'pi pi-building', profile.company),
    { ...text('bio', 'Bio', 'pi pi-align-left', profile.bio), detail: '' },
    text('email', 'Email', 'pi pi-envelope', profile.email),
    text('phone', 'Phone', 'pi pi-phone', profile.phone),
    text('website', 'Website', 'pi pi-globe', profile.website),
    text('location', 'Location', 'pi pi-map-marker', profile.location),
    list('social', 'Social links', 'pi pi-share-alt', profile.socialLinks.length, 'link', 'links'),
    list('custom', 'Custom links', 'pi pi-link', profile.customLinks.length, 'link', 'links'),
    list('gallery', 'Gallery', 'pi pi-images', profile.gallery.length, 'image', 'media'),
    list('videos', 'Videos', 'pi pi-video', profile.videos.length, 'video', 'media'),
    list('files', 'Files', 'pi pi-file', profile.files.length, 'file', 'media'),
    {
      key: 'company-profile',
      label: 'Company profile',
      icon: 'pi pi-building-columns',
      shown: Boolean(company.name.trim() || company.description.trim()),
      detail: company.name.trim(),
      tab: 'company',
    },
    {
      key: 'team',
      label: 'Team directory',
      icon: 'pi pi-users',
      shown: profile.showTeam,
      detail: '',
      tab: 'team',
    },
    {
      key: 'lead-capture',
      label: 'Lead capture form',
      icon: 'pi pi-inbox',
      shown: profile.leadCapture.enabled,
      detail: '',
      tab: 'lead-capture',
    },
  ]
}

/** Labels for the public-fields skeleton (static content renders while loading). */
export const PUBLIC_FIELD_LABELS = [
  ['Name', 'pi pi-user'],
  ['Photo', 'pi pi-image'],
  ['Job title', 'pi pi-briefcase'],
  ['Company', 'pi pi-building'],
  ['Bio', 'pi pi-align-left'],
  ['Email', 'pi pi-envelope'],
  ['Phone', 'pi pi-phone'],
  ['Website', 'pi pi-globe'],
  ['Location', 'pi pi-map-marker'],
  ['Social links', 'pi pi-share-alt'],
  ['Custom links', 'pi pi-link'],
  ['Gallery', 'pi pi-images'],
  ['Videos', 'pi pi-video'],
  ['Files', 'pi pi-file'],
  ['Company profile', 'pi pi-building-columns'],
  ['Team directory', 'pi pi-users'],
  ['Lead capture form', 'pi pi-inbox'],
] as const
