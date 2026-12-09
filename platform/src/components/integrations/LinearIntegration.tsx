import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { ExternalLink, CheckSquare, GitBranch, Tag, Users } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { IntegrationPageHeader, IntegrationConnectionCard, IntegrationCapabilitiesCard, IntegrationSyncCard } from './shared';

interface LinearIntegrationProps {
  productId: string;
  productName?: string;
}

interface Integration {
  id: string;
  account_name: string;
  last_synced_at: string;
  connection_data: any;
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
}

export function LinearIntegration({ productId, productName }: LinearIntegrationProps) {
  const [integration, setIntegration] = useState<Integration | null>(null);
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  const loadIntegration = async () => {
    try {
      setLoading(true);
      if (!user?.id) return;

      // Use RPC to avoid connection-pool RLS issue
      const { data: rows, error: integrationError } = await supabase
        .rpc('get_integrations_for_product' as any, {
          p_user_id:    user.id,
          p_product_id: productId,
        });

      if (integrationError) {
        console.error('Error loading integration:', integrationError);
        return;
      }

      const integrationData = (rows as any[])?.find((i: any) => i.integration_type === 'linear') ?? null;
      setIntegration(integrationData);

      // Load sync logs if integration exists.
      // Prefer the SECURITY DEFINER RPC (bypasses RLS for Clerk sessions), fall
      // back to direct table query when the RPC isn't yet deployed.
      if (integrationData) {
        let logs: any[] = [];
        const { data: rpcLogs, error: rpcError } = await supabase
          .rpc('get_linear_sync_logs' as any, {
            p_user_id: user.id,
            p_integration_id: integrationData.id,
          });

        if (rpcError) {
          console.warn('get_linear_sync_logs RPC unavailable, falling back to direct query:', rpcError.message);
          const { data: directLogs, error: logsError } = await supabase
            .from('linear_sync_logs')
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
    } catch (error) {
      console.error('Error loading Linear integration:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (productId && user?.id) {
      loadIntegration();
    }
  }, [productId, user?.id]);

  const handleConnect = async () => {
    try {
      setConnecting(true);

      const { data, error } = await supabase.functions.invoke('linear-oauth', {
        body: {
          product_id: productId,
          redirect_to: window.location.href
        }
      });

      if (error) {
        throw error;
      }

      console.log('Linear OAuth response:', data);

      // Check both possible property names for the auth URL
      const authUrl = data?.auth_url || data?.authUrl;
      if (authUrl) {
        window.location.href = authUrl;
      } else {
        throw new Error('No authorization URL received from Linear OAuth');
      }
    } catch (error) {
      console.error('Connection error:', error);
      toast({
        title: "Connection failed",
        description: "Failed to initiate Linear connection. Please try again.",
        variant: "destructive",
      });
    } finally {
      setConnecting(false);
    }
  };

  const handleSync = async () => {
    if (!integration) return;

    try {
      setSyncing(true);

      const { error } = await supabase.functions.invoke('linear-sync', {
        body: { integration_id: integration.id }
      });

      if (error) {
        throw error;
      }

      toast({
        title: "Sync initiated",
        description: "Linear data sync has been started. This may take a few minutes.",
      });

      // Reload data after a short delay
      setTimeout(() => {
        loadIntegration();
      }, 2000);
    } catch (error) {
      console.error('Sync error:', error);
      toast({
        title: "Sync failed",
        description: "Failed to sync Linear data. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSyncing(false);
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
        title: "Disconnected",
        description: "Linear integration has been removed.",
      });

      setIntegration(null);
      setSyncLogs([]);
    } catch (error) {
      console.error('Disconnect error:', error);
      toast({
        title: "Disconnect failed",
        description: "Failed to remove Linear integration. Please try again.",
        variant: "destructive",
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-[#52c49d]';
      case 'running':
        return 'bg-[#0D4BA8]';
      case 'error':
        return 'bg-[#c9201d]';
      default:
        return 'bg-[#676597]';
    }
  };

  const capabilities = [
    { icon: <CheckSquare className="h-4 w-4 text-[#594CE8]" />, title: 'Issues & tasks', description: 'Import issues with status, priority, and assignee.' },
    { icon: <GitBranch className="h-4 w-4 text-[#594CE8]" />, title: 'Projects', description: 'Sync project timelines and progress tracking.' },
    { icon: <Tag className="h-4 w-4 text-[#594CE8]" />, title: 'Releases', description: 'Pull release cycles and completion dates.' },
    { icon: <Users className="h-4 w-4 text-[#594CE8]" />, title: 'Team structure', description: 'Reflect team membership and ownership.' },
  ];

  if (loading) return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={<img src="/lovable-uploads/c41be68b-e74c-4cab-94f4-3a50e1a3de3f.png" alt="Linear" className="h-8 w-8 object-contain" />}
        name="Linear"
        description="Sync issues, projects, and releases from your Linear workspace."
        isConnected={!!integration}
      />
      <IntegrationConnectionCard
        isConnected={!!integration}
        accountName={integration?.account_name}
        connectedAt={integration ? (integration as any).created_at : undefined}
        onDisconnect={handleDisconnect}
        connectContent={
          <Button onClick={handleConnect} disabled={connecting} className="gap-2">
            {connecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
            Connect Linear{productName ? ` to ${productName}` : ''}
          </Button>
        }
      />
      <IntegrationCapabilitiesCard capabilities={capabilities} />
      {integration && (
        <IntegrationSyncCard
          lastSyncedAt={integration.last_synced_at}
          logs={syncLogs}
          onSyncNow={handleSync}
          isSyncing={syncing}
          integrationName="Linear"
          integrationLogo="https://cdn.simpleicons.org/linear"
        />
      )}
    </div>
  );
}
