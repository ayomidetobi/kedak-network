import { createPinia } from 'pinia'
import PrimeVue from 'primevue/config'
import ToastService from 'primevue/toastservice'
import { VueQueryPlugin } from '@tanstack/vue-query'
import { createApp } from 'vue'
import App from './App.vue'
import { queryClient } from './queries/query-client'
import { router } from './router'
import { captureFirstTouch } from './services/attribution'
import { KedakAura } from './theme'
import { installPrefetch } from './utils/prefetch'
import './style.css'

// First visit's UTM/referrer/landing page, kept in localStorage (no cookie) for sign-up attribution.
captureFirstTouch()

createApp(App)
  .use(createPinia())
  .use(VueQueryPlugin, { queryClient })
  .use(router)
  .use(PrimeVue, {
    theme: {
      preset: KedakAura,
      options: {
        darkModeSelector: '.kedak-dark',
      },
    },
  })
  .use(ToastService)
  .mount('#app')

// Fetch page code ahead of clicks (idle: main public pages; hover/focus/touch: that link's page).
installPrefetch(router)
