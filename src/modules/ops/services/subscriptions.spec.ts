import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as http from '../../../services/http'
import { ServiceError } from '../../../services/errors'
import {
  cancelAtPeriodEnd,
  endSubscription,
  findSubscriptions,
  getSubscriptionStats,
  resumeSubscription,
  stripeSubscriptionUrl,
} from './subscriptions'

vi.mock('../../../services/http', () => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
  download: vi.fn(),
}))

const get = vi.mocked(http.get)
const post = vi.mocked(http.post)

beforeEach(() => vi.resetAllMocks())

describe('subscriptions reads', () => {
  it('lists with only the filters in use', async () => {
    const page = { data: [], nextCursor: null, total: 0 }
    get.mockResolvedValue(page)
    const result = await findSubscriptions({
      q: 'amara',
      status: 'active',
      plan: undefined,
      provider: 'manual',
      sort: 'amount',
      limit: 20,
      cursor: null,
    })
    expect(result).toBe(page)
    expect(get).toHaveBeenCalledWith('/connect/ops/subscriptions', {
      q: 'amara',
      status: 'active',
      provider: 'manual',
      sort: 'amount',
      limit: 20,
    })
  })

  it('reads the stats', async () => {
    const stats = {
      active: 1,
      trialing: 0,
      pastDue: 0,
      canceled: 0,
      manual: 1,
      mrr: { amount: 800, currency: 'EUR' },
    }
    get.mockResolvedValue(stats)
    expect(await getSubscriptionStats()).toEqual(stats)
    expect(get).toHaveBeenCalledWith('/connect/ops/subscriptions/stats')
  })

  it('builds the Stripe dashboard link', () => {
    expect(stripeSubscriptionUrl('sub_1Q abc')).toBe(
      'https://dashboard.stripe.com/subscriptions/sub_1Q%20abc',
    )
  })
})

describe('subscription writes', () => {
  it('posts cancel, resume and end with the note', async () => {
    post.mockResolvedValue({ id: 'sub_1' })
    await cancelAtPeriodEnd('sub_1', 'Deal ends')
    await resumeSubscription('sub_1')
    await endSubscription('sub_1', '  Partner left  ')
    expect(post.mock.calls).toEqual([
      ['/connect/ops/subscriptions/sub_1/cancel', { note: 'Deal ends' }],
      ['/connect/ops/subscriptions/sub_1/resume', { note: '' }],
      ['/connect/ops/subscriptions/sub_1/end', { note: 'Partner left' }],
    ])
  })

  it('passes API errors through (409 managed_by_provider)', async () => {
    post.mockRejectedValue(
      new ServiceError('Change it in the Stripe dashboard.', 'managed_by_provider'),
    )
    await expect(cancelAtPeriodEnd('sub_2')).rejects.toMatchObject({ code: 'managed_by_provider' })
  })
})
