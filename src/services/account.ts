/**
 * Your data (GDPR access and erasure):
 *   GET  /connect/account/export   JSON file with everything Kedak Connect holds about you
 *   POST /connect/account/delete   { confirm: 'DELETE', password? } -> { deleted: 'account' | 'connect' }
 *
 * Delete: 422 `/confirm` or `/password`; 409 `team_has_members` (remove the team's members first)
 * or `billing_cancel_failed`; 403 for staff and demo accounts. On success the API ends the session.
 * `connect` means the Kedak login stays because it has shop orders.
 */
import { download, post } from './http'

export const DELETE_WORD = 'DELETE'

export function exportAccountData(): Promise<Blob> {
  return download('/connect/account/export')
}

export function deleteAccount(input: {
  confirm: string
  password: string
}): Promise<{ deleted: 'account' | 'connect' }> {
  return post('/connect/account/delete', input)
}
