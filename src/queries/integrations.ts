import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import * as integrationsApi from '../services/integrations'
import type { IntegrationDetail } from '../services/integrations'

export const integrationKeys = {
  all: () => ['integrations'] as const,
  list: () => ['integrations', 'list'] as const,
  detail: (id: string) => ['integrations', 'detail', id] as const,
}

export function useIntegrations() {
  return useQuery({
    queryKey: integrationKeys.list(),
    queryFn: () => integrationsApi.listIntegrations(),
  })
}

export function useIntegration(id: MaybeRefOrGetter<string | null | undefined>) {
  return useQuery({
    queryKey: computed(() => integrationKeys.detail(toValue(id) ?? '')),
    queryFn: () => integrationsApi.getIntegration(toValue(id)!),
    enabled: computed(() => Boolean(toValue(id))),
  })
}

export function useSaveIntegrationConfig() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: { id: string; config: Record<string, string | boolean> }) =>
      integrationsApi.saveIntegrationConfig(input.id, input.config),
    onSuccess: (integration: IntegrationDetail) => {
      client.setQueryData(integrationKeys.detail(integration.id), integration)
      void client.invalidateQueries({ queryKey: integrationKeys.list() })
    },
  })
}

/**
 * Connect: OAuth providers redirect the browser to the provider; webhooks come back connected.
 * Rejects with PendingIntegrationError when the server has no credentials for the provider.
 */
export function useConnectIntegration() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => integrationsApi.connectIntegration(id),
    onSuccess: (result) => {
      if ('authorizeUrl' in result) return
      client.setQueryData(integrationKeys.detail(result.id), result)
      void client.invalidateQueries({ queryKey: integrationKeys.list() })
    },
  })
}

/** Send a test event; a failed test rejects with the reason. */
export function useTestIntegration() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => integrationsApi.testIntegration(id),
    onSettled: (_result, _error, id) =>
      void client.invalidateQueries({ queryKey: integrationKeys.detail(id) }),
  })
}

export function useDisconnectIntegration() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => integrationsApi.disconnectIntegration(id),
    onSuccess: (integration: IntegrationDetail) => {
      client.setQueryData(integrationKeys.detail(integration.id), integration)
      void client.invalidateQueries({ queryKey: integrationKeys.list() })
    },
  })
}
