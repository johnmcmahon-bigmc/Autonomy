import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { supabase } from '@/integrations/supabase/client'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/contexts/AuthContext'
import { ExternalLink, Users, Database, Send, RefreshCw } from "@/components/icons/ds"
import { Loader2 } from "lucide-react"
import { VeeTrendingUp } from '@/components/icons/VeeIcons'
import {
  IntegrationPageHeader,
  IntegrationConnectionCard,
  IntegrationCapabilitiesCard,
} from './shared'
import { getIntegrationIcon } from '@/lib/integrationIcons'
import { useApolloIntegration } from '@/hooks/useApolloIntegration'

interface ApolloIntegrationProps {
  productId: string
  productName?: string
}

export function ApolloIntegration({ productId, productName }: ApolloIntegrationProps) {
  const { integration, isConnected, requiresReconnect, loading, reload } = useApolloIntegration(productId)
  const [isConnecting, setIsConnecting] = useState(false)
  const { toast } = useToast()
  const { user } = useAuth()

  // Handle OAuth callback query params on page load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const connected = params.get('apollo_connected')
    const errorCode = params.get('apollo_error')

    if (connected === 'true') {
      toast({ title: 'Apollo connected', description: 'Your Apollo workspace has been linked successfully.' })
      reload()
      window.history.replaceState({}, '', window.location.pathname)
    }
    if (errorCode) {
      const messages: Record<string, string> = {
        missing_params: 'The authorisation request was incomplete. Please try again.',
        invalid_state: 'The connection session expired or was already used. Please try connecting again.',
        token_exchange: 'Apollo rejected the authorisation code — it may have expired. Please try again.',
        store_failed: 'Connected to Apollo but failed to save credentials. Please try again.',
        config_missing: 'Apollo OAuth credentials are not configured on the server.',
        unexpected: 'An unexpected error occurred during the Apollo connection. Please try again.',
      }
      toast({
        title: 'Apollo connection failed',
        description: messages[errorCode] ?? 'Apollo connection failed. Please try again.',
        variant: 'destructive',
      })
      window.history.replaceState({}, '', window.location.pathname)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleConnect = async () => {
    setIsConnecting(true)
    try {
      const { data, error } = await supabase.functions.invoke('apollo-oauth', {
        body: {
          product_id: productId,
          redirect_to: `${window.location.origin}/integrations/apollo`,
        },
      })
      if (error) throw error
      if (data?.error) throw new Error(data.error)
      window.location.href = data.auth_url
    } catch (err) {
      console.error('Error initiating Apollo OAuth:', err)
      toast({
        title: 'Connection Failed',
        description: err instanceof Error ? err.message : 'Failed to initiate Apollo connection',
        variant: 'destructive',
      })
      setIsConnecting(false)
    }
  }

  const handleDisconnect = async () => {
    if (!integration || !user?.id) return
    try {
      const { error } = await (supabase as any).rpc('delete_integration', {
        p_user_id: user.id,
        p_integration_id: integration.id,
      })
      if (error) throw error
      toast({ title: 'Disconnected', description: 'Apollo integration has been disconnected.' })
      await reload()
    } catch (err) {
      console.error('Error disconnecting Apollo:', err)
      toast({ title: 'Error', description: 'Failed to disconnect Apollo integration', variant: 'destructive' })
    }
  }

  const capabilities = [
    { icon: <Users className="h-4 w-4 text-[#594CE8]" />, title: 'Contact enrichment', description: 'Resolve a single email or domain into a 360° person + company profile.' },
    { icon: <VeeTrendingUp className="h-4 w-4 text-[#594CE8]" />, title: 'Discovery search', description: 'Boolean search across 275M+ verified contacts by seniority, department, and keyword.' },
    { icon: <Send className="h-4 w-4 text-[#594CE8]" />, title: 'Sequence enrolment', description: 'Add agent-qualified contacts directly into existing Apollo sequences.' },
    { icon: <Database className="h-4 w-4 text-[#594CE8]" />, title: 'Custom field writes', description: 'Write AI-derived signals (persona type, ICP fit, pain points) back to Apollo contact records.' },
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={<img src={getIntegrationIcon('Apollo')} alt="Apollo" className="h-8 w-8 object-contain" />}
        name="Apollo"
        description="Sense market shifts, enrich contacts, and enrol them into outbound sequences from the canvas."
        isConnected={isConnected}
      />

      {requiresReconnect && (
        <div className="rounded-ds-12 border border-[#F2D86E]/30 dark:border-[#F09C4B]/30 bg-gradient-to-br from-[#FFEBD6] to-[#FFF9F0] dark:from-[#3D2C1D] dark:to-[#241B12] px-4 py-3 text-sm text-[#10141A] dark:text-[#F8F8FF] flex items-center justify-between gap-3">
          <span>Apollo authorisation expired or was revoked. Reconnect to keep agents running.</span>
          <Button size="sm" variant="outline" onClick={handleConnect} disabled={isConnecting} className="gap-2 shrink-0">
            {isConnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Reconnect
          </Button>
        </div>
      )}

      <IntegrationConnectionCard
        isConnected={isConnected}
        accountName={integration?.account_name ?? undefined}
        connectedAt={integration?.created_at}
        onDisconnect={handleDisconnect}
        connectContent={
          <Button onClick={handleConnect} disabled={isConnecting} className="gap-2">
            {isConnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
            Connect Apollo{productName ? ` to ${productName}` : ''}
          </Button>
        }
      />

      <IntegrationCapabilitiesCard capabilities={capabilities} />
    </div>
  )
}
