import { afterEach, describe, expect, it } from 'vitest'
import {
  applyPlanCatalogue,
  planPrice,
  resetPlanCatalogue,
  visiblePlans,
  yearlyDiscountPercent,
  type PublicPlanCatalogue,
} from './plans'

const eur = (amount: number) => ({ amount, currency: 'EUR' })

afterEach(() => resetPlanCatalogue())

describe('live plan prices', () => {
  it('shows the code defaults until the API answers', () => {
    expect(yearlyDiscountPercent()).toBe(20)
    expect(visiblePlans().map((plan) => plan.key)).toEqual(['free', 'pro', 'team'])
    expect(planPrice('pro', 'month').amount).toBe('€8')
    expect(planPrice('pro', 'year')).toMatchObject({ perMonth: 6.4, billedYearly: 76.8 })
    expect(planPrice('free', 'year').amount).toBe('€0')
  })

  it('uses GET /connect/plans: prices, discount and hidden Free', () => {
    const catalogue: PublicPlanCatalogue = {
      yearlyDiscountPercent: 25,
      data: [
        {
          key: 'pro',
          name: 'Pro',
          perMember: false,
          prices: { month: eur(950), year: eur(8556) },
          yearlyPerMonth: eur(713),
          yearlyDiscountPercent: 25,
        },
        {
          key: 'team',
          name: 'Team',
          perMember: true,
          prices: { month: eur(600), year: eur(5400) },
          yearlyPerMonth: eur(450),
          yearlyDiscountPercent: 25,
        },
      ],
    }
    applyPlanCatalogue(catalogue)
    expect(visiblePlans().map((plan) => plan.key)).toEqual(['pro', 'team'])
    expect(yearlyDiscountPercent()).toBe(25)
    expect(planPrice('pro', 'month').amount).toBe('€9.50')
    expect(planPrice('pro', 'year')).toMatchObject({
      perMonth: 7.13,
      billedYearly: 85.56,
      savingPercent: 25,
    })
    expect(planPrice('team', 'year').note).toBe('€54 per member billed yearly')
  })
})
