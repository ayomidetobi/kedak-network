import { config } from '@vue/test-utils'

config.global.stubs = {}

/**
 * Node 26 ships its own `localStorage` global, which shadows jsdom's and throws unless Node is
 * started with --localstorage-file. The mock services persist to localStorage, so every spec gets
 * a fresh in-memory Storage instead.
 */
class MemoryStorage implements Storage {
  private items = new Map<string, string>()

  get length() {
    return this.items.size
  }

  clear() {
    this.items.clear()
  }

  getItem(key: string) {
    return this.items.has(key) ? this.items.get(key)! : null
  }

  key(index: number) {
    return [...this.items.keys()][index] ?? null
  }

  removeItem(key: string) {
    this.items.delete(key)
  }

  setItem(key: string, value: string) {
    this.items.set(key, String(value))
  }
}

for (const name of ['localStorage', 'sessionStorage'] as const) {
  Object.defineProperty(globalThis, name, {
    value: new MemoryStorage(),
    configurable: true,
    writable: true,
  })
}
