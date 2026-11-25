/**
 * Kedak smart (NFC) cards: which card opens which profile, and for teams which member holds it.
 *
 * API (docs/networking-api-requirements.md#nfc-cards): GET /connect/cards, GET /connect/cards/{id},
 * POST /connect/cards (register by serial), PATCH /connect/cards/{id} (label, profileId, memberId),
 * POST /connect/cards/{id}/status (lose / deactivate / reactivate), DELETE /connect/cards/{id}.
 * Taps: the card's fixed URL /c/{serial} is answered by the API (302 to the profile); the SPA
 * fallback page uses GET /connect/public/cards/{serial} (same rules, JSON).
 * Serials are encoded once at production (cards are programmed with their fixed /c/{serial}
 * URL, so reassigning a card only changes where its URL redirects; no NFC write).
 *
 * Core functions are used by the sharing module (my cards) and the team module (team cards).
 */
import type { CardStatus, NfcCard } from '../types/network'
import { ServiceError } from './errors'
import { del, get, patch, post } from './http'

const SERIAL_RULE = /^KD-NFC-\d{6}$/
export const MAX_CARD_LABEL = 40
const FINISHES: NfcCard['finish'][] = ['Black', 'Silver', 'Gold', 'Signature']

/** Serial as the user typed it, tidied: trimmed, upper case, "kdnfc048213" → "KD-NFC-048213". */
export function normaliseSerial(value: string): string {
  const compact = value.trim().toUpperCase().replace(/[\s-]/g, '')
  const match = /^KDNFC(\d{6})$/.exec(compact)
  return match ? `KD-NFC-${match[1]}` : value.trim().toUpperCase()
}

/** Empty string when the serial is valid, otherwise the field message. */
export function validateSerial(value: string): string {
  if (!value.trim()) return 'Enter the serial printed on the back of the card.'
  if (!SERIAL_RULE.test(normaliseSerial(value))) return 'Use the format KD-NFC-000000.'
  return ''
}

export function validateCardLabel(value: string): string {
  if (value.trim().length > MAX_CARD_LABEL) {
    return `Keep the name under ${MAX_CARD_LABEL} characters.`
  }
  return ''
}

/**
 * Display guess only (e.g. a preview before registering). The real finish comes from the
 * production record the API looks the serial up in.
 */
export function finishForSerial(serial: string): NfcCard['finish'] {
  const digits = Number(serial.replace(/\D/g, '')) || 0
  return FINISHES[digits % FINISHES.length]!
}

interface CardPage {
  data: NfcCard[]
  nextCursor: string | null
}

/** Every card the account manages (follows the cursor; cards per account are few). */
export async function listCards(): Promise<NfcCard[]> {
  const cards: NfcCard[] = []
  let cursor: string | null = null
  do {
    const page: CardPage = await get<CardPage>('/connect/cards', {
      limit: 100,
      ...(cursor ? { cursor } : {}),
    })
    cards.push(...page.data)
    cursor = page.nextCursor
  } while (cursor)
  return cards
}

export function getCard(id: string): Promise<NfcCard> {
  return get<NfcCard>(`/connect/cards/${encodeURIComponent(id)}`)
}

/** Register a card from the serial printed on it (e.g. KD-NFC-048213). */
export async function registerCard(input: {
  serial: string
  label: string
  profileId: string | null
}): Promise<NfcCard> {
  const serial = normaliseSerial(input.serial)
  const serialProblem = validateSerial(serial)
  if (serialProblem) {
    throw new ServiceError(
      'Enter the serial printed on the back of the card, like KD-NFC-048213.',
      'invalid',
      { serial: serialProblem },
    )
  }
  const labelProblem = validateCardLabel(input.label)
  if (labelProblem) throw new ServiceError(labelProblem, 'invalid', { label: labelProblem })
  const label = input.label.trim()
  return post<NfcCard>('/connect/cards', {
    serial,
    ...(label ? { label } : {}),
    ...(input.profileId ? { profileId: input.profileId } : {}),
  })
}

const ACTION_FOR_STATUS: Record<CardStatus, CardAction> = {
  lost: 'lose',
  deactivated: 'deactivate',
  active: 'reactivate',
  unassigned: 'reactivate',
}

/**
 * Label, profile and member go through PATCH. A `status` in the patch (team screens) is sent
 * as the matching status action; the server applies the transition rules.
 */
export async function updateCard(
  id: string,
  changes: Partial<Pick<NfcCard, 'label' | 'profileId' | 'memberId' | 'status'>>,
): Promise<NfcCard> {
  const { status, ...fields } = changes
  if (fields.label !== undefined) {
    const problem = validateCardLabel(fields.label)
    if (problem) throw new ServiceError(problem, 'invalid', { label: problem })
  }
  let card: NfcCard | null = null
  if (Object.keys(fields).length) {
    card = await patch<NfcCard>(`/connect/cards/${encodeURIComponent(id)}`, fields)
  }
  if (status) {
    const current = card ?? (await getCard(id))
    const wanted = ACTION_FOR_STATUS[status]
    if (cardActions(current).includes(wanted)) card = await setCardStatus(id, wanted)
    else card = current
  }
  return card ?? getCard(id)
}

export function removeCard(id: string): Promise<void> {
  return del(`/connect/cards/${encodeURIComponent(id)}`)
}

// --- Status rules (sharing module) -------------------------------------------------------

export type CardAction = 'lose' | 'deactivate' | 'reactivate'

/**
 * Which status changes a card allows (the API enforces the same, 409 `invalid_transition`):
 * - active / unassigned → lose (the URL shows "card reported lost") or deactivate (stops working)
 * - lost / deactivated → reactivate (active when it has a profile or member, else unassigned)
 */
export function cardActions(card: Pick<NfcCard, 'status'>): CardAction[] {
  if (card.status === 'lost' || card.status === 'deactivated') return ['reactivate']
  return ['lose', 'deactivate']
}

export function statusAfter(
  card: Pick<NfcCard, 'status' | 'profileId' | 'memberId'>,
  action: CardAction,
): CardStatus {
  if (!cardActions(card).includes(action)) {
    throw new ServiceError(
      'That change isn’t possible for this card right now.',
      'invalid_transition',
    )
  }
  if (action === 'lose') return 'lost'
  if (action === 'deactivate') return 'deactivated'
  return card.profileId || card.memberId ? 'active' : 'unassigned'
}

export function setCardStatus(id: string, action: CardAction): Promise<NfcCard> {
  return post<NfcCard>(`/connect/cards/${encodeURIComponent(id)}/status`, { action })
}

/** The fixed URL programmed on the card; the redirect service sends it to the chosen profile. */
export function cardUrl(serial: string, origin = window.location.origin): string {
  return `${origin}/c/${serial}`
}

// --- Public: the card's fixed URL (/c/{serial}) ------------------------------------------

export type CardRedirect =
  | { kind: 'profile'; slug: string }
  | { kind: 'unavailable'; reason: 'unknown' | 'unassigned' | 'lost' | 'deactivated' }

/**
 * Where a tapped card goes (no session needed). The API counts the tap and returns the assigned
 * profile's slug, or why the card can't open anything.
 */
export function resolveCard(rawSerial: string): Promise<CardRedirect> {
  return get<CardRedirect>(
    `/connect/public/cards/${encodeURIComponent(normaliseSerial(rawSerial))}`,
  )
}
