import { ref } from 'vue'

/**
 * Set when the API answers 403 `account_suspended` (Kedak staff suspended this account's use of
 * Kedak Connect). The workspace then shows one clear screen instead of failing page by page.
 * Lives outside the auth store so the HTTP layer can set it without an import cycle; signing in
 * or out clears it.
 */
export const accountSuspended = ref(false)

export function markAccountSuspended() {
  accountSuspended.value = true
}

export function clearAccountSuspended() {
  accountSuspended.value = false
}
