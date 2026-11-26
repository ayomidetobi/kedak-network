<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef } from 'vue'
import { useRoute, useRouter, type RouteLocationNormalized } from 'vue-router'
import Toast from 'primevue/toast'
import BarsLoader from './components/BarsLoader.vue'
import PublicHeader from './layouts/PublicHeader.vue'
import PublicFooter from './layouts/PublicFooter.vue'
import { useDemoLock } from './composables/useDemoMode'
import { useDemoReadOnlyToast } from './composables/useDemoReadOnlyToast'
import { useTheme } from './composables/useTheme'

const route = useRoute()
const router = useRouter()
useTheme()
// Read-only demo sessions: one toast when the API refuses a change (403 demo_read_only).
useDemoReadOnlyToast()
// ...and saving controls are disabled everywhere before any request is made (services/demoLock.ts).
useDemoLock()

// Same page-load behaviour as the shop: the bars loader while a slow navigation downloads its
// code; a short delay stops fast navigations from flashing it.
const LOADER_DELAY_MS = 150
const pendingRoute = shallowRef<RouteLocationNormalized | null>(null)
let loaderTimer: ReturnType<typeof setTimeout> | undefined

function settle() {
  clearTimeout(loaderTimer)
  pendingRoute.value = null
}

const stopBefore = router.beforeEach((to, from) => {
  clearTimeout(loaderTimer)
  if (to.path !== from.path)
    loaderTimer = setTimeout(() => (pendingRoute.value = to), LOADER_DELAY_MS)
})
const stopAfter = router.afterEach(settle)
const stopError = router.onError(settle)
onBeforeUnmount(() => {
  settle()
  stopBefore()
  stopAfter()
  stopError()
})

/** The workspace has its own shell; public profiles are full-bleed like a phone card. */
const chrome = computed(() => {
  // /app and /ops each render their own shell (WorkspaceLayout, OpsLayout).
  if (route.path.startsWith('/app') || route.path === '/ops' || route.path.startsWith('/ops/'))
    return 'workspace'
  if (route.name === 'public-profile') return 'bare'
  return 'public'
})
</script>

<template>
  <div class="app-shell" :class="`is-${chrome}`">
    <PublicHeader v-if="chrome === 'public'" />
    <RouterView v-slot="{ Component }">
      <main
        v-if="(pendingRoute && chrome !== 'workspace') || !Component"
        class="journey-main page-loader"
        aria-busy="true"
      >
        <BarsLoader size="large" label="Loading page" />
      </main>
      <component :is="Component" v-else />
    </RouterView>
    <PublicFooter v-if="chrome === 'public'" />
    <Toast position="top-right" class="kedak-toast" />
  </div>
</template>
