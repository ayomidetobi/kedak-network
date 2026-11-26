import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import PrimeVue from 'primevue/config'
import { beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { demoMode } from '../services/demoStatus'
import ActionButton from './ActionButton.vue'
import DemoBanner from './DemoBanner.vue'

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', name: 'landing', component: { template: '<div />' } },
    { path: '/signup', name: 'signup', component: { template: '<div />' } },
    { path: '/demo', name: 'demo-request', component: { template: '<div />' } },
  ],
})

function mountWith(component: unknown, props: Record<string, unknown> = {}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return mount(component as any, { props, global: { plugins: [PrimeVue, router] } })
}

const account = {
  id: 'usr_1',
  name: 'Kedak Demo',
  email: 'demo@kedak.site',
  createdAt: '',
  role: 'customer' as const,
}

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('DemoBanner', () => {
  it('shows the read-only notice with the end date for demo sessions', () => {
    useAuthStore().account = { ...account, demo: { endsAt: '2026-12-03T10:00:00Z' } }
    const wrapper = mountWith(DemoBanner)
    expect(wrapper.text()).toContain('read-only demo')
    expect(wrapper.text()).toContain('2026')
    expect(wrapper.text()).toContain('Get started')
    expect(wrapper.text()).toContain('Talk to us')
    expect(demoMode.value).toBe(true)
  })

  it('renders nothing for a normal account', () => {
    useAuthStore().account = { ...account, demo: null }
    const wrapper = mountWith(DemoBanner)
    expect(wrapper.text()).toBe('')
    expect(demoMode.value).toBe(false)
  })
})

describe('ActionButton in demo mode', () => {
  it('disables save and delete with the read-only title, not edit', async () => {
    useAuthStore().account = { ...account, demo: { endsAt: '2026-12-03T10:00:00Z' } }
    const save = mountWith(ActionButton, { kind: 'save' })
    const remove = mountWith(ActionButton, { kind: 'delete' })
    const edit = mountWith(ActionButton, { kind: 'edit' })
    expect(save.find('button').attributes('disabled')).toBeDefined()
    expect(save.find('button').attributes('title')).toBe('Read-only demo')
    expect(remove.find('button').attributes('disabled')).toBeDefined()
    expect(edit.find('button').attributes('disabled')).toBeUndefined()
  })
})
