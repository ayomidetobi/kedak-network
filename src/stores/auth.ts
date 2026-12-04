import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { clearAccountSuspended } from '../services/accountStatus'
import * as authApi from '../services/auth'
import { startDemoSession } from '../services/demo'
import { clearDemoEnded, setDemoMode } from '../services/demoStatus'
import { queryClient } from '../queries/query-client'
import type { Account, AccountRole } from '../types/network'

/** Roles that open the ops area (/ops). */
export type StaffRole = Exclude<AccountRole, 'customer'>

/**
 * Who is signed in. The session lives in the API (HTTP-only cookies, see services/auth.ts); this store mirrors
 * it for the UI and clears cached data on sign-out so the next account never sees it.
 */
export const useAuthStore = defineStore('auth', () => {
  const account = ref<Account | null>(null)
  const restored = ref(false)
  // Read-only demo: the HTTP layer and the page-wide lock read this flag (services/demoStatus.ts).
  watch(account, (next) => setDemoMode(Boolean(next?.demo)), { immediate: true, flush: 'sync' })

  const isSignedIn = computed(() => account.value !== null)
  const firstName = computed(() => account.value?.name.split(' ')[0] ?? '')
  /** Display only (from /auth/me access.role); the API enforces every permission. */
  const role = computed<AccountRole>(() => account.value?.role ?? 'customer')
  const isStaff = computed(() => role.value !== 'customer')
  const isAdmin = computed(() => role.value === 'admin')
  /** Read-only demo session (server-enforced; see services/demo.ts). */
  const isDemo = computed(() => Boolean(account.value?.demo))
  const demoEndsAt = computed(() => account.value?.demo?.endsAt ?? null)
  /** The staff role, or null for customers and signed-out visitors. */
  const staffRole = computed<StaffRole | null>(() =>
    role.value === 'customer' ? null : role.value,
  )

  /** One sign-in check per page load, shared by every caller (router guard, pages, header). */
  let restoring: Promise<void> | null = null
  function restore(): Promise<void> {
    if (restored.value) return Promise.resolve()
    restoring ??= (async () => {
      try {
        account.value = await authApi.currentAccount()
      } catch {
        account.value = null // API unreachable: behave as signed out rather than block the app
      }
      restored.value = true
    })()
    return restoring
  }

  function signedIn(next: Account) {
    clearAccountSuspended()
    clearDemoEnded()
    queryClient.clear()
    account.value = next
    restored.value = true
  }

  async function logIn(input: { email: string; password: string }) {
    signedIn(await authApi.logIn(input))
  }

  async function signUp(input: { name: string; email: string; password: string }) {
    signedIn(await authApi.signUp(input))
  }

  /** Exchanges the ID token from Google's button for a session (POST /auth/google). */
  async function logInWithGoogle(idToken: string) {
    signedIn(await authApi.continueWithGoogle(idToken))
  }

  async function logInDemo() {
    signedIn(await authApi.logInDemo())
  }

  /** Opens the read-only demo with the one-time link's token (replaces any current session). */
  async function startDemo(token: string) {
    signedIn(await startDemoSession(token))
  }

  /** Staff who still owe a two-step code: Ops shows the code screen instead of the page. */
  const needsStaffCode = computed(() => {
    const mfa = account.value?.staffMfa
    return Boolean(mfa && mfa.required && !mfa.verified)
  })

  /** A code was accepted: the API set new cookies; cached staff data (403s) is refetched. */
  function staffVerified(next: Account) {
    account.value = next
    queryClient.clear()
  }

  /** Re-reads /auth/me (staff only, at most every 5 minutes) so an expired code locks Ops again. */
  let checkedAt = 0
  async function recheckStaff() {
    if (!account.value?.staffMfa || Date.now() - checkedAt < 5 * 60_000) return
    checkedAt = Date.now()
    try {
      const next = await authApi.currentAccount()
      if (next) account.value = next
    } catch {
      // keep the current state; the API still refuses anything not allowed
    }
  }

  async function updateName(name: string) {
    account.value = await authApi.updateName(name)
  }

  /** The account was deleted: the API already ended the session, so only forget it here. */
  function forgetDeletedAccount() {
    account.value = null
    clearAccountSuspended()
    queryClient.clear()
  }

  async function signOut() {
    await authApi.logOut()
    account.value = null
    clearAccountSuspended()
    queryClient.clear()
  }

  return {
    account,
    restored,
    isSignedIn,
    firstName,
    role,
    isStaff,
    isAdmin,
    staffRole,
    needsStaffCode,
    staffVerified,
    recheckStaff,
    isDemo,
    demoEndsAt,
    restore,
    logIn,
    signUp,
    logInWithGoogle,
    logInDemo,
    startDemo,
    updateName,
    signOut,
    forgetDeletedAccount,
  }
})
