<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter, type RouteLocationNormalized } from 'vue-router'
import BarsLoader from '../../../components/BarsLoader.vue'
import BrandMark from '../../../components/BrandMark.vue'
import PersonAvatar from '../../../components/PersonAvatar.vue'
import { useTheme } from '../../../composables/useTheme'
import { useAuthStore } from '../../../stores/auth'
import { canOpen, opsHome } from '../access'
import { OPS_NAV_SECTIONS } from '../navigation'
import StaffTwoStepGate from '../components/StaffTwoStepGate.vue'

/**
 * The staff shell for /ops: same look as the workspace (top bar, grouped sidebar that becomes a
 * drawer on phones and tablets), with an "Ops" badge, only the pages the role can open, and a
 * way back to the normal workspace.
 */
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const { isDark, toggleTheme } = useTheme()

const ROLE_LABELS = { production: 'Production', ops: 'Ops', admin: 'Admin' } as const
const roleLabel = computed(() => (auth.staffRole ? ROLE_LABELS[auth.staffRole] : ''))

function visible(name: string) {
  if (!router.hasRoute(name)) return false
  return canOpen(auth.role, router.resolve({ name }).meta.staffRoles)
}
const sections = computed(() =>
  OPS_NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => visible(item.name)),
  })).filter((section) => section.items.length),
)
const home = computed(() => opsHome(auth.role))

const drawerOpen = ref(false)
const accountOpen = ref(false)
watch(
  () => route.fullPath,
  () => {
    drawerOpen.value = false
    accountOpen.value = false
    void auth.recheckStaff() // an expired two-step code locks Ops again
  },
)

// Bars loader in the page area while a page's code downloads (header and sidebar stay).
const pending = shallowRef<RouteLocationNormalized | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined
const settle = () => {
  clearTimeout(timer)
  pending.value = null
}
const stopBefore = router.beforeEach((to, from) => {
  clearTimeout(timer)
  if (to.path !== from.path && to.path.startsWith('/ops'))
    timer = setTimeout(() => (pending.value = to), 150)
})
const stopAfter = router.afterEach(settle)
onBeforeUnmount(() => {
  settle()
  stopBefore()
  stopAfter()
})

function isActive(name: string) {
  return route.matched.some((record) => record.name === name) || route.meta.navParent === name
}

const signingOut = ref(false)
async function signOut() {
  if (signingOut.value) return
  signingOut.value = true
  try {
    await auth.signOut()
    await router.push('/login')
  } finally {
    signingOut.value = false
  }
}
</script>

<template>
  <div class="connect-workspace ops-workspace" :class="{ 'is-drawer-open': drawerOpen }">
    <header class="site-header connect-topbar">
      <div class="connect-topbar-row">
        <button
          type="button"
          class="menu-toggle connect-drawer-toggle"
          :aria-label="drawerOpen ? 'Close navigation' : 'Open navigation'"
          aria-controls="ops-sidebar"
          :aria-expanded="drawerOpen"
          @click="drawerOpen = !drawerOpen"
        >
          <i :class="drawerOpen ? 'pi pi-times' : 'pi pi-bars'" aria-hidden="true"></i>
        </button>
        <RouterLink class="brand" :to="home">
          <BrandMark :size="28" />
          <span>Kedak Connect</span>
          <span class="ops-brand-badge">Ops</span>
        </RouterLink>
        <div class="connect-topbar-actions">
          <RouterLink :to="{ name: 'dashboard' }" class="connect-topbar-link">
            <i class="pi pi-arrow-left" aria-hidden="true"></i>
            <span>Back to workspace</span>
          </RouterLink>
          <button
            type="button"
            class="theme-toggle"
            :aria-label="isDark ? 'Switch to light theme' : 'Switch to dark theme'"
            @click="toggleTheme"
          >
            <i :class="isDark ? 'pi pi-sun' : 'pi pi-moon'" aria-hidden="true"></i>
          </button>
          <div class="connect-account">
            <button
              type="button"
              class="connect-account-button"
              :aria-expanded="accountOpen"
              aria-haspopup="menu"
              aria-label="Account menu"
              @click="accountOpen = !accountOpen"
            >
              <PersonAvatar :name="auth.account?.name" size="small" />
              <span class="connect-account-name">{{ auth.firstName }}</span>
              <i class="pi pi-chevron-down" aria-hidden="true"></i>
            </button>
            <div v-if="accountOpen" class="connect-account-menu" role="menu">
              <p class="connect-account-meta">
                <strong>{{ auth.account?.name }}</strong>
                <small>{{ auth.account?.email }}</small>
                <span class="ops-role-pill">{{ roleLabel }}</span>
              </p>
              <RouterLink :to="{ name: 'dashboard' }" role="menuitem">
                <i class="pi pi-arrow-left" aria-hidden="true"></i> Back to workspace
              </RouterLink>
              <button
                type="button"
                role="menuitem"
                :class="{ 'is-loading': signingOut }"
                :disabled="signingOut"
                @click="signOut"
              >
                <i class="pi pi-sign-out" aria-hidden="true"></i> Sign out
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>

    <div class="connect-body">
      <aside id="ops-sidebar" class="connect-sidebar" aria-label="Ops navigation">
        <nav>
          <div v-for="section in sections" :key="section.title" class="connect-nav-section">
            <p class="connect-nav-title">{{ section.title }}</p>
            <RouterLink
              v-for="item in section.items"
              :key="item.name"
              :to="{ name: item.name }"
              class="connect-nav-link"
              :class="{ 'is-active': isActive(item.name) }"
              :aria-current="isActive(item.name) ? 'page' : undefined"
            >
              <i :class="item.icon" aria-hidden="true"></i>
              <span>{{ item.label }}</span>
            </RouterLink>
          </div>
          <div class="connect-nav-section connect-nav-footer">
            <RouterLink :to="{ name: 'dashboard' }" class="connect-nav-link">
              <i class="pi pi-arrow-left" aria-hidden="true"></i>
              <span>Back to workspace</span>
            </RouterLink>
            <p class="ops-nav-role">
              Signed in as <strong>{{ roleLabel }}</strong>
            </p>
          </div>
        </nav>
      </aside>
      <button
        v-if="drawerOpen"
        type="button"
        class="connect-scrim"
        aria-label="Close navigation"
        @click="drawerOpen = false"
      ></button>

      <div class="connect-content">
        <!-- Staff owe a two-step code first (the API refuses staff data until then). -->
        <StaffTwoStepGate v-if="auth.needsStaffCode" />
        <RouterView v-else v-slot="{ Component }">
          <main v-if="pending || !Component" class="journey-main page-loader" aria-busy="true">
            <BarsLoader size="large" label="Loading page" />
          </main>
          <component :is="Component" v-else />
        </RouterView>
      </div>
    </div>
  </div>
</template>
