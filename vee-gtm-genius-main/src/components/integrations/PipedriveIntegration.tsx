import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { ExternalLink, Users, Building2, FileText, Paperclip } from "@/components/icons/ds";
import { Loader2, CalendarCheck } from "lucide-react";
import { VeeTrendingUp } from '@/components/icons/VeeIcons';
import {
  IntegrationPageHeader,
  IntegrationConnectionCard,
  IntegrationCapabilitiesCard,
} from './shared';
import { PipedrivePipelineSettings } from './PipedrivePipelineSettings';
import { PipedriveAuditCard } from './PipedriveAuditCard';
import { getIntegrationIcon } from '@/lib/integrationIcons';

interface PipedriveIntegrationProps {
  productId: string;
  productName?: string;
}

interface Integration {
  id: string;
  portal_id: string;
  account_name: string;
  last_synced_at: string;
  created_at: string;
  connection_data?: Record<string, any>;
  token_expires_at?: string | null;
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

const PIPEDRIVE_SYNC_TYPES = [
  'field_mappings',
  'pipelines',
  'persons',
  'organizations',
  'deals',
  'activities',
  'notes',
  'files_metadata',
  'leads',
  'products',
];

export function PipedriveIntegration({ productId, productName }: PipedriveIntegrationProps) {
  const [integration, setIntegration] = useState<Integration | null>(null);
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { user } = useAuth();

  const loadIntegration = async () => {
    try {
      if (!user?.id) return;
      const { data: rows, error } = await supabase
        .rpc('get_integrations_for_product' as any, {
          p_user_id: user.id,
          p_product_id: productId,
        });
      if (error) throw error;
      const data = (rows as any[])?.find((i: any) => i.integration_type === 'pipedrive') ?? null;
      setIntegration(data);

      if (data) {
        let logs: SyncLog[] = [];
        const { data: rpcLogs, error: rpcError } = await supabase
          .rpc('get_pipedrive_sync_logs' as any, {
            p_user_id: user.id,
            p_integration_id: data.id,
          });

        if (rpcError) {
          console.warn('get_pipedrive_sync_logs RPC unavailable, falling back to direct query:', rpcError.message);
          const { data: directLogs } = await supabase
            .from('pipedrive_sync_logs' as any)
            .select('*')
            .eq('integration_id', data.id)
            .order('started_at', { ascending: false })
            .limit(20);
          logs = (directLogs as unknown as SyncLog[]) || [];
        } else {
          logs = (rpcLogs as unknown as SyncLog[]) || [];
        }
        setSyncLogs(logs);
      }
    } catch (error) {
      console.error('Error loading Pipedrive integration:', error);
      toast({
        title: 'Error',
        description: 'Failed to load Pipedrive integration status',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIntegration();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, user?.id]);

  // Poll while a sync is running so the timeline updates live
  useEffect(() => {
    const hasRunning = syncLogs.some((l) => l.status === 'running');
    if (!hasRunning) return;
    const interval = setInterval(() => loadIntegration(), 3000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncLogs]);

  // Handle OAuth callback query params
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get('pipedrive_connected');
    const errorCode = params.get('pipedrive_error');

    if (connected === 'true') {
      toast({ title: 'Pipedrive connected', description: 'Your Pipedrive account has been linked successfully.' });
      loadIntegration();
      window.history.replaceState({}, '', window.location.pathname);
    }
    if (errorCode) {
      const hint = params.get('hint');
      const http = params.get('http');
      const messages: Record<string, string> = {
        missing_params: 'The authorisation request was incomplete. Please try again.',
        invalid_state: 'The connection session expired or was already used. Please try connecting again.',
        token_exchange: 'Pipedrive rejected the authorisation code — it may have expired. Please try again.',
        store_failed: 'Connected to Pipedrive but failed to save credentials. Please try again.',
        unexpected: 'An unexpected error occurred during the Pipedrive connection. Please try again.',
      };
      // Humanise the most common Pipedrive error hints so the user isn't
      // just shown "token_exchange" and left guessing. These strings come
      // straight from Pipedrive's OAuth error payload.
      const hintMessages: Record<string, string> = {
        invalid_grant: 'Pipedrive said the authorisation code is invalid or already used — this usually means the session timed out. Please try connecting again.',
        invalid_client: 'Pipedrive rejected the client credentials. Double-check that PIPEDRIVE_CLIENT_ID and PIPEDRIVE_CLIENT_SECRET are set correctly in Supabase.',
        invalid_request: 'Pipedrive rejected the token request. Check the Supabase Edge Function logs for the exact reason.',
        redirect_uri_mismatch: 'The redirect URI sent during the code exchange did not match the one registered in your Pipedrive Developer Hub app. Update PIPEDRIVE_REDIRECT_URI in Supabase.',
        missing_env: 'Pipedrive credentials are missing from Supabase Edge Function secrets (PIPEDRIVE_CLIENT_ID / PIPEDRIVE_CLIENT_SECRET).',
        missing_api_domain: 'Pipedrive returned tokens without an api_domain. This is rare — please contact support.',
      };
      const base = messages[errorCode] ?? 'Pipedrive connection failed. Please try again.';
      const detail = hint ? (hintMessages[hint] ?? `Reason: ${hint}${http ? ` (HTTP ${http})` : ''}`) : '';
      toast({
        title: 'Pipedrive connection failed',
        description: detail || base,
        variant: 'destructive',
      });
      window.history.replaceState({}, '', window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConnect = async () => {
    setIsConnecting(true);
    try {
      const { data, error } = await supabase.functions.invoke('pipedrive-oauth', {
        body: { product_id: productId, redirect_to: `${window.location.origin}/integrations/pipedrive` },
      });
      if (error) throw error;
      window.location.href = data.auth_url;
    } catch (error) {
      console.error('Error initiating Pipedrive OAuth:', error);
      toast({
        title: 'Connection Failed',
        description: 'Failed to initiate Pipedrive connection',
        variant: 'destructive',
      });
      setIsConnecting(false);
    }
  };

  const handleSync = async () => {
    if (!integration) return;
    setIsSyncing(true);
    try {
      const { error } = await supabase.functions.invoke('pipedrive-sync', {
        body: {
          integration_id: integration.id,
          sync_types: PIPEDRIVE_SYNC_TYPES,
          sync_source: 'manual',
        },
      });
      if (error) throw error;
      toast({ title: 'Sync Complete', description: 'Pipedrive data has been synced successfully' });
    } catch (error: any) {
      let description = 'Failed to start Pipedrive data sync';
      try {
        const body = await error?.context?.json?.();
        if (body?.error) description = body.error;
      } catch {}
      console.error('Error starting Pipedrive sync:', error, description);
      toast({ title: 'Sync Failed', description, variant: 'destructive' });
    } finally {
      await loadIntegration();
      setIsSyncing(false);
    }
  };

  const handleDisconnect = async () => {
    if (!integration || !user?.id) return;
    try {
      const { error } = await supabase.rpc('delete_integration' as any, {
        p_user_id: user.id,
        p_integration_id: integration.id,
      });
      if (error) throw error;
      toast({ title: 'Disconnected', description: 'Pipedrive integration has been disconnected' });
      setIntegration(null);
      setSyncLogs([]);
    } catch (error) {
      console.error('Error disconnecting Pipedrive:', error);
      toast({
        title: 'Error',
        description: 'Failed to disconnect Pipedrive integration',
        variant: 'destructive',
      });
    }
  };

  const capabilities = [
    { icon: <VeeTrendingUp className="h-4 w-4 text-[#52c49d]" />, title: 'Deal sync', description: 'Import deals with pipelines, stages, owners, value, and custom fields.' },
    { icon: <Building2 className="h-4 w-4 text-[#52c49d]" />, title: 'Pipeline selection', description: 'Choose which deal pipelines to sync — or sync them all.' },
    { icon: <Users className="h-4 w-4 text-[#52c49d]" />, title: 'Person & org records', description: 'Pull all CRM contacts and organizations linked to your deals.' },
    { icon: <CalendarCheck className="h-4 w-4 text-[#52c49d]" />, title: 'Activities & notes', description: 'Sync activities, meetings, calls, and free-text notes per deal.' },
    { icon: <FileText className="h-4 w-4 text-[#52c49d]" />, title: 'Custom fields', description: 'Resolve custom field hashes to human-readable labels automatically.' },
    { icon: <Paperclip className="h-4 w-4 text-[#52c49d]" />, title: 'File metadata', description: 'Index file names, sizes, and URLs attached to deals (metadata only).' },
  ];

  if (loading)
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={
          <img
            src={getIntegrationIcon('Pipedrive')}
            alt="Pipedrive"
            className="h-8 w-8 object-contain"
          />
        }
        name="Pipedrive"
        description="Sync deals, persons, organizations, activities, and notes from your Pipedrive CRM."
        isConnected={!!integration}
      />
      <IntegrationConnectionCard
        isConnected={!!integration}
        accountName={integration ? `${integration.account_name}${integration.portal_id ? ` (Company: ${integration.portal_id})` : ''}` : undefined}
        connectedAt={integration?.created_at}
        onDisconnect={handleDisconnect}
        connectContent={
          <Button onClick={handleConnect} disabled={isConnecting} className="gap-2">
            {isConnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
            Connect Pipedrive{productName ? ` to ${productName}` : ''}
          </Button>
        }
      />
      <IntegrationCapabilitiesCard capabilities={capabilities} />
      {integration && (
        <PipedrivePipelineSettings
          integrationId={integration.id}
          initialSelectedPipelines={(integration as any).connection_data?.selected_pipelines || []}
        />
      )}
      {integration && (
        <PipedriveAuditCard
          integrationId={integration.id}
          apiDomain={(integration.connection_data as any)?.api_domain}
          tokenExpiresAt={integration.token_expires_at}
          lastSyncedAt={integration.last_synced_at}
          logs={syncLogs}
          onSyncNow={handleSync}
          isSyncing={isSyncing}
        />
      )}
    </div>
  );
}
