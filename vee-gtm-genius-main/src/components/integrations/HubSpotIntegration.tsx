import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { ExternalLink, Users, Building2, Database } from "@/components/icons/ds";
import { Loader2, LifeBuoy } from "lucide-react";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';
import { IntegrationPageHeader, IntegrationConnectionCard, IntegrationCapabilitiesCard, IntegrationSyncCard } from './shared';
import { HubSpotPipelineSettings } from './HubSpotPipelineSettings';
import { HubSpotCustomObjectsSettings } from './HubSpotCustomObjectsSettings';

interface HubSpotIntegrationProps {
  productId: string;
  productName?: string;
}

interface Integration {
  id: string;
  portal_id: string;
  account_name: string;
  last_synced_at: string;
  created_at: string;
}

interface SyncLog {
  id: string;
  sync_type: string;
  status: string;
  records_processed: number;
  records_created: number;
  records_updated: number;
  error_message: string;
  started_at: string;
  completed_at: string;
  sync_source?: string | null;
}

interface PipelineBreakdown {
  label: string;
  count: number;
  stages: { label: string; count: number }[];
}

export function HubSpotIntegration({ productId, productName }: HubSpotIntegrationProps) {
  const [integration, setIntegration] = useState<Integration | null>(null);
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [pipelineBreakdown, setPipelineBreakdown] = useState<PipelineBreakdown[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { user } = useAuth();

  const loadIntegration = async () => {
    try {
      if (!user?.id) return;
      // Use RPC to avoid connection-pool RLS issue
      const { data: rows, error } = await supabase
        .rpc('get_integrations_for_product' as any, {
          p_user_id:    user.id,
          p_product_id: productId,
        });

      if (error) throw error;
      const data = (rows as any[])?.find((i: any) => i.integration_type === 'hubspot') ?? null;
      setIntegration(data);

      if (data) {
        // Load sync logs via SECURITY DEFINER RPC. The RPC takes p_user_id
        // explicitly because Clerk sessions have no Supabase JWT, so neither
        // auth.uid() nor app.current_user_id are populated server-side — the
        // only reliable identity source is the Clerk user.id we hold in React.
        let logs: SyncLog[] = [];
        const { data: rpcLogs, error: rpcError } = await supabase
          .rpc('get_hubspot_sync_logs' as any, {
            p_user_id: user.id,
            p_integration_id: data.id,
          });

        if (rpcError) {
          // RPC not yet deployed — fall back to direct table query (may return 0 rows
          // if RLS is still broken, but at least the page load succeeds)
          console.warn('get_hubspot_sync_logs RPC unavailable, falling back to direct query:', rpcError.message);
          const { data: directLogs } = await supabase
            .from('hubspot_sync_logs')
            .select('*')
            .eq('integration_id', data.id)
            .order('started_at', { ascending: false })
            .limit(20);
          logs = (directLogs as SyncLog[]) || [];
        } else {
          logs = (rpcLogs as SyncLog[]) || [];
        }
        setSyncLogs(logs);

        // Fetch deals for pipeline+stage breakdown
        const { data: dealRows } = await supabase
          .from('hubspot_deals')
          .select('pipeline_label, deal_stage_label')
          .eq('integration_id', data.id)
          .not('pipeline_label', 'is', null);

        // Build breakdown: pipeline → { total, stages }
        const pipelineMap: Record<string, { total: number; stages: Record<string, number> }> = {};
        for (const row of dealRows ?? []) {
          const pl = (row as any).pipeline_label ?? 'Unknown';
          const sl = (row as any).deal_stage_label ?? 'Unknown';
          if (!pipelineMap[pl]) pipelineMap[pl] = { total: 0, stages: {} };
          pipelineMap[pl].total++;
          pipelineMap[pl].stages[sl] = (pipelineMap[pl].stages[sl] ?? 0) + 1;
        }
        setPipelineBreakdown(
          Object.entries(pipelineMap)
            .map(([label, { total, stages }]) => ({
              label,
              count: total,
              stages: Object.entries(stages)
                .map(([slabel, count]) => ({ label: slabel, count }))
                .sort((a, b) => b.count - a.count),
            }))
            .sort((a, b) => b.count - a.count),
        );
      }
    } catch (error) {
      console.error('Error loading integration:', error);
      toast({
        title: "Error",
        description: "Failed to load HubSpot integration status",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIntegration();
  }, [productId, user?.id]);

  // Poll every 3 s while any sync is running so the timeline updates live
  useEffect(() => {
    const hasRunning = syncLogs.some(l => l.status === 'running');
    if (!hasRunning) return;
    const interval = setInterval(() => loadIntegration(), 3000);
    return () => clearInterval(interval);
  }, [syncLogs]);

  // Handle OAuth callback query params on page load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get('hubspot_connected');
    const errorCode = params.get('hubspot_error');

    if (connected === 'true') {
      toast({ title: 'HubSpot connected', description: 'Your HubSpot account has been linked successfully.' });
      loadIntegration();
      window.history.replaceState({}, '', window.location.pathname);
    }
    if (errorCode) {
      const messages: Record<string, string> = {
        missing_params: 'The authorisation request was incomplete. Please try again.',
        invalid_state: 'The connection session expired or was already used. Please try connecting again.',
        token_exchange: 'HubSpot rejected the authorisation code — it may have expired. Please try again.',
        store_failed: 'Connected to HubSpot but failed to save credentials. Please try again.',
        unexpected: 'An unexpected error occurred during the HubSpot connection. Please try again.',
      };
      toast({
        title: 'HubSpot connection failed',
        description: messages[errorCode] ?? 'HubSpot connection failed. Please try again.',
        variant: 'destructive',
      });
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const handleConnect = async () => {
    setIsConnecting(true);
    try {
      const { data, error } = await supabase.functions.invoke('hubspot-oauth', {
        body: { product_id: productId, redirect_to: `${window.location.origin}/integrations/hubspot` }
      });

      if (error) throw error;

      // Redirect to HubSpot OAuth
      window.location.href = data.auth_url;
    } catch (error) {
      console.error('Error initiating OAuth:', error);
      toast({
        title: "Connection Failed",
        description: "Failed to initiate HubSpot connection",
        variant: "destructive",
      });
      setIsConnecting(false);
    }
  };

  const handleSync = async () => {
    if (!integration) return;

    setIsSyncing(true);
    try {
      const hasCustomObjects = Array.isArray(
        (integration as any).connection_data?.selected_custom_objects,
      )
        ? (integration as any).connection_data.selected_custom_objects.length > 0
        : false;
      const syncTypes = [
        'pipelines',
        'contacts',
        'companies',
        'deals',
        'tickets',
        'notes',
        'meetings',
        ...(hasCustomObjects ? ['custom_objects'] : []),
      ];
      const { data, error } = await supabase.functions.invoke('hubspot-sync', {
        body: {
          integration_id: integration.id,
          sync_types: syncTypes,
          sync_source: 'manual'
        }
      });

      if (error) throw error;

      toast({
        title: "Sync Complete",
        description: "HubSpot data has been synced successfully",
      });
    } catch (error: any) {
      // Extract the actual error message from the edge function response
      let description = "Failed to start HubSpot data sync";
      try {
        const body = await error?.context?.json?.();
        if (body?.error) description = body.error;
      } catch {}
      console.error('Error starting sync:', error, description);
      toast({
        title: "Sync Failed",
        description,
        variant: "destructive",
      });
    } finally {
      // hubspot-sync is synchronous — logs are already written by the time
      // we reach here. Reload immediately so the timeline updates at once,
      // and clear isSyncing after so the optimistic card swaps to real data.
      await loadIntegration();
      setIsSyncing(false);
    }
  };

  const handleDisconnect = async () => {
    if (!integration || !user?.id) return;

    try {
      const { error } = await supabase
        .rpc('delete_integration' as any, {
          p_user_id:        user.id,
          p_integration_id: integration.id,
        });

      if (error) throw error;

      toast({
        title: "Disconnected",
        description: "HubSpot integration has been disconnected",
      });

      setIntegration(null);
      setSyncLogs([]);
    } catch (error) {
      console.error('Error disconnecting:', error);
      toast({
        title: "Error",
        description: "Failed to disconnect HubSpot integration",
        variant: "destructive",
      });
    }
  };

  const capabilities = [
    { icon: <Users className="h-4 w-4 text-[#594CE8]" />, title: 'Contact sync', description: 'Pull all CRM contacts with lifecycle stage and lead status.' },
    { icon: <VeeTrendingUp className="h-4 w-4 text-[#594CE8]" />, title: 'Deal pipeline', description: 'Import active and recently closed deals with attribution.' },
    { icon: <Building2 className="h-4 w-4 text-[#594CE8]" />, title: 'Company data', description: 'Sync company records with firmographic enrichment.' },
    { icon: <LifeBuoy className="h-4 w-4 text-[#594CE8]" />, title: 'Service tickets', description: 'Pull tickets from all Service pipelines (Customer Support, Customer Success, Implementation, etc).' },
    { icon: <Database className="h-4 w-4 text-[#594CE8]" />, title: 'Custom objects', description: 'Discover and sync any custom object schemas defined in your HubSpot portal.' },
  ];

  if (loading) return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={<img src="/lovable-uploads/5a90f014-cb61-4fee-b10d-b5e06dcc3389.png" alt="HubSpot" className="h-8 w-8 object-contain" />}
        name="HubSpot"
        description="Sync contacts, deals, and sales data from your HubSpot CRM."
        isConnected={!!integration}
      />
      <IntegrationConnectionCard
        isConnected={!!integration}
        accountName={integration ? `${integration.account_name} (Portal: ${integration.portal_id})` : undefined}
        connectedAt={integration?.created_at}
        onDisconnect={handleDisconnect}
        connectContent={
          <Button onClick={handleConnect} disabled={isConnecting} className="gap-2">
            {isConnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
            Connect HubSpot{productName ? ` to ${productName}` : ''}
          </Button>
        }
      />
      <IntegrationCapabilitiesCard capabilities={capabilities} />
      {integration && (
        <HubSpotPipelineSettings
          integrationId={integration.id}
          initialSelectedPipelines={(integration as any).connection_data?.selected_pipelines || []}
          initialSelectedTicketPipelines={
            (integration as any).connection_data?.selected_ticket_pipelines || []
          }
        />
      )}
      {integration && (
        <HubSpotCustomObjectsSettings
          integrationId={integration.id}
          initialSelected={(integration as any).connection_data?.selected_custom_objects || []}
        />
      )}
      {integration && (
        <IntegrationSyncCard
          lastSyncedAt={integration.last_synced_at}
          logs={syncLogs}
          pipelineBreakdown={pipelineBreakdown}
          onSyncNow={handleSync}
          isSyncing={isSyncing}
          integrationName="HubSpot"
          integrationLogo="https://cdn.simpleicons.org/hubspot"
        />
      )}
    </div>
  );
}
