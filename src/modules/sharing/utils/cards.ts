import type { CardAction } from '../../../services/cards'
import type { CardStatus } from '../../../types/network'

/** Display info for card statuses and status actions. */
export const CARD_STATUS: Record<CardStatus, { label: string; tone: string; icon: string }> = {
  active: { label: 'Active', tone: 'is-ok', icon: 'pi pi-check-circle' },
  unassigned: { label: 'Unassigned', tone: 'is-neutral', icon: 'pi pi-circle' },
  lost: { label: 'Lost', tone: 'is-danger', icon: 'pi pi-exclamation-triangle' },
  deactivated: { label: 'Deactivated', tone: 'is-muted', icon: 'pi pi-ban' },
}

export const CARD_ACTIONS: Record<
  CardAction,
  { label: string; text: string; icon: string; confirm: string; done: string }
> = {
  lose: {
    label: 'Mark as lost',
    text: 'Taps show a “card reported lost” page instead of your profile.',
    icon: 'pi pi-exclamation-triangle',
    confirm: 'Mark this card as lost? Anyone who taps it will see that it was reported lost.',
    done: 'Card marked as lost',
  },
  deactivate: {
    label: 'Deactivate',
    text: 'The card stops opening anything until you reactivate it.',
    icon: 'pi pi-ban',
    confirm: 'Deactivate this card? Taps won’t open your profile until you reactivate it.',
    done: 'Card deactivated',
  },
  reactivate: {
    label: 'Reactivate',
    text: 'Taps open the assigned profile again.',
    icon: 'pi pi-replay',
    confirm: 'Reactivate this card? Taps will open the assigned profile again.',
    done: 'Card reactivated',
  },
}

/** The Kedak shop in this app, where the metal card is ordered. */
export const KEDAK_SHOP_ROUTE = { name: 'shop' } as const
