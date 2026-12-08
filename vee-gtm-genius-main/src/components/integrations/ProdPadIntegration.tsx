import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Calendar, Lightbulb, BarChart3 } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { toast } from 'sonner';
import { IntegrationPageHeader, IntegrationConnectionCard, IntegrationCapabilitiesCard, IntegrationSyncCard } from './shared';

interface ProdPadIntegrationProps {
  productId: string;
  productName?: string;
}

interface Integration {
  id: string;
  last_synced_at: string | null;
  connection_data: any;
}

interface SyncLog {
  id: string;
  sync_type: string;
  status: string;
  started_at: string;
  completed_at: string | null;
  records_processed: number | null;
  records_created: number | null;
  records_updated: number | null;
  error_message: string | null;
}

export default function ProdPadIntegration({ productId, productName }: ProdPadIntegrationProps) {
  const [integration, setIntegration] = useState<Integration | null>(null);
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [apiKey, setApiKey] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();

  useEffect(() => {
    loadIntegration();
  }, [productId, user?.id]);

  const loadIntegration = async () => {
    try {
      setIsLoading(true);
      setError(null);
      if (!user?.id) return;

      // Use RPC to avoid connection-pool RLS issue
      const { data: rows, error: integrationError } = await supabase
        .rpc('get_integrations_for_product' as any, {
          p_user_id:    user.id,
          p_product_id: productId,
        });

      if (integrationError) {
        console.error('Error loading integration:', integrationError);
        throw integrationError;
      }

      const integrationData = (rows as any[])?.find((i: any) => i.integration_type === 'prodpad') ?? null;
      setIntegration(integrationData);

      // Load sync logs if integration exists.
      // Prefer the SECURITY DEFINER RPC (bypasses RLS for Clerk sessions), fall
      // back to direct table query when the RPC isn't yet deployed.
      if (integrationData) {
        let logs: any[] = [];
        const { data: rpcLogs, error: rpcError } = await supabase
          .rpc('get_prodpad_sync_logs' as any, {
            p_user_id: user.id,
            p_integration_id: integrationData.id,
          });

        if (rpcError) {
          console.warn('get_prodpad_sync_logs RPC unavailable, falling back to direct query:', rpcError.message);
          const { data: directLogs, error: logsError } = await supabase
            .from('prodpad_sync_logs')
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
      setError(err.message);
      toast.error('Failed to load ProdPad integration');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConnect = async () => {
    if (!apiKey.trim()) {
      toast.error('Please enter your ProdPad API key');
      return;
    }

    try {
      setIsConnecting(true);
      setError(null);

      const { data, error } = await supabase.functions.invoke('prodpad-oauth', {
        body: {
          productId,
          apiKey: apiKey.trim()
        }
      });

      if (error) throw error;

      if (data?.success) {
        toast.success('ProdPad connected successfully!');
        setApiKey('');
        await loadIntegration();
      } else {
        throw new Error(data?.error || 'Failed to connect to ProdPad');
      }
    } catch (err: any) {
      console.error('Connection error:', err);
      setError(err.message);
      toast.error(`Failed to connect: ${err.message}`);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSync = async () => {
    if (!integration) return;

    try {
      setIsSyncing(true);
      setError(null);

      const { data, error } = await supabase.functions.invoke('prodpad-sync', {
        body: { integrationId: integration.id }
      });

      if (error) throw error;

      if (data?.success) {
        toast.success('ProdPad sync completed successfully!');
        await loadIntegration();
      } else {
        throw new Error(data?.error || 'Sync failed');
      }
    } catch (err: any) {
      console.error('Sync error:', err);
      setError(err.message);
      toast.error(`Sync failed: ${err.message}`);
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

      if (error) throw error;

      toast.success('ProdPad disconnected successfully');
      setIntegration(null);
      setSyncLogs([]);
    } catch (err: any) {
      console.error('Disconnect error:', err);
      toast.error(`Failed to disconnect: ${err.message}`);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-[#52c49d]';
      case 'running': return 'text-[#0D4BA8]';
      case 'failed': return 'text-[#c9201d]';
      default: return 'text-muted-foreground';
    }
  };

  const capabilities = [
    { icon: <Calendar className="h-4 w-4 text-[#0D4BA8]" />, title: 'Initiatives', description: 'Sync project releases, timelines, and planning data.' },
    { icon: <Lightbulb className="h-4 w-4 text-[#0D4BA8]" />, title: 'Ideas & feedback', description: 'Pull feature ideas and customer feedback into Vee.' },
    { icon: <BarChart3 className="h-4 w-4 text-[#0D4BA8]" />, title: 'Roadmap data', description: 'Import strategic roadmap views for GTM context.' },
    { icon: <CustomBoltIcon className="h-4 w-4" color="#594CE8" />, title: 'Automation triggers', description: 'Launch STAR agents on initiative and release events.' },
  ];

  if (isLoading) return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={<img src="/lovable-uploads/Prodpad.avif" alt="ProdPad" className="h-8 w-8 object-contain" />}
        name="ProdPad"
        description={`Sync initiatives, ideas, and roadmaps${productName ? ` for ${productName}` : ''}.`}
        isConnected={!!integration}
      />
      {error && (
        <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-ds-8">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}
      <IntegrationConnectionCard
        isConnected={!!integration}
        accountName={integration ? 'ProdPad' : undefined}
        connectedAt={(integration as any)?.created_at}
        onDisconnect={handleDisconnect}
        connectContent={
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="apiKey">ProdPad API Key</Label>
              <Input
                id="apiKey"
                type="password"
                placeholder="Enter your ProdPad API key"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="w-full"
              />
            </div>
            <Button
              onClick={handleConnect}
              disabled={isConnecting || !apiKey.trim()}
              className="gap-2"
            >
              {isConnecting && <Loader2 className="h-4 w-4 animate-spin" />}
              Connect ProdPad
            </Button>
          </div>
        }
      />
      <IntegrationCapabilitiesCard capabilities={capabilities} />
      {integration && (
        <IntegrationSyncCard
          lastSyncedAt={integration.last_synced_at}
          logs={syncLogs}
          onSyncNow={handleSync}
          isSyncing={isSyncing}
          integrationName="ProdPad"
          integrationLogo="/lovable-uploads/Prodpad.avif"
        />
      )}
    </div>
  );
}
