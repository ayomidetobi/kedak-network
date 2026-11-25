import { QueryClient } from '@tanstack/vue-query'
import { NotFoundError, PendingIntegrationError } from '../services/errors'

/** One client for the app. Mock services never fail transiently, so retries are minimal. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (count, error) =>
        !(error instanceof NotFoundError) && !(error instanceof PendingIntegrationError) && count < 1,
    },
    mutations: { retry: false },
  },
})
