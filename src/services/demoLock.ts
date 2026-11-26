import { DEMO_DISABLED_TITLE, markDemoReadOnly } from './demoStatus'

/**
 * Disables every saving control on the page while a read-only demo session is open, in one place
 * instead of page by page (the API still refuses changes, and http.ts refuses them without a
 * network call). Covers controls rendered later too (dialogs, tabs) through a MutationObserver.
 *
 *   - submit buttons of forms (not `role="search"` forms) -> disabled
 *   - file inputs (uploads) -> disabled
 *   - switches that save when flipped (PrimeVue ToggleSwitch) -> disabled
 *   - drag-to-reorder handles (`draggable="true"`) -> not draggable
 *   - anything marked `data-demo-write` -> disabled
 *   - a form submitted anyway (Enter key) is stopped before its handler runs
 *
 * Opt out with `data-demo-allow` on the control or an ancestor (the demo request form, the demo
 * banner). Navigation, filters, search, tabs, previews and downloads are untouched.
 */
const SELECTOR = [
  'form:not([role="search"]) button[type="submit"]',
  'input[type="file"]',
  '.p-toggleswitch input',
  '[draggable="true"]',
  '[data-demo-write]',
].join(',')
const LOCKED = 'data-demo-locked'

function exempt(element: Element): boolean {
  return Boolean(element.closest('[data-demo-allow]'))
}

function lock(element: Element) {
  if (exempt(element)) return
  if (element.hasAttribute(LOCKED)) {
    // Already locked: re-assert if Vue re-rendered the binding (e.g. :disabled turned false).
    if (element.hasAttribute('data-demo-draggable')) element.setAttribute('draggable', 'false')
    else if ('disabled' in element && !element.disabled)
      (element as HTMLButtonElement).disabled = true
    return
  }
  const title = element.getAttribute('title')
  element.setAttribute(LOCKED, title ?? '')
  element.setAttribute('title', DEMO_DISABLED_TITLE)
  element.setAttribute('aria-disabled', 'true')
  if (element.getAttribute('draggable') === 'true') {
    element.setAttribute('draggable', 'false')
    element.setAttribute('data-demo-draggable', '')
  } else if ('disabled' in element) {
    ;(element as HTMLButtonElement).disabled = true
  }
  element.closest('.p-toggleswitch')?.classList.add('p-disabled')
}

function unlock(element: Element) {
  const title = element.getAttribute(LOCKED)
  element.removeAttribute(LOCKED)
  element.removeAttribute('aria-disabled')
  if (title) element.setAttribute('title', title)
  else element.removeAttribute('title')
  if (element.hasAttribute('data-demo-draggable')) {
    element.removeAttribute('data-demo-draggable')
    element.setAttribute('draggable', 'true')
  } else if ('disabled' in element) {
    ;(element as HTMLButtonElement).disabled = false
  }
  element.closest('.p-toggleswitch')?.classList.remove('p-disabled')
}

function sweep(root: ParentNode) {
  root.querySelectorAll(SELECTOR).forEach(lock)
}

function stopSubmit(event: Event) {
  const form = event.target
  if (!(form instanceof HTMLFormElement)) return
  if (form.getAttribute('role') === 'search' || exempt(form)) return
  event.preventDefault()
  event.stopImmediatePropagation()
  markDemoReadOnly()
}

/** Starts the lock on `root` (default document.body); returns the function that undoes it. */
export function installDemoLock(root: HTMLElement = document.body): () => void {
  sweep(root)
  let queued = false
  const observer = new MutationObserver(() => {
    if (queued) return
    queued = true
    queueMicrotask(() => {
      queued = false
      sweep(root)
    })
  })
  observer.observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['disabled', 'draggable', 'type'],
  })
  document.addEventListener('submit', stopSubmit, true)
  return () => {
    observer.disconnect()
    document.removeEventListener('submit', stopSubmit, true)
    root.querySelectorAll(`[${LOCKED}]`).forEach(unlock)
  }
}
