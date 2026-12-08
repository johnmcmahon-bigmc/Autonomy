import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { ExternalLink, MessageSquare, BarChart3, Bell, Copy } from "@/components/icons/ds";
import { Loader2, ListChecks } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { IntegrationPageHeader, IntegrationConnectionCard, IntegrationCapabilitiesCard, IntegrationSyncCard } from './shared';
import { getIntegrationIcon } from '@/lib/integrationIcons';

interface CannyIntegrationProps {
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

export function CannyIntegration({ productId, productName }: CannyIntegrationProps) {
  const [integration, setIntegration] = useState<Integration | null>(null);
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [webhookCopied, setWebhookCopied] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  const loadIntegration = async () => {
    try {
      setLoading(true);
      if (!user?.id) return;

      const { data: rows, error: integrationError } = await supabase
        .rpc('get_integrations_for_product' as any, {
          p_user_id: user.id,
          p_product_id: productId,
        });

      if (integrationError) {
        console.error('Error loading integration:', integrationError);
        return;
      }

      const integrationData = (rows as any[])?.find((i: any) => i.integration_type === 'canny') ?? null;
      setIntegration(integrationData);

      if (integrationData) {
        let logs: SyncLog[] = [];
        const { data: rpcLogs, error: rpcError } = await supabase
          .rpc('get_canny_sync_logs' as any, {
            p_user_id: user.id,
            p_integration_id: integrationData.id,
          });

        if (rpcError) {
          console.warn('get_canny_sync_logs RPC unavailable, falling back to direct query:', rpcError.message);
          const { data: directLogs } = await supabase
            .from('canny_sync_logs' as any)
            .select('*')
            .eq('integration_id', integrationData.id)
            .order('started_at', { ascending: false })
            .limit(20);
          logs = (directLogs as unknown as SyncLog[]) || [];
        } else {
          logs = (rpcLogs as unknown as SyncLog[]) || [];
        }
        setSyncLogs(logs);
      }
    } catch (error) {
      console.error('Error loading Canny integration:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (productId && user?.id) loadIntegration();
  }, [productId, user?.id]);

  const handleConnect = async () => {
    if (!apiKey.trim()) {
      toast({ title: 'API key required', description: 'Please paste your Canny API key.', variant: 'destructive' });
      return;
    }

    try {
      setConnecting(true);

      const { data, error } = await supabase.functions.invoke('canny-connect', {
        body: { product_id: productId, api_key: apiKey.trim() },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({ title: 'Connected', description: 'Canny integration is now active. Initial sync has started.' });
      setApiKey('');
      setTimeout(() => loadIntegration(), 2000);
    } catch (error: any) {
      console.error('Connection error:', error);
      toast({
        title: 'Connection failed',
        description: error.message || 'Failed to connect Canny. Check your API key.',
        variant: 'destructive',
      });
    } finally {
      setConnecting(false);
    }
  };

  const handleSync = async () => {
    if (!integration) return;

    try {
      setSyncing(true);

      const { error } = await supabase.functions.invoke('canny-sync', {
        body: { integration_id: integration.id },
      });

      if (error) throw error;

      toast({ title: 'Sync initiated', description: 'Canny data sync has started. This may take a few minutes.' });
      setTimeout(() => loadIntegration(), 2000);
    } catch (error) {
      console.error('Sync error:', error);
      toast({ title: 'Sync failed', description: 'Failed to sync Canny data. Please try again.', variant: 'destructive' });
    } finally {
      setSyncing(false);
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

      toast({ title: 'Disconnected', description: 'Canny integration has been removed.' });
      setIntegration(null);
      setSyncLogs([]);
    } catch (error) {
      console.error('Disconnect error:', error);
      toast({ title: 'Disconnect failed', description: 'Failed to remove Canny integration.', variant: 'destructive' });
    }
  };

  const webhookUrl = `${window.location.origin.replace('localhost:8080', 'api.vee.hq')}/functions/v1/canny-webhook`;

  const handleCopyWebhook = () => {
    navigator.clipboard.writeText(webhookUrl);
    setWebhookCopied(true);
    toast({ title: 'Copied', description: 'Webhook URL copied to clipboard.' });
    setTimeout(() => setWebhookCopied(false), 2000);
  };

  const capabilities = [
    { icon: <MessageSquare className="h-4 w-4 text-[#594CE8]" />, title: 'Feature requests', description: 'Import posts with votes, status, and comments from all boards.' },
    { icon: <BarChart3 className="h-4 w-4 text-[#594CE8]" />, title: 'Boards & roadmap', description: 'Sync board structure for routing and categorisation.' },
    { icon: <ListChecks className="h-4 w-4 text-[#594CE8]" />, title: 'Status updates', description: 'Push status changes back to Canny when features ship.' },
    { icon: <Bell className="h-4 w-4 text-[#594CE8]" />, title: 'Webhook triggers', description: 'React to new posts, votes, and comments in real time.' },
  ];

  if (loading) return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={<img src={getIntegrationIcon('Canny')} alt="Canny" className="h-8 w-8 object-contain" />}
        name="Canny"
        description="Sync feature requests, feedback, and roadmap data from Canny."
        isConnected={!!integration}
      />

      <IntegrationConnectionCard
        isConnected={!!integration}
        accountName={integration?.account_name}
        connectedAt={integration ? (integration as any).created_at : undefined}
        onDisconnect={handleDisconnect}
        connectContent={
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Paste your Canny API key below. You can find it in{' '}
              <a href="https://canny.io/admin/settings/api" target="_blank" rel="noopener noreferrer" className="underline text-primary hover:text-primary/80">
                Canny Settings &rarr; API
              </a>.
            </p>
            <div className="flex gap-2">
              <Input
                type="password"
                placeholder="a415afb2-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                value={apiKey}
                onChange={e => setApiKey(e.target.value)}
                className="flex-1 font-mono text-xs"
                onKeyDown={e => e.key === 'Enter' && handleConnect()}
              />
              <Button onClick={handleConnect} disabled={connecting || !apiKey.trim()} className="gap-2 shrink-0">
                {connecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
                Connect{productName ? ` to ${productName}` : ''}
              </Button>
            </div>
          </div>
        }
      />

      <IntegrationCapabilitiesCard capabilities={capabilities} />

      {/* Webhook URL card — only shown when connected */}
      {integration && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Webhook Configuration
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Copy this URL into your Canny webhook settings to enable real-time event triggers in Vee.
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-xs bg-muted/50 rounded-md px-3 py-2 font-mono text-foreground/80 break-all">
                {webhookUrl}
              </code>
              <Button variant="outline" size="sm" onClick={handleCopyWebhook} className="gap-1.5 shrink-0">
                {webhookCopied ? <VeeCircleCheck className="h-3.5 w-3.5 text-[#52c49d]" /> : <Copy className="h-3.5 w-3.5" />}
                {webhookCopied ? 'Copied' : 'Copy'}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Supported events: <code className="text-[11px]">post.created</code>, <code className="text-[11px]">post.status_changed</code>, <code className="text-[11px]">vote.created</code>, <code className="text-[11px]">comment.created</code>
            </p>
          </CardContent>
        </Card>
      )}

      {integration && (
        <IntegrationSyncCard
          lastSyncedAt={integration.last_synced_at}
          logs={syncLogs}
          onSyncNow={handleSync}
          isSyncing={syncing}
          integrationName="Canny"
          integrationLogo={getIntegrationIcon('Canny')}
        />
      )}
    </div>
  );
}
