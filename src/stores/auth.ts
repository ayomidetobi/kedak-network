import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import * as authApi from '../services/auth'
import { queryClient } from '../queries/query-client'
import type { Account } from '../types/network'

/**
 * Who is signed in. The session lives in the API (HTTP-only cookies, see services/auth.ts); this store mirrors
 * it for the UI and clears cached data on sign-out so the next account never sees it.
 */
export const useAuthStore = defineStore('auth', () => {
  const account = ref<Account | null>(null)
  const restored = ref(false)

  const isSignedIn = computed(() => account.value !== null)
  const firstName = computed(() => account.value?.name.split(' ')[0] ?? '')

  async function restore() {
    if (restored.value) return
    try {
      account.value = await authApi.currentAccount()
    } catch {
      account.value = null // API unreachable: behave as signed out rather than block the app
    }
    restored.value = true
  }

  function signedIn(next: Account) {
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

  async function updateName(name: string) {
    account.value = await authApi.updateName(name)
  }

  async function signOut() {
    await authApi.logOut()
    account.value = null
    queryClient.clear()
  }

  return {
    account,
    restored,
    isSignedIn,
    firstName,
    restore,
    logIn,
    signUp,
    logInWithGoogle,
    logInDemo,
    updateName,
    signOut,
  }
})
