import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as http from '../../../services/http'
import { ServiceError } from '../../../services/errors'
import * as accounts from './accounts'
import {
  findOverrides,
  getFeatureFlags,
  getPlans,
  removeOverride,
  resetFeatureFlag,
  setFeatureFlag,
  setYearlyDiscount,
  updatePlan,
  yearlyPrices,
} from './plans'
import type { OpsEntitlementOverride } from '../types'

vi.mock('../../../services/http', () => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
  download: vi.fn(),
}))
vi.mock('./accounts', () => ({ removeFeatureOverride: vi.fn() }))

const get = vi.mocked(http.get)
const patch = vi.mocked(http.patch)
const put = vi.mocked(http.put)
const del = vi.mocked(http.del)

beforeEach(() => vi.resetAllMocks())

describe('plans', () => {
  it('reads the catalogue', async () => {
    const catalogue = { plans: [], yearlyDiscountPercent: 20 }
    get.mockResolvedValue(catalogue)
    expect(await getPlans()).toBe(catalogue)
    expect(get).toHaveBeenCalledWith('/connect/ops/plans')
  })

  it('patches a price or visibility with the note', async () => {
    patch.mockResolvedValue({
      key: 'pro',
      stripeSynced: false,
      stripeMessage: 'Stripe isn’t set up',
    })
    const plan = await updatePlan('pro', { monthlyPrice: { amount: 950, currency: 'EUR' } }, 'New')
    expect(plan.stripeSynced).toBe(false)
    expect(patch).toHaveBeenCalledWith('/connect/ops/plans/pro', {
      monthlyPrice: { amount: 950, currency: 'EUR' },
      note: 'New',
    })
    await updatePlan('free', { visible: false })
    expect(patch).toHaveBeenLastCalledWith('/connect/ops/plans/free', { visible: false, note: '' })
  })

  it('sets the yearly discount', async () => {
    put.mockResolvedValue({ plans: [], yearlyDiscountPercent: 25 })
    await setYearlyDiscount(25, 'Promo')
    expect(put).toHaveBeenCalledWith('/connect/ops/plans/discount', {
      yearlyDiscountPercent: 25,
      note: 'Promo',
    })
  })

  it('surfaces field errors from the API', async () => {
    patch.mockRejectedValue(
      new ServiceError('The Free plan has no price.', 'validation_failed', {
        monthlyPrice: 'The Free plan has no price.',
      }),
    )
    await expect(
      updatePlan('free', { monthlyPrice: { amount: 100, currency: 'EUR' } }),
    ).rejects.toMatchObject({ fields: { monthlyPrice: 'The Free plan has no price.' } })
  })

  it('computes yearly prices like the API (half up to the cent)', () => {
    expect(yearlyPrices(800, 20)).toEqual({ perMonth: 640, perYear: 7680 })
    expect(yearlyPrices(999, 15)).toEqual({ perMonth: 849, perYear: 10188 })
    expect(yearlyPrices(950, 25)).toEqual({ perMonth: 713, perYear: 8556 })
  })
})

describe('feature flags', () => {
  it('lists, switches and resets', async () => {
    get.mockResolvedValue([])
    put.mockResolvedValue({ key: 'sharing.wallet', enabled: false })
    del.mockResolvedValue({ key: 'sharing.wallet', override: null })
    await getFeatureFlags()
    await setFeatureFlag('sharing.wallet', false, 'Bug')
    await resetFeatureFlag('sharing.wallet', 'Fixed')
    expect(get).toHaveBeenCalledWith('/connect/ops/features')
    expect(put).toHaveBeenCalledWith('/connect/ops/features/sharing.wallet/flag', {
      enabled: false,
      note: 'Bug',
    })
    expect(del).toHaveBeenCalledWith('/connect/ops/features/sharing.wallet/flag', {
      data: { note: 'Fixed' },
    })
  })
})

describe('overrides overview', () => {
  it('lists with the filters in use', async () => {
    get.mockResolvedValue({ data: [], nextCursor: null, total: 0 })
    await findOverrides({ q: '', mode: 'grant', sort: 'expiring', limit: 10 })
    expect(get).toHaveBeenCalledWith('/connect/ops/overrides', {
      mode: 'grant',
      sort: 'expiring',
      limit: 10,
    })
  })

  it('removes through the account endpoint', async () => {
    const override = {
      account: { id: 'usr_1', name: 'A', email: 'a@example.com' },
      feature: 'sharing.wallet',
    } as OpsEntitlementOverride
    await removeOverride(override)
    expect(accounts.removeFeatureOverride).toHaveBeenCalledWith('usr_1', 'sharing.wallet')
  })
})
