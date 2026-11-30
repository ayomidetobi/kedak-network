// Cloudflare Worker for Kedak Connect: serves the built SPA (dist/, via the ASSETS binding) and
// proxies /api/* to the Kedak API on Cloud Run, so the browser talks to one origin and the auth
// cookies stay first-party (same job as the old netlify.toml /api redirect).
//
// X-Forwarded-For: the API trusts exactly two proxy hops (DRF_NUM_PROXIES=2: this Worker, then
// Cloud Run's front end, which appends the address it saw). So the header is REPLACED with the
// visitor's address from Cloudflare; anything the client sent is dropped, never appended to.

const HOP_BY_HOP = [
  'host',
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
  'x-forwarded-for',
]

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return proxyToApi(request, url, env)
    }
    if (isProfilePath(url.pathname)) return serveApp(request, url, env)
    return env.ASSETS.fetch(request)
  },
}

// Public profiles (/@ana). Cloudflare's static assets layer canonicalises "/@ana" to
// "/%40ana" with a 307, and some apps encode the "@" themselves, so either form can arrive.
// Never redirect here (redirecting /%40 back to /@ loops with that 307): serve the app page for
// both, and the router swaps /%40ana for /@ana in the address bar without a reload.
export function isProfilePath(pathname) {
  return /^\/(@|%40)[^/]+\/?$/i.test(pathname)
}

function serveApp(request, url, env) {
  return env.ASSETS.fetch(new Request(new URL('/', url.origin), { headers: request.headers }))
}

async function proxyToApi(request, url, env) {
  const target = new URL(url.pathname + url.search, env.API_ORIGIN)
  const headers = new Headers(request.headers)
  for (const name of HOP_BY_HOP) headers.delete(name)
  for (const name of [...headers.keys()]) {
    if (name.startsWith('cf-')) headers.delete(name)
  }
  const visitor = request.headers.get('cf-connecting-ip')
  if (visitor) headers.set('x-forwarded-for', visitor)
  headers.set('x-forwarded-proto', 'https')

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
  const upstream = await fetch(target, {
    method: request.method,
    headers,
    // Buffered: API bodies are small (uploads are a few MB), and it avoids streaming quirks.
    body: hasBody ? await request.arrayBuffer() : undefined,
    redirect: 'manual', // pass redirects (OAuth, card taps) to the browser untouched
  })
  // Copy status and every header (including multiple Set-Cookie) as they came from the API.
  return new Response(upstream.body, upstream)
}
