import { flushPromises, mount } from '@vue/test-utils'
import PrimeVue from 'primevue/config'
import Select from 'primevue/select'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

vi.mock('../services/demo', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/demo')>()
  return { ...actual, requestDemo: vi.fn() }
})

import { requestDemo, validateDemoRequest } from '../services/demo'
import { ServiceError } from '../services/errors'
import DemoRequestView from './DemoRequestView.vue'

const mockedRequest = vi.mocked(requestDemo)
// jsdom has no matchMedia; PrimeVue's Select asks for it on mount.
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
})) as typeof window.matchMedia
// ...nor ResizeObserver (the auto-resizing Textarea).
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver
const stub = { template: '<div />' }

async function mountView(query = '') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'landing', component: stub },
      { path: '/signup', name: 'signup', component: stub },
      { path: '/teams', name: 'teams-overview', component: stub },
      { path: '/demo', name: 'demo-request', component: DemoRequestView },
    ],
  })
  await router.push(`/demo${query}`)
  await router.isReady()
  return mount(DemoRequestView, { global: { plugins: [PrimeVue, router] } })
}

async function fill(wrapper: Awaited<ReturnType<typeof mountView>>) {
  await wrapper.find('#demo-name').setValue('Ada Lovelace')
  await wrapper.find('#demo-email').setValue('Ada@Analytical.io')
  await wrapper.find('#demo-company').setValue('Analytical Engines')
  wrapper.findComponent(Select).vm.$emit('update:modelValue', '11-50')
  await flushPromises()
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('validateDemoRequest', () => {
  it('checks the same limits as the API', () => {
    const errors = validateDemoRequest({
      name: 'A',
      email: 'nope',
      company: '',
      teamSize: '',
      message: 'x'.repeat(1001),
      source: 'demo',
      website: '',
    })
    expect(Object.keys(errors).sort()).toEqual(['company', 'email', 'message', 'name', 'teamSize'])
  })
})

describe('DemoRequestView', () => {
  it('shows field errors without calling the API', async () => {
    const wrapper = await mountView()
    await wrapper.find('form').trigger('submit')
    expect(mockedRequest).not.toHaveBeenCalled()
    expect(wrapper.findAll('.ops-field-error').length).toBe(4)
  })

  it('has a hidden honeypot field that is sent as is', async () => {
    mockedRequest.mockResolvedValue()
    const wrapper = await mountView('?from=teams')
    const honeypot = wrapper.find('input[name="website"]')
    expect(honeypot.attributes('tabindex')).toBe('-1')
    await fill(wrapper)
    await honeypot.setValue('http://bot.example')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(mockedRequest).toHaveBeenCalledTimes(1)
    expect(mockedRequest.mock.calls[0]![0]).toMatchObject({
      name: 'Ada Lovelace',
      teamSize: '11-50',
      source: 'teams',
      website: 'http://bot.example',
    })
  })

  it('confirms on screen after sending (no email is sent)', async () => {
    mockedRequest.mockResolvedValue()
    const wrapper = await mountView()
    await fill(wrapper)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('we’ve got your request')
    expect(wrapper.text()).toContain('ada@analytical.io')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('maps API field errors back onto the form', async () => {
    mockedRequest.mockRejectedValue(
      new ServiceError('Some details need fixing.', 'validation_failed', {
        email: 'Use your work email address.',
      }),
    )
    const wrapper = await mountView()
    await fill(wrapper)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Use your work email address.')
  })
})
