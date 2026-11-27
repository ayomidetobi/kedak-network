/**
 * Kedak smart (NFC) cards: which card opens which profile, and for teams which member holds it.
 *
 * API (docs/networking-api-requirements.md#nfc-cards): GET /connect/cards, GET /connect/cards/{id},
 * POST /connect/cards (claim with the activation code or a tapped card's token),
 * POST /connect/cards/activation (can I add this tapped card?), PATCH /connect/cards/{id} (label,
 * profileId, memberId), POST /connect/cards/{id}/status (lose / deactivate / reactivate),
 * DELETE /connect/cards/{id}.
 * Taps: each chip holds an unguessable URL /c/{token}. The SPA page /c/:token asks
 * GET /connect/public/cards/{token} (profile slug, or "unavailable" with no reason given).
 * The serial (KD-XXXX-XXXX) is only a support id: it never claims or opens a card.
 *
 * Core functions are used by the sharing module (my cards) and the team module (team cards).
 */
import type { CardStatus, NfcCard } from '../types/network'
import { ServiceError } from './errors'
import { del, get, patch, post } from './http'

export const MAX_CARD_LABEL = 40
/** Activation codes use this alphabet (no 0/O, 1/I/L look-alikes), 12 characters. */
const CODE_RULE = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{12}$/
/** The token in a card URL /c/{token}: 22 letters and digits. */
const TOKEN_RULE = /^[0-9A-Za-z]{22}$/

/** What the customer typed, tidied for display: "abcd efgh jkmn" → "ABCD-EFGH-JKMN". */
export function formatActivationCode(value: string): string {
  const compact = value.toUpperCase().replace(/[\s\-_.]/g, '')
  if (compact.length !== 12) return value.trim().toUpperCase()
  return `${compact.slice(0, 4)}-${compact.slice(4, 8)}-${compact.slice(8)}`
}

/**
 * Empty string when the code could be valid, otherwise the field message. Only the shape is
 * checked here; whether it matches a card is the server's answer (one generic error).
 */
export function validateActivationCode(value: string): string {
  if (!value.trim()) return 'Enter the activation code from your card’s packaging.'
  const compact = value.toUpperCase().replace(/[\s\-_.]/g, '')
  if (!CODE_RULE.test(compact)) return 'The code has 12 letters and numbers, like ABCD-EFGH-JKMN.'
  return ''
}

/** True when the route param looks like a card token (anything else can't be a card). */
export function isTapToken(value: string): boolean {
  return TOKEN_RULE.test(value)
}

export function validateCardLabel(value: string): string {
  if (value.trim().length > MAX_CARD_LABEL) {
    return `Keep the name under ${MAX_CARD_LABEL} characters.`
  }
  return ''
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

/**
 * Add a card to the account: with the activation code printed on its packaging (any case, with
 * or without dashes/spaces), or with the token of a card the person just tapped.
 * A wrong, used or unknown value gets one generic 422 (`card_not_ready`); 429 after too many.
 */
export async function registerCard(
  input: ({ activationCode: string } | { tapToken: string }) & {
    label: string
    profileId: string | null
  },
): Promise<NfcCard> {
  const credential: Record<string, string> = {}
  if ('activationCode' in input) {
    const problem = validateActivationCode(input.activationCode)
    if (problem) {
      throw new ServiceError(problem, 'invalid', { activationCode: problem })
    }
    credential.activationCode = input.activationCode.trim()
  } else {
    credential.tapToken = input.tapToken
  }
  const labelProblem = validateCardLabel(input.label)
  if (labelProblem) throw new ServiceError(labelProblem, 'invalid', { label: labelProblem })
  const label = input.label.trim()
  return post<NfcCard>('/connect/cards', {
    ...credential,
    ...(label ? { label } : {}),
    ...(input.profileId ? { profileId: input.profileId } : {}),
  })
}

export type CardActivation =
  | { state: 'ready'; serial: string; finish: NfcCard['finish'] }
  | { state: 'yours'; serial: string; cardId: string }

/**
 * Signed in, after tapping a card that isn't active: can it be added to this account?
 * 404 `card_not_ready` (NotFoundError) for anything else, without saying why.
 */
export function checkCardActivation(tapToken: string): Promise<CardActivation> {
  return post<CardActivation>('/connect/cards/activation', { tapToken })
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

// --- Public: the card's URL (/c/{token}) ------------------------------------------------

/** "unavailable" never says why (unknown, not activated, lost and switched off look the same). */
export type CardRedirect = { kind: 'profile'; slug: string } | { kind: 'unavailable' }

/**
 * Where a tapped card goes (no session needed). The API counts the tap and returns the assigned
 * profile's slug, or "unavailable".
 */
export function resolveCard(token: string): Promise<CardRedirect> {
  return get<CardRedirect>(`/connect/public/cards/${encodeURIComponent(token)}`)
}
