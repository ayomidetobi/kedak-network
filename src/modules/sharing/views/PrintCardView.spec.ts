import { flushPromises, mount } from '@vue/test-utils'
import PrimeVue from 'primevue/config'
import ToastService from 'primevue/toastservice'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { setDemoMode } from '../../../services/demoStatus'
import PrintCardView from './PrintCardView.vue'

const { saveSpy, downloadSpy, uploadSpy } = vi.hoisted(() => ({
  saveSpy: vi.fn().mockResolvedValue({}),
  downloadSpy: vi.fn().mockResolvedValue({ remaining: 2 }),
  uploadSpy: vi.fn(),
}))

const profile = {
  id: 'pro_1',
  slug: 'ayo',
  isPrimary: true,
  fullName: 'Ayo Kedak',
  jobTitle: 'CEO',
  company: 'Kedak Tech',
  phone: '',
  email: 'demo@kedak.site',
  website: '',
  location: 'Lisbon, Portugal',
  branding: { logoUrl: null, accent: '#1f5fbf' },
  companyProfile: { name: '', website: '', logoUrl: null },
}

vi.mock('../../../queries/profiles', () => ({
  useProfiles: () => ({ data: ref([profile]), isPending: ref(false), error: ref(null) }),
}))
vi.mock('../../../queries/printCard', () => ({
  usePrintCard: () => ({
    data: ref({
      profileId: 'pro_1',
      design: null,
      updatedAt: null,
      quota: { limit: 3, used: 0, remaining: 3, resetsAt: '2026-12-01T00:00:00Z' },
    }),
    isPending: ref(false),
    error: ref(null),
  }),
  useSavePrintCard: () => ({ mutateAsync: saveSpy }),
  useRecordPrintCardDownload: () => ({ mutateAsync: downloadSpy }),
}))
vi.mock('../../../services/printCard', () => ({
  uploadCardBackground: (...args: unknown[]) => uploadSpy(...args),
}))
vi.mock('../../../features/useFeatures', () => ({
  useFeatures: () => ({ plan: ref('team'), ready: ref(true), can: () => true }),
}))

// The templates panel emits a template choice: the simplest way to change the design.
const TemplatesStub = defineComponent({
  emits: ['select'],
  setup(_props, { emit }) {
    return () =>
      h('button', {
        type: 'button',
        class: 'choose-template',
        onClick: () => emit('select', 'bold'),
      })
  },
})

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: '/', name: 'print-card', component: { template: '<div />' } },
    { path: '/p', name: 'profiles', component: { template: '<div />' } },
    { path: '/plans', name: 'plans', component: { template: '<div />' } },
    { path: '/e/:id', name: 'profile-edit', component: { template: '<div />' } },
  ],
})

function mountView() {
  return mount(PrintCardView, {
    global: {
      plugins: [PrimeVue, ToastService, router],
      stubs: {
        PrintCardCanvas: true,
        TemplatesPanel: TemplatesStub,
        ProfilePicker: true,
        Skeleton: true,
      },
    },
  })
}

function downloadButton(wrapper: ReturnType<typeof mountView>) {
  const button = wrapper.findAll('button').find((item) => item.text().startsWith('Download'))
  if (!button) throw new Error('no download button')
  return button
}

beforeEach(async () => {
  vi.useFakeTimers()
  saveSpy.mockClear()
  window.matchMedia = vi.fn().mockReturnValue({
    matches: true, // desktop: the docked tools render
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
  await router.push('/')
})

afterEach(() => {
  setDemoMode(false)
  vi.useRealTimers()
})

describe('PrintCardView in demo mode', () => {
  it('lets the visitor edit locally but never saves, and keeps Download disabled', async () => {
    setDemoMode(true)
    const wrapper = mountView()
    await flushPromises()
    await wrapper.find('.choose-template').trigger('click')
    await vi.advanceTimersByTimeAsync(20_000)
    expect(saveSpy).not.toHaveBeenCalled()
    expect(wrapper.find('.print-save-state').text()).toContain('Demo: changes aren’t saved')
    const download = downloadButton(wrapper)
    expect(download.attributes('disabled')).toBeDefined()
    expect(download.attributes('title')).toBe('Read-only demo')
    wrapper.unmount() // leaving the page doesn't flush a save either
    expect(saveSpy).not.toHaveBeenCalled()
  })

  it('autosaves for a normal account', async () => {
    const wrapper = mountView()
    await flushPromises()
    await wrapper.find('.choose-template').trigger('click')
    await vi.advanceTimersByTimeAsync(1500)
    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(downloadButton(wrapper).attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })
})
