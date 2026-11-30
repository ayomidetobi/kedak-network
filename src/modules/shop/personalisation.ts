import type {
  NameLogoPersonalisation,
  PersonalisationType,
  ProfilePersonalisation,
  UploadedLogo,
} from './types'

/** Limits from the contract (the API checks them again: personalisation_required). */
export const NAME_MAX = 22
export const PROFILE_FIELD_MAX = 60
export const PROFILE_URL_MAX = 200

/** What the personalisation form edits, for every type. */
export interface PersonalisationDraft {
  name: string
  logo: UploadedLogo | null
  fullName: string
  jobTitle: string
  company: string
  profileUrl: string
}

export function emptyDraft(): PersonalisationDraft {
  return { name: '', logo: null, fullName: '', jobTitle: '', company: '', profileUrl: '' }
}

function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && Boolean(url.hostname)
  } catch {
    return false
  }
}

/** Field errors keyed by draft field (`form` for "at least one of name or logo"). */
export function validateDraft(
  type: PersonalisationType,
  draft: PersonalisationDraft,
): Record<string, string> {
  const errors: Record<string, string> = {}
  if (type === 'name-logo') {
    if (draft.name.trim().length > NAME_MAX) errors.name = `Up to ${NAME_MAX} characters.`
    if (!draft.name.trim() && !draft.logo) errors.form = 'Add a name or upload a logo to continue.'
  }
  if (type === 'profile') {
    if (!draft.fullName.trim()) errors.fullName = 'Enter the name to print.'
    for (const key of ['fullName', 'jobTitle', 'company'] as const) {
      if (draft[key].trim().length > PROFILE_FIELD_MAX)
        errors[key] = `Up to ${PROFILE_FIELD_MAX} characters.`
    }
    const url = draft.profileUrl.trim()
    if (url && (url.length > PROFILE_URL_MAX || !isHttpsUrl(url)))
      errors.profileUrl = 'Use a full https:// link, e.g. https://kedak.site/@ana.'
  }
  return errors
}

/** The API value for the draft (only filled fields). */
export function draftToPersonalisation(
  type: PersonalisationType,
  draft: PersonalisationDraft,
): NameLogoPersonalisation | ProfilePersonalisation | null {
  if (type === 'name-logo') {
    const value: NameLogoPersonalisation = {}
    if (draft.name.trim()) value.name = draft.name.trim()
    if (draft.logo) value.logoUploadId = draft.logo.id
    return value
  }
  if (type === 'profile') {
    const value: ProfilePersonalisation = { fullName: draft.fullName.trim() }
    if (draft.jobTitle.trim()) value.jobTitle = draft.jobTitle.trim()
    if (draft.company.trim()) value.company = draft.company.trim()
    if (draft.profileUrl.trim()) value.profileUrl = draft.profileUrl.trim()
    return value
  }
  return null
}

export const PERSONALISATION_LABELS: Record<PersonalisationType, string> = {
  none: 'Ready to use',
  'name-logo': 'Your name and/or logo',
  profile: 'Your details on the card',
}
