<script setup lang="ts">
import BrandMark from '../components/BrandMark.vue'
import { LEGAL_PAGES } from '../services/legal'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const year = new Date().getFullYear()
/** The shop, for ordering the metal NFC card that opens a Kedak profile. */
const SHOP_URL = 'https://kedak-card.netlify.app'
</script>

<template>
  <footer class="connect-footer mk-footer">
    <div class="mk-footer-inner">
      <div class="mk-footer-brand">
        <RouterLink class="brand" to="/">
          <BrandMark :size="26" />
          <span>Kedak Connect</span>
        </RouterLink>
        <p>
          Digital business profiles for metal and paper business cards. Tap, scan, share and follow
          up.
        </p>
      </div>
      <nav class="mk-footer-nav" aria-label="Footer">
        <div>
          <h2>Product</h2>
          <ul>
            <li><a href="/#features">Features</a></li>
            <li><RouterLink :to="{ name: 'integrations-overview' }">Integrations</RouterLink></li>
            <li><RouterLink :to="{ name: 'pricing' }">Pricing</RouterLink></li>
            <li>
              <RouterLink :to="{ name: 'public-profile', params: { slug: 'example' } }">
                Example profile
              </RouterLink>
            </li>
          </ul>
        </div>
        <div>
          <h2>Resources</h2>
          <ul>
            <li><RouterLink :to="{ name: 'help' }">Help center</RouterLink></li>
            <li><a href="/api-docs/">API docs</a></li>
          </ul>
        </div>
        <div>
          <h2>Account</h2>
          <ul v-if="auth.isSignedIn">
            <li><RouterLink :to="{ name: 'dashboard' }">Open workspace</RouterLink></li>
            <li><RouterLink :to="{ name: 'plans' }">Your plan</RouterLink></li>
          </ul>
          <ul v-else>
            <li><RouterLink :to="{ name: 'login' }">Log in</RouterLink></li>
            <li><RouterLink :to="{ name: 'signup' }">Create an account</RouterLink></li>
          </ul>
        </div>
        <div>
          <h2>Legal</h2>
          <ul>
            <li v-for="item in LEGAL_PAGES" :key="item.page">
              <RouterLink :to="{ name: 'legal', params: { page: item.page } }">{{
                item.label
              }}</RouterLink>
            </li>
          </ul>
        </div>
        <div>
          <h2>Company</h2>
          <ul>
            <li>
              <a :href="SHOP_URL" target="_blank" rel="noopener">
                Get a Kedak card
                <i class="pi pi-arrow-up-right" aria-hidden="true"></i>
                <span class="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          </ul>
        </div>
      </nav>
    </div>
    <div class="mk-footer-legal">
      <small>© {{ year }} Kedak. All rights reserved.</small>
      <small>Networking made memorable.</small>
    </div>
  </footer>
</template>
