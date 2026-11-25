import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

// Dev: `/api` is proxied to the local Kedak API (kedak-bank-api on :8001, started with the
// Connect settings), so the auth cookies are first-party on localhost. Production: Netlify
// proxies `/api/*` to Cloud Run the same way. Services not yet on the API still use the mock
// store in src/services/mock.
export default defineConfig({
  plugins: [vue(), tailwindcss()],
  server: {
    proxy: {
      // Trailing slash: '/api-docs/' (static API reference in public/) must not be proxied.
      '/api/': {
        target: process.env.VITE_API_PROXY_TARGET ?? 'http://127.0.0.1:8001',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.spec.ts'],
    setupFiles: ['src/test/setup.ts'],
  },
})
