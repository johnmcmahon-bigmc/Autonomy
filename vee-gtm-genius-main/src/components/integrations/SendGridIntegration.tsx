import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { Mail, Globe, FileText } from "@/components/icons/ds";
import { Loader2, ShieldCheck } from "lucide-react";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import {
  IntegrationPageHeader,
  IntegrationConnectionCard,
  IntegrationCapabilitiesCard,
  IntegrationSyncCard,
} from './shared';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import { SendGridSettingsCard } from './SendGridSettingsCard';
import { SendGridTemplatesCard } from './SendGridTemplatesCard';

interface SendGridIntegrationProps {
  productId: string;
  productName?: string;
}

interface Integration {
  id: string;
  account_name: string;
  connection_data: any;
  created_at: string;
  last_synced_at?: string | null;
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

const SENDGRID_SYNC_TYPES = ['templates', 'senders'];

export function SendGridIntegration({ productId, productName }: SendGridIntegrationProps) {
  const [integration, setIntegration] = useState<Integration | null>(null);
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [apiKey, setApiKey] = useState('');
  const [dataRegion, setDataRegion] = useState<'us' | 'eu'>('us');
  const [defaultSender, setDefaultSender] = useState('');

  // Bump on Save-Settings / template pick to force child card reloads
  const [settingsRev, setSettingsRev] = useState(0);

  const { toast } = useToast();
  const { user } = useAuth();

  const loadIntegration = async () => {
    try {
      setLoading(true);
      if (!user?.id) return;

      const { data: rows, error } = await supabase
        .rpc('get_integrations_for_product' as any, {
          p_user_id: user.id,
          p_product_id: productId,
        });

      if (error) {
        console.error('Error loading integration:', error);
        return;
      }

      const found = (rows as any[])?.find((i: any) => i.integration_type === 'sendgrid') ?? null;
      setIntegration(found);

      if (found) {
        const { data: rpcLogs, error: rpcErr } = await supabase
          .rpc('get_sendgrid_sync_logs' as any, {
            p_user_id: user.id,
            p_integration_id: found.id,
          });
        if (rpcErr) {
          console.warn('get_sendgrid_sync_logs RPC unavailable, falling back:', rpcErr.message);
          const { data: directLogs } = await supabase
            .from('sendgrid_sync_logs' as any)
            .select('*')
            .eq('integration_id', found.id)
            .order('started_at', { ascending: false })
            .limit(50);
          setSyncLogs(((directLogs as any[]) ?? []) as SyncLog[]);
        } else {
          setSyncLogs(((rpcLogs as any[]) ?? []) as SyncLog[]);
        }
      } else {
        setSyncLogs([]);
      }
    } catch (err) {
      console.error('Error loading SendGrid integration:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (productId && user?.id) loadIntegration();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, user?.id]);

  const handleConnect = async () => {
    if (!apiKey.trim() || !defaultSender.trim()) {
      toast({
        title: 'Fields required',
        description: 'Please enter your API key and a default sender email.',
        variant: 'destructive',
      });
      return;
    }

    try {
      setConnecting(true);
      const { data, error } = await supabase.functions.invoke('sendgrid-connect', {
        body: {
          product_id: productId,
          api_key: apiKey.trim(),
          data_region: dataRegion,
          default_sender_email: defaultSender.trim(),
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({
        title: 'Connected',
        description: `SendGrid connected. Account: ${data?.account_name ?? 'Connected'}`,
      });
      setApiKey('');
      setDefaultSender('');
      // Give the initial sync a moment to kick off, then reload
      setTimeout(() => loadIntegration(), 1500);
    } catch (err: any) {
      console.error('SendGrid connect error:', err);
      toast({
        title: 'Connection failed',
        description: err?.message || 'Could not connect SendGrid. Check the API key and try again.',
        variant: 'destructive',
      });
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!integration || !user?.id) return;
    try {
      setDisconnecting(true);
      const { error } = await supabase.rpc('delete_integration' as any, {
        p_user_id: user.id,
        p_integration_id: integration.id,
      });
      if (error) throw error;
      toast({ title: 'Disconnected', description: 'SendGrid integration has been removed.' });
      setIntegration(null);
      setSyncLogs([]);
    } catch (err: any) {
      console.error('Disconnect error:', err);
      toast({
        title: 'Disconnect failed',
        description: err?.message || 'Failed to remove SendGrid integration.',
        variant: 'destructive',
      });
    } finally {
      setDisconnecting(false);
    }
  };

  const handleSync = async () => {
    if (!integration) return;
    try {
      setSyncing(true);
      const { error } = await supabase.functions.invoke('sendgrid-sync', {
        body: {
          integration_id: integration.id,
          sync_types: SENDGRID_SYNC_TYPES,
          sync_source: 'manual',
        },
      });
      if (error) throw error;
      toast({
        title: 'Sync started',
        description: 'SendGrid templates and senders are syncing now.',
      });
      setTimeout(() => loadIntegration(), 2000);
    } catch (err: any) {
      console.error('Sync error:', err);
      toast({
        title: 'Sync failed',
        description: err?.message || 'Could not sync SendGrid. Try again in a moment.',
        variant: 'destructive',
      });
    } finally {
      setSyncing(false);
    }
  };

  const onSettingsSaved = () => {
    setSettingsRev((r) => r + 1);
    loadIntegration();
  };

  const logo = getIntegrationIcon('SendGrid');

  const capabilities = [
    {
      icon: <Mail className="h-4 w-4 text-[#0D4BA8]" />,
      title: 'Transactional email',
      description: 'Deliver agentic email through SendGrid v3 /mail/send.',
    },
    {
      icon: <FileText className="h-4 w-4 text-[#0D4BA8]" />,
      title: 'Dynamic templates',
      description: 'Send from SendGrid templates with Handlebars variable substitution.',
    },
    {
      icon: <CustomBoltIcon className="h-4 w-4" color="#0D4BA8" />,
      title: 'Variable mapping',
      description: 'Bind template variables to upstream node outputs via @-token picker.',
    },
    {
      icon: <ShieldCheck className="h-4 w-4 text-[#0D4BA8]" />,
      title: 'Verified senders',
      description: 'Pick from the list of SendGrid-verified sender addresses.',
    },
    {
      icon: <Globe className="h-4 w-4 text-[#0D4BA8]" />,
      title: 'EU data residency',
      description: 'Route through api.eu.sendgrid.com for EU-pinned subusers.',
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={
          logo ? (
            <img src={logo} alt="SendGrid" className="h-7 w-7 object-contain" />
          ) : (
            <Mail className="h-7 w-7 text-[#0D4BA8]" />
          )
        }
        name="SendGrid"
        description="Transactional email with dynamic templates for agentic delivery flows."
        isConnected={!!integration}
        isLoading={loading}
      />

      <IntegrationConnectionCard
        isConnected={!!integration}
        accountName={integration?.account_name}
        connectedAt={integration?.created_at}
        onDisconnect={handleDisconnect}
        isDisconnecting={disconnecting}
        connectContent={
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium mb-1">API Key</p>
              <p className="text-xs text-muted-foreground mb-2">
                Create a Full Access or Mail Send key at{' '}
                <a
                  href="https://app.sendgrid.com/settings/api_keys"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline"
                >
                  app.sendgrid.com/settings/api_keys
                </a>
                . Starts with <span className="font-mono">SG.</span>.
              </p>
              <Input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="SG.xxxxxxxxxxxxxxxxxxxxxx"
                className="font-mono text-sm"
              />
            </div>

            <div>
              <p className="text-sm font-medium mb-2">Data Region</p>
              <RadioGroup
                value={dataRegion}
                onValueChange={(v) => setDataRegion(v === 'eu' ? 'eu' : 'us')}
                className="flex gap-6"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="us" id="sg-region-us" />
                  <Label htmlFor="sg-region-us" className="text-sm">
                    United States <span className="text-xs text-muted-foreground">(api.sendgrid.com)</span>
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="eu" id="sg-region-eu" />
                  <Label htmlFor="sg-region-eu" className="text-sm">
                    European Union <span className="text-xs text-muted-foreground">(api.eu.sendgrid.com)</span>
                  </Label>
                </div>
              </RadioGroup>
              <p className="text-xs text-muted-foreground mt-1">
                Pick EU only if your SendGrid subuser is EU-pinned.
              </p>
            </div>

            <div>
              <p className="text-sm font-medium mb-1">Default Sender Email</p>
              <p className="text-xs text-muted-foreground mb-2">
                The "from" address used by default. Must be a verified SendGrid sender.
              </p>
              <Input
                type="email"
                value={defaultSender}
                onChange={(e) => setDefaultSender(e.target.value)}
                placeholder="hello@yourdomain.com"
                className="text-sm"
              />
            </div>

            <Button
              onClick={handleConnect}
              disabled={connecting || !apiKey.trim() || !defaultSender.trim()}
              className="w-full"
            >
              {connecting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {connecting ? 'Validating...' : `Connect SendGrid${productName ? ` to ${productName}` : ''}`}
            </Button>
          </div>
        }
        additionalInfo={
          integration ? (
            <div className="space-y-2 mt-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Globe className="h-3.5 w-3.5" />
                <span>
                  Region:{' '}
                  <span className="font-medium text-foreground uppercase">
                    {integration.connection_data?.data_region === 'eu' ? 'EU' : 'US'}
                  </span>
                </span>
              </div>
              {integration.connection_data?.default_sender_email && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Mail className="h-3.5 w-3.5" />
                  <span>
                    Default sender:{' '}
                    <span className="font-mono font-medium text-foreground">
                      {integration.connection_data.default_sender_email}
                    </span>
                  </span>
                </div>
              )}
            </div>
          ) : null
        }
      />

      <IntegrationCapabilitiesCard capabilities={capabilities} />

      {integration && (
        <>
          <SendGridSettingsCard
            key={`settings-${settingsRev}`}
            integrationId={integration.id}
            connectionData={integration.connection_data ?? {}}
            onSaved={onSettingsSaved}
          />
          <SendGridTemplatesCard
            key={`templates-${settingsRev}`}
            integrationId={integration.id}
            defaultTemplateId={integration.connection_data?.default_template_id ?? null}
            onSetDefault={onSettingsSaved}
          />
          <IntegrationSyncCard
            lastSyncedAt={integration.last_synced_at}
            logs={syncLogs}
            onSyncNow={handleSync}
            isSyncing={syncing}
            integrationName="SendGrid"
            integrationLogo="https://cdn.simpleicons.org/sendgrid"
          />
        </>
      )}
    </div>
  );
}
