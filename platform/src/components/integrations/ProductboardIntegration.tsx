import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { AlertCircle, Calendar, Users, ExternalLink } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { VeeLayers } from '@/components/icons/VeeIcons';
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { IntegrationPageHeader, IntegrationConnectionCard, IntegrationCapabilitiesCard, IntegrationSyncCard } from './shared';

interface ProductboardIntegrationProps {
  productId: string;
  productName?: string;
  onSaved?: () => void;
}

interface Integration {
  id: string;
  integration_type: string;
  account_name: string;
  connection_data: any;
  last_synced_at: string;
  created_at: string;
}

interface SyncLog {
  id: string;
  sync_type: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  records_processed: number;
  records_created: number;
  records_updated: number;
  error_message: string | null;
}

export function ProductboardIntegration({ productId, productName, onSaved }: ProductboardIntegrationProps) {
  const [integration, setIntegration] = useState<Integration | null>(null);
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    loadIntegration();
  }, [productId]);

  const loadIntegration = async () => {
    try {
      setLoading(true);
      setError('');

      if (!user?.id) throw new Error('Not authenticated');

      // Use RPC so the user_id is passed directly — avoids session-config
      // loss across pooled Supabase connections.
      const { data: rows, error: integrationError } = await supabase
        .rpc('get_integrations_for_product' as any, {
          p_user_id:    user.id,
          p_product_id: productId,
        });

      if (integrationError) {
        console.error('ProductBoard: Integration query error:', integrationError);
        throw integrationError;
      }

      const integrationData = (rows as any[])?.find(
        (i: any) => i.integration_type === 'productboard'
      ) ?? null;

      setIntegration(integrationData);

      // Load sync logs if integration exists.
      // Prefer the SECURITY DEFINER RPC (bypasses RLS for Clerk sessions), fall
      // back to direct table query when the RPC isn't yet deployed.
      if (integrationData) {
        let logs: any[] = [];
        const { data: rpcLogs, error: rpcError } = await supabase
          .rpc('get_productboard_sync_logs' as any, {
            p_user_id: user.id,
            p_integration_id: integrationData.id,
          });

        if (rpcError) {
          console.warn('get_productboard_sync_logs RPC unavailable, falling back to direct query:', rpcError.message);
          const { data: directLogs, error: logsError } = await supabase
            .from('productboard_sync_logs')
            .select('*')
            .eq('integration_id', integrationData.id)
            .order('started_at', { ascending: false })
            .limit(20);
          if (logsError) {
            console.error('Error loading sync logs:', logsError);
          }
          logs = (directLogs as any[]) || [];
        } else {
          logs = (rpcLogs as any[]) || [];
        }
        setSyncLogs(logs);
      }
    } catch (err: any) {
      console.error('Error loading integration:', err);
      setError(err.message || 'Failed to load integration');
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async () => {
    try {
      setIsConnecting(true);
      setError('');

      const { data, error } = await supabase.functions.invoke('productboard-oauth', {
        body: {
          product_id: productId,
          redirect_to: window.location.href
        }
      });

      if (error) throw error;

      const authUrl = data?.auth_url || data?.authUrl;
      if (authUrl) {
        window.location.href = authUrl;
      } else {
        throw new Error('No authorization URL received from ProductBoard OAuth');
      }
    } catch (err: any) {
      console.error('Connection error:', err);
      const errorMessage = err.message || 'Failed to initiate ProductBoard connection';
      setError(errorMessage);
      toast({
        variant: "destructive",
        title: "Connection Failed",
        description: errorMessage
      });
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSync = async () => {
    if (!integration) return;

    try {
      setIsSyncing(true);
      setError('');

      const { data, error } = await supabase.functions.invoke('productboard-sync', {
        body: {
          integration_id: integration.id
        }
      });

      if (error) {
        throw error;
      }

      if (data.error) {
        throw new Error(data.error);
      }

      toast({
        title: "Sync Started",
        description: "ProductBoard data sync has been initiated"
      });

      // Reload sync logs after a short delay
      setTimeout(() => {
        loadIntegration();
      }, 2000);
    } catch (err: any) {
      console.error('Sync error:', err);
      let errorMessage = err.message || 'Failed to sync ProductBoard data';

      // Surface edge-function response body when Supabase wraps non-2xx responses
      if (errorMessage.includes('non-2xx') && err?.context?.json) {
        try {
          const details = await err.context.json();
          if (details?.error) {
            errorMessage = details.error;
          }
        } catch {
          // Keep fallback message
        }
      }

      setError(errorMessage);
      toast({
        variant: "destructive",
        title: "Sync Failed",
        description: errorMessage
      });
    } finally {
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

      if (error) {
        throw error;
      }

      toast({
        title: "Integration Disconnected",
        description: "ProductBoard integration has been removed"
      });

      setIntegration(null);
      setSyncLogs([]);
    } catch (err: any) {
      console.error('Disconnect error:', err);
      toast({
        variant: "destructive",
        title: "Disconnect Failed",
        description: err.message || 'Failed to disconnect integration'
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-[#52c49d] text-[#F8F8FF]';
      case 'error': return 'bg-[#F5F3FF] text-[#c9201d]';
      case 'running': return 'bg-[#594CE8] text-[#F8F8FF]';
      default: return 'bg-[#F5F3FF] text-[#323052]';
    }
  };

  const capabilities = [
    { icon: <VeeLayers className="h-4 w-4 text-[#c9201d]" />, title: 'Feature sync', description: 'Import features with status, ownership, and component hierarchy.' },
    { icon: <Calendar className="h-4 w-4 text-[#c9201d]" />, title: 'Release timelines', description: 'Pull planned releases and ship dates into Vee context.' },
    { icon: <Users className="h-4 w-4 text-[#c9201d]" />, title: 'Ownership mapping', description: 'Sync feature owners and team assignments.' },
    { icon: <CustomBoltIcon className="h-4 w-4" color="#c9201d" />, title: 'GTM triggers', description: 'Fire GTM workflows on feature status changes and releases.' },
  ];

  if (loading) return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={<img src="/lovable-uploads/7ba01f84-e137-410f-92b4-f49523cbddd3.png" alt="ProductBoard" className="h-8 w-8 object-contain" />}
        name="ProductBoard"
        description="Sync features, releases, and product roadmap data from ProductBoard."
        isConnected={!!integration}
      />
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <IntegrationConnectionCard
        isConnected={!!integration}
        accountName={integration?.account_name}
        connectedAt={integration?.created_at}
        onDisconnect={handleDisconnect}
        connectContent={
          <Button onClick={handleConnect} disabled={isConnecting} className="gap-2">
            {isConnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
            Connect ProductBoard{productName ? ` to ${productName}` : ''}
          </Button>
        }
      />
      <IntegrationCapabilitiesCard capabilities={capabilities} />
      {integration && (
        <IntegrationSyncCard
          lastSyncedAt={integration.last_synced_at}
          logs={syncLogs}
          onSyncNow={handleSync}
          isSyncing={isSyncing}
          integrationName="Productboard"
          integrationLogo="https://cdn.simpleicons.org/productboard"
        />
      )}
    </div>
  );
}
