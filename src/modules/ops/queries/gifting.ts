import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { shopKeys } from '../../shop/queries'
import {
  getGiftingSettings,
  updateGiftingSettings,
  voidGiftCode,
  type GiftCodeFilters,
  type GiftingSettingsInput,
} from '../services/gifting'
import { opsKeys } from './keys'
import { shopOpsKeys } from './shop'

export const giftingKeys = {
  all: () => [...shopOpsKeys.all(), 'gifting'] as const,
  settings: () => [...giftingKeys.all(), 'settings'] as const,
  codes: () => [...giftingKeys.all(), 'codes'] as const,
  codeList: (filters: GiftCodeFilters & { limit: number }) =>
    [...giftingKeys.codes(), 'list', filters] as const,
}

export function useStaffGiftingSettings() {
  return useQuery({ queryKey: giftingKeys.settings(), queryFn: () => getGiftingSettings() })
}

/** Saving refreshes the public settings (the checkout gift option) and the audit log. */
export function useUpdateGiftingSettings() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: GiftingSettingsInput) => updateGiftingSettings(input),
    onSuccess: (settings) => {
      client.setQueryData(giftingKeys.settings(), settings)
      void client.invalidateQueries({ queryKey: shopKeys.gifting() })
      void client.invalidateQueries({ queryKey: opsKeys.audit() })
    },
  })
}

/** Voiding refreshes the code lists, shop order details (their codes) and the audit log. */
export function useVoidGiftCode() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (code: string) => voidGiftCode(code),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: giftingKeys.codes() })
      void client.invalidateQueries({ queryKey: shopOpsKeys.orders() })
      void client.invalidateQueries({ queryKey: opsKeys.audit() })
    },
  })
}
