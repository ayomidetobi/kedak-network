import type { RouteLocationRaw, Router } from 'vue-router'

/**
 * Page code is split per route and normally downloads on click. This fetches it earlier so a
 * click shows the page at once:
 *
 * - idle: the main public pages, once the first page has loaded and the browser is idle;
 * - intent: any page whose link the visitor hovers, focuses or touches.
 *
 * Only code is fetched (no API calls), each route once. Skipped with Data Saver or on 2G.
 */
const IDLE_ROUTES = [
  'landing',
  'pricing',
  'teams-overview',
  'integrations-overview',
  'help',
  'public-profile',
  'signup',
  'login',
  'demo-request',
  'legal',
  'shop',
]

type Loader = () => Promise<unknown>
const done = new WeakSet<Loader>()

function slowConnection(): boolean {
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string }
    }
  ).connection
  return Boolean(connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? ''))
}

function loadersFor(router: Router, to: RouteLocationRaw): Loader[] {
  try {
    return router
      .resolve(to)
      .matched.flatMap((record) => Object.values(record.components ?? {}))
      .filter((component): component is Loader => typeof component === 'function')
  } catch {
    return []
  }
}

function prefetch(router: Router, to: RouteLocationRaw): void {
  for (const load of loadersFor(router, to)) {
    if (done.has(load)) continue
    done.add(load)
    // A failed prefetch is harmless: the click loads it again (and shows any error then).
    load().catch(() => done.delete(load))
  }
}

function whenIdle(callback: () => void): void {
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => void })
    .requestIdleCallback
  if (idle) idle(callback)
  else setTimeout(callback, 1500)
}

export function installPrefetch(router: Router): void {
  if (typeof window === 'undefined' || slowConnection()) return

  void router.isReady().then(() =>
    whenIdle(() => {
      for (const name of IDLE_ROUTES) {
        if (!router.hasRoute(name)) continue
        const params =
          name === 'public-profile'
            ? { slug: 'example' }
            : name === 'legal'
              ? { page: 'terms' }
              : {}
        prefetch(router, { name, params })
      }
    }),
  )

  const onIntent = (event: Event) => {
    const link = (event.target as Element | null)?.closest?.('a[href]')
    if (!(link instanceof HTMLAnchorElement)) return
    if (link.origin !== window.location.origin || link.target === '_blank') return
    prefetch(router, link.pathname + link.search)
  }
  for (const type of ['mouseover', 'focusin', 'touchstart']) {
    document.addEventListener(type, onIntent, { passive: true, capture: true })
  }
}
