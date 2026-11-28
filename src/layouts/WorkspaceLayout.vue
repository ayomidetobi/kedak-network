<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter, type RouteLocationNormalized } from 'vue-router'
import Button from 'primevue/button'
import BarsLoader from '../components/BarsLoader.vue'
import NoticePanel from '../components/NoticePanel.vue'
import BrandMark from '../components/BrandMark.vue'
import DemoBanner from '../components/DemoBanner.vue'
import PersonAvatar from '../components/PersonAvatar.vue'
import { useTheme } from '../composables/useTheme'
import { accountSuspended } from '../services/accountStatus'
import { useProfiles } from '../queries/profiles'
import { useAuthStore } from '../stores/auth'
import { useFeatures } from '../features/useFeatures'
import { ROUTE_FEATURES } from '../router'
import { opsHome } from '../modules/ops/access'
import { NAV_FOOTER, NAV_SECTIONS } from './navigation'

/** Only routes that exist (a module can ship later without breaking the sidebar). */
const sections = computed(() =>
  NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => router.hasRoute(item.name)),
  })).filter((section) => section.items.length),
)

/** Locked items stay visible (with a lock) so people can discover them; opening one shows Plans. */
const features = useFeatures()
function isLocked(name: string) {
  const feature = ROUTE_FEATURES[name]
  return Boolean(feature && features.ready.value && !features.can(feature))
}

/**
 * The signed-in workspace: top bar (brand, view profile, theme, account), grouped sidebar
 * (a drawer on phones and tablets) and the page area. Pages render inside `main`.
 */
const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const { isDark, toggleTheme } = useTheme()
const profiles = useProfiles()
const primary = computed(() => profiles.data.value?.find((profile) => profile.isPrimary) ?? null)

const drawerOpen = ref(false)
const accountOpen = ref(false)
watch(
  () => route.fullPath,
  () => {
    drawerOpen.value = false
    accountOpen.value = false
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
  if (to.path !== from.path && to.path.startsWith('/app'))
    timer = setTimeout(() => (pending.value = to), 150)
})
const stopAfter = router.afterEach(settle)
onBeforeUnmount(() => {
  settle()
  stopBefore()
  stopAfter()
})

/** Highlights the section item for nested pages (e.g. a contact's page under Contacts). */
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
  <div class="connect-workspace" :class="{ 'is-drawer-open': drawerOpen }">
    <header class="site-header connect-topbar">
      <div class="connect-topbar-row">
        <button
          type="button"
          class="menu-toggle connect-drawer-toggle"
          :aria-label="drawerOpen ? 'Close navigation' : 'Open navigation'"
          aria-controls="connect-sidebar"
          :aria-expanded="drawerOpen"
          @click="drawerOpen = !drawerOpen"
        >
          <i :class="drawerOpen ? 'pi pi-times' : 'pi pi-bars'" aria-hidden="true"></i>
        </button>
        <RouterLink class="brand" :to="{ name: 'dashboard' }">
          <BrandMark :size="28" />
          <span>Kedak Connect</span>
        </RouterLink>
        <div class="connect-topbar-actions">
          <RouterLink
            v-if="primary"
            :to="{ name: 'public-profile', params: { slug: primary.slug } }"
            target="_blank"
            class="connect-topbar-link"
          >
            <i class="pi pi-external-link" aria-hidden="true"></i>
            <span>View my profile</span>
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
              </p>
              <RouterLink v-if="auth.isStaff" :to="opsHome(auth.role)" role="menuitem">
                <i class="pi pi-shield" aria-hidden="true"></i> Kedak Ops
              </RouterLink>
              <RouterLink :to="{ name: 'settings' }" role="menuitem">
                <i class="pi pi-cog" aria-hidden="true"></i> Settings
              </RouterLink>
              <RouterLink :to="{ name: 'landing' }" role="menuitem">
                <i class="pi pi-globe" aria-hidden="true"></i> Kedak Connect website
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
      <aside id="connect-sidebar" class="connect-sidebar" aria-label="Workspace navigation">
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
              <i
                v-if="isLocked(item.name)"
                class="pi pi-lock connect-nav-lock"
                aria-label="Not in your plan"
              ></i>
            </RouterLink>
          </div>
          <div class="connect-nav-section connect-nav-footer">
            <RouterLink
              v-for="item in NAV_FOOTER"
              :key="item.name"
              :to="{ name: item.name }"
              class="connect-nav-link"
              :class="{ 'is-active': isActive(item.name) }"
              :aria-current="isActive(item.name) ? 'page' : undefined"
            >
              <i :class="item.icon" aria-hidden="true"></i>
              <span>{{ item.label }}</span>
              <span v-if="item.name === 'plans' && features.ready.value" class="connect-plan-pill">
                {{ features.planName.value }}
              </span>
            </RouterLink>
            <RouterLink v-if="auth.isStaff" :to="opsHome(auth.role)" class="connect-nav-link">
              <i class="pi pi-shield" aria-hidden="true"></i>
              <span>Kedak Ops</span>
            </RouterLink>
            <RouterLink :to="{ name: 'landing' }" class="connect-nav-link">
              <i class="pi pi-globe" aria-hidden="true"></i>
              <span>Kedak Connect website</span>
            </RouterLink>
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
        <DemoBanner />
        <main v-if="accountSuspended" class="journey-main">
          <NoticePanel
            title="Your Kedak Connect account is suspended."
            tone="warning"
            icon="pi pi-lock"
            :level="1"
          >
            Kedak has paused this account, so its workspace and public profiles are unavailable.
            Your Kedak shop account isn’t affected. To find out more or ask for it to be restored,
            contact Kedak support.
            <template #actions>
              <Button
                class="kedak-action"
                label="Sign out"
                :loading="signingOut"
                @click="signOut"
              />
            </template>
          </NoticePanel>
        </main>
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
