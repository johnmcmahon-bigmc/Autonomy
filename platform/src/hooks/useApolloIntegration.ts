/**
 * useApolloIntegration — single source of truth for Apollo connection state.
 * Consumed by:
 *   - the Apollo settings page (`ApolloIntegration.tsx`)
 *   - the canvas Data Source modal (must show "Connect Apollo first" when
 *     a user picks Apollo without an active connection)
 */
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/integrations/supabase/client'
import { useAuth } from '@/contexts/AuthContext'

export interface ApolloIntegration {
  id: string
  account_name: string | null
  created_at?: string
  token_expires_at: string | null
  connection_data: any
  metadata_json: any
}

export interface UseApolloIntegrationResult {
  integration: ApolloIntegration | null
  isConnected: boolean
  requiresReconnect: boolean
  loading: boolean
  reload: () => Promise<void>
}

export function useApolloIntegration(productId: string | undefined): UseApolloIntegrationResult {
  const { user } = useAuth()
  const [integration, setIntegration] = useState<ApolloIntegration | null>(null)
  const [loading, setLoading] = useState(true)

  const reload = useCallback(async () => {
    if (!user?.id || !productId) {
      setIntegration(null)
      setLoading(false)
      return
    }
    try {
      setLoading(true)
      const { data: rows, error } = await supabase
        .rpc('get_integrations_for_product' as any, {
          p_user_id: user.id,
          p_product_id: productId,
        })
      if (error) {
        console.error('useApolloIntegration: RPC failed:', error)
        setIntegration(null)
        return
      }
      const row = (rows as any[])?.find((i: any) => i.integration_type === 'apollo') ?? null
      setIntegration(row as ApolloIntegration | null)
    } finally {
      setLoading(false)
    }
  }, [user?.id, productId])

  useEffect(() => { reload() }, [reload])

  const requiresReconnect = !!integration?.metadata_json?.requires_reconnect

  return {
    integration,
    isConnected: !!integration && !requiresReconnect,
    requiresReconnect,
    loading,
    reload,
  }
}
