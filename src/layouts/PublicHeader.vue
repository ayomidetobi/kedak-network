<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Button from 'primevue/button'
import BrandMark from '../components/BrandMark.vue'
import { useTheme } from '../composables/useTheme'
import { useAuthStore } from '../stores/auth'

/**
 * Public header (landing, pricing, help...): compact on purpose. Desktop shows Product (a small
 * menu), Teams, Pricing and Help, with Log in and Get started on the right. Phones get one menu.
 */
const route = useRoute()
const auth = useAuthStore()
const { isDark, toggleTheme } = useTheme()

const PRODUCT_LINKS = [
  {
    to: { name: 'shop' },
    icon: 'pi pi-shopping-bag',
    label: 'Shop',
    text: 'Metal NFC cards, phone tags, stands and more',
  },
  {
    to: '/#features',
    icon: 'pi pi-th-large',
    label: 'Features',
    text: 'Profiles, leads, sharing and analytics',
  },
  {
    to: { name: 'integrations-overview' },
    icon: 'pi pi-link',
    label: 'Integrations',
    text: 'CRM, automation and wallets',
  },
  {
    to: { name: 'gift' },
    icon: 'pi pi-gift',
    label: 'Gift',
    text: 'Vouchers and Pro, Europe and UK',
  },
  {
    to: { name: 'public-profile', params: { slug: 'example' } },
    icon: 'pi pi-id-card',
    label: 'Example profile',
    text: 'See what people see',
  },
]
const MAIN_LINKS = [
  { to: { name: 'teams-overview' }, label: 'Teams' },
  { to: { name: 'pricing' }, label: 'Pricing' },
  { to: { name: 'help' }, label: 'Help' },
]

const menuOpen = ref(false)
const productOpen = ref(false)
const productRoot = ref<HTMLElement | null>(null)

watch(
  () => route.fullPath,
  () => {
    menuOpen.value = false
    productOpen.value = false
  },
)

function onDocumentClick(event: MouseEvent) {
  if (productOpen.value && productRoot.value && !productRoot.value.contains(event.target as Node)) {
    productOpen.value = false
  }
}
function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    productOpen.value = false
    menuOpen.value = false
  }
}
onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onKey)
})

const isProductActive = () =>
  ['integrations-overview', 'gift'].includes(String(route.name)) ||
  String(route.name).startsWith('shop') ||
  route.hash === '#features'
</script>

<template>
  <header class="site-header ch-header" :class="{ 'is-menu-open': menuOpen }">
    <div class="ch-row">
      <RouterLink class="brand ch-brand" to="/">
        <BrandMark :size="28" />
        <span>Kedak Connect</span>
      </RouterLink>

      <nav class="ch-nav" aria-label="Primary navigation">
        <div ref="productRoot" class="ch-product">
          <button
            type="button"
            class="ch-link ch-product-toggle"
            :class="{ 'is-active': isProductActive() }"
            :aria-expanded="productOpen"
            aria-controls="ch-product-menu"
            @click="productOpen = !productOpen"
          >
            Product <i class="pi pi-chevron-down" aria-hidden="true"></i>
          </button>
          <div v-show="productOpen" id="ch-product-menu" class="ch-product-menu">
            <RouterLink
              v-for="item in PRODUCT_LINKS"
              :key="item.label"
              :to="item.to"
              class="ch-product-item"
            >
              <span class="icon-tile icon-tile--small" aria-hidden="true"
                ><i :class="item.icon"></i
              ></span>
              <span>
                <strong>{{ item.label }}</strong>
                <small>{{ item.text }}</small>
              </span>
            </RouterLink>
          </div>
        </div>
        <RouterLink v-for="item in MAIN_LINKS" :key="item.label" :to="item.to" class="ch-link">
          {{ item.label }}
        </RouterLink>
      </nav>

      <div class="ch-actions">
        <button
          type="button"
          class="ch-icon"
          :aria-label="isDark ? 'Switch to light theme' : 'Switch to dark theme'"
          @click="toggleTheme"
        >
          <i :class="isDark ? 'pi pi-sun' : 'pi pi-moon'" aria-hidden="true"></i>
        </button>
        <template v-if="auth.isSignedIn">
          <Button
            as="router-link"
            to="/app"
            class="kedak-action ch-cta"
            label="Open workspace"
            size="small"
          />
        </template>
        <template v-else>
          <RouterLink to="/login" class="ch-link ch-login">Log in</RouterLink>
          <Button
            as="router-link"
            to="/signup"
            class="kedak-action ch-cta"
            label="Get started"
            size="small"
          />
        </template>
        <button
          type="button"
          class="ch-icon ch-menu-toggle"
          :aria-label="menuOpen ? 'Close menu' : 'Open menu'"
          aria-controls="ch-mobile-menu"
          :aria-expanded="menuOpen"
          @click="menuOpen = !menuOpen"
        >
          <i :class="menuOpen ? 'pi pi-times' : 'pi pi-bars'" aria-hidden="true"></i>
        </button>
      </div>
    </div>

    <!-- Phones and small tablets: everything in one panel -->
    <div v-show="menuOpen" id="ch-mobile-menu" class="ch-mobile">
      <p class="ch-mobile-title">Product</p>
      <RouterLink
        v-for="item in PRODUCT_LINKS"
        :key="item.label"
        :to="item.to"
        class="ch-product-item"
      >
        <span class="icon-tile icon-tile--small" aria-hidden="true"
          ><i :class="item.icon"></i
        ></span>
        <span>
          <strong>{{ item.label }}</strong>
          <small>{{ item.text }}</small>
        </span>
      </RouterLink>
      <div class="ch-mobile-links">
        <RouterLink
          v-for="item in MAIN_LINKS"
          :key="item.label"
          :to="item.to"
          class="ch-mobile-link"
        >
          {{ item.label }}
        </RouterLink>
      </div>
      <div class="ch-mobile-actions">
        <Button
          v-if="auth.isSignedIn"
          as="router-link"
          to="/app"
          class="kedak-action"
          label="Open workspace"
        />
        <template v-else>
          <Button as="router-link" to="/signup" class="kedak-action" label="Get started" />
          <RouterLink to="/login" class="ch-mobile-link ch-mobile-login">Log in</RouterLink>
        </template>
      </div>
    </div>
  </header>
</template>
