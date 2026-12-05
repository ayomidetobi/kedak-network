import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const NODE_MODULES = fileURLToPath(new URL('./node_modules/', import.meta.url))
const packageDir = (name: string) => join(NODE_MODULES, name)
const versionOf = (name: string) =>
  (JSON.parse(readFileSync(join(packageDir(name), 'package.json'), 'utf8')) as { version: string })
    .version

/**
 * Card scanner engines (contacts/scan), served from our own origin instead of a CDN: the OCR
 * worker, core and English data (tesseract.js) and the QR reader (zxing-wasm). Versioned path,
 * so the files can be cached for a year. Only the scan page ever fetches them.
 */
const SCAN_BASE = `/scan/t${versionOf('tesseract.js')}-z${versionOf('zxing-wasm')}/`
const SCAN_FILES: Record<string, string> = {
  'tesseract/worker.min.js': join(packageDir('tesseract.js'), 'dist/worker.min.js'),
  ...Object.fromEntries(
    ['', 'simd-', 'relaxedsimd-'].map((variant) => [
      `tesseract/core/tesseract-core-${variant}lstm.wasm.js`,
      join(packageDir('tesseract.js-core'), `tesseract-core-${variant}lstm.wasm.js`),
    ]),
  ),
  'tesseract/lang/eng.traineddata.gz': join(
    packageDir('@tesseract.js-data/eng'),
    '4.0.0_best_int/eng.traineddata.gz',
  ),
  'zxing_reader.wasm': join(packageDir('zxing-wasm'), 'dist/reader/zxing_reader.wasm'),
}
const CONTENT_TYPES: Record<string, string> = {
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
  '.gz': 'application/octet-stream',
}

function scanAssets(): Plugin {
  return {
    name: 'kedak-scan-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? ''
        if (!path.startsWith(SCAN_BASE)) return next()
        const file = SCAN_FILES[path.slice(SCAN_BASE.length)]
        if (!file) return next()
        const extension = path.slice(path.lastIndexOf('.'))
        res.setHeader('Content-Type', CONTENT_TYPES[extension] ?? 'application/octet-stream')
        res.end(readFileSync(file))
      })
    },
    generateBundle() {
      for (const [name, file] of Object.entries(SCAN_FILES)) {
        this.emitFile({
          type: 'asset',
          fileName: `${SCAN_BASE.slice(1)}${name}`,
          source: readFileSync(file),
        })
      }
    },
  }
}

// Dev: `/api` is proxied to the local Kedak API (kedak-bank-api on :8001, started with the
// Connect settings), so the auth cookies are first-party on localhost. Production: Netlify
// proxies `/api/*` to Cloud Run the same way. Services not yet on the API still use the mock
// store in src/services/mock.
export default defineConfig({
  plugins: [vue(), tailwindcss(), scanAssets()],
  define: {
    'import.meta.env.VITE_SCAN_BASE': JSON.stringify(SCAN_BASE),
  },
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
