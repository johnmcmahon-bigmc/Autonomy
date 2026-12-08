import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { Mic, Globe, AlertTriangle, RefreshCw } from "@/components/icons/ds";
import { Loader2, AudioLines, Sliders } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { IntegrationPageHeader, IntegrationConnectionCard, IntegrationCapabilitiesCard } from './shared';
import { getIntegrationIcon } from '@/lib/integrationIcons';

interface ElevenLabsIntegrationProps {
  productId: string;
}

interface Integration {
  id: string;
  account_name: string;
  connection_data: any;
  created_at: string;
}

export function ElevenLabsIntegration({ productId }: ElevenLabsIntegrationProps) {
  const [integration, setIntegration] = useState<Integration | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [updateKey, setUpdateKey] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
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

      const found = (rows as any[])?.find((i: any) => i.integration_type === 'elevenlabs') ?? null;
      setIntegration(found);
    } catch (error) {
      console.error('Error loading ElevenLabs integration:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (productId && user?.id) loadIntegration();
  }, [productId, user?.id]);

  const handleConnect = async () => {
    if (!apiKey.trim()) {
      toast({ title: 'API key required', description: 'Please paste your ElevenLabs API key.', variant: 'destructive' });
      return;
    }

    try {
      setConnecting(true);

      const { data, error } = await supabase.functions.invoke('elevenlabs-connect', {
        body: { product_id: productId, api_key: apiKey.trim() },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({
        title: 'Connected',
        description: `ElevenLabs integration is active with ${data.voice_count ?? 0} voices available.`,
      });
      setApiKey('');
      setTimeout(() => loadIntegration(), 1000);
    } catch (error: any) {
      console.error('Connection error:', error);
      toast({
        title: 'Connection failed',
        description: error.message || 'Failed to connect ElevenLabs. Check your API key.',
        variant: 'destructive',
      });
    } finally {
      setConnecting(false);
    }
  };

  const handleUpdateKey = async () => {
    if (!updateKey.trim()) return;

    try {
      setIsUpdating(true);

      const { data, error } = await supabase.functions.invoke('elevenlabs-connect', {
        body: { product_id: productId, api_key: updateKey.trim() },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({
        title: 'API key updated',
        description: `Key validated successfully. ${data.voice_count ?? 0} voices available.`,
      });
      setUpdateKey('');
      setTimeout(() => loadIntegration(), 1000);
    } catch (error: any) {
      console.error('Update key error:', error);
      toast({
        title: 'Update failed',
        description: error.message || 'Failed to validate the new API key.',
        variant: 'destructive',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleValidate = async () => {
    try {
      setIsValidating(true);

      const { data, error } = await supabase.functions.invoke('elevenlabs-voices', {
        body: { product_id: productId },
      });

      if (error) throw error;

      if (data?.error === 'auth_invalid') {
        toast({
          title: 'Key invalid',
          description: 'Your API key is no longer valid. Update it below.',
          variant: 'destructive',
        });
        return;
      }

      if (data?.error) {
        toast({
          title: 'Validation failed',
          description: data.message || data.error,
          variant: 'destructive',
        });
        return;
      }

      const voiceCount = data?.voices?.length ?? 0;
      toast({
        title: 'Connection valid',
        description: `API key is working. ${voiceCount} voice${voiceCount !== 1 ? 's' : ''} available.`,
      });
    } catch (error: any) {
      console.error('Validation error:', error);
      toast({
        title: 'Validation failed',
        description: error.message || 'Could not validate the connection.',
        variant: 'destructive',
      });
    } finally {
      setIsValidating(false);
    }
  };

  const handleDisconnect = async () => {
    if (!integration) return;

    try {
      setDisconnecting(true);

      await supabase.from('integration_secrets' as any).delete().eq('integration_id', integration.id);
      await supabase.from('integrations' as any).delete().eq('id', integration.id);

      toast({ title: 'Disconnected', description: 'ElevenLabs integration has been removed.' });
      setIntegration(null);
    } catch (error: any) {
      console.error('Disconnect error:', error);
      toast({ title: 'Error', description: 'Failed to disconnect. Please try again.', variant: 'destructive' });
    } finally {
      setDisconnecting(false);
    }
  };

  const logo = getIntegrationIcon('elevenlabs');
  const hasAuthError = integration?.connection_data?.auth_error === true;

  const capabilities = [
    {
      icon: <Mic className="h-4 w-4 text-[#594CE8]" />,
      title: 'Voice Memo Generation',
      description: 'Convert Think node outputs into realistic voice memos using your voice library.',
    },
    {
      icon: <AudioLines className="h-4 w-4 text-[#594CE8]" />,
      title: 'Custom Voice Cloning',
      description: 'Use your own cloned voices for personalised audio assets in agent workflows.',
    },
    {
      icon: <Globe className="h-4 w-4 text-[#594CE8]" />,
      title: 'Multilingual Support',
      description: 'Generate voice memos in 29+ languages with the multilingual v2 model.',
    },
    {
      icon: <Sliders className="h-4 w-4 text-[#594CE8]" />,
      title: 'Fine-Tuned Settings',
      description: 'Control stability, clarity, and style exaggeration per-node for precise output.',
    },
  ];

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={logo ? <img src={logo} alt="ElevenLabs" className="h-7 w-7 object-contain" /> : <Mic className="h-7 w-7 text-[#594CE8]" />}
        name="ElevenLabs"
        description="AI voice synthesis for realistic voice memos and audio assets"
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
              <p className="text-sm font-medium mb-1">ElevenLabs API Key</p>
              <p className="text-xs text-muted-foreground mb-3">
                Find your API key at{' '}
                <a href="https://elevenlabs.io/app/settings/api-keys" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  elevenlabs.io/app/settings/api-keys
                </a>
              </p>
              <Input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="xi-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                className="font-mono text-sm"
              />
            </div>
            <Button onClick={handleConnect} disabled={connecting || !apiKey.trim()} className="w-full">
              {connecting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {connecting ? 'Validating…' : 'Connect ElevenLabs'}
            </Button>
          </div>
        }
        additionalInfo={
          integration ? (
            <div className="space-y-4 mt-3">
              {/* Auth error banner */}
              {hasAuthError && (
                <div className="flex items-start gap-2 p-3 rounded-ds-8 bg-[#594CE8]/10 border border-[#594CE8]/20">
                  <AlertTriangle className="h-4 w-4 text-[#594CE8] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-[#594CE8]">API key may be invalid</p>
                    <p className="text-xs text-[#594CE8]/80 mt-0.5">
                      A recent agent run received an authentication error. Your key may have been regenerated on elevenlabs.io. Update it below.
                    </p>
                  </div>
                </div>
              )}

              {/* Voice count (when no auth error) */}
              {!hasAuthError && integration.connection_data?.voice_count != null && (
                <p className="text-xs text-muted-foreground">
                  {integration.connection_data.voice_count} voice{integration.connection_data.voice_count !== 1 ? 's' : ''} available in your library
                </p>
              )}

              {/* Validate + Update key section */}
              <div className="border-t border-border/50 pt-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleValidate}
                    disabled={isValidating}
                    className="gap-1.5"
                  >
                    {isValidating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <VeeCircleCheck className="h-3.5 w-3.5" />}
                    {isValidating ? 'Checking…' : 'Validate Connection'}
                  </Button>
                </div>

                <div>
                  <p className="text-sm font-medium mb-1">Update API Key</p>
                  <p className="text-xs text-muted-foreground mb-2">
                    If your key was regenerated, paste the new one here. No need to disconnect.
                  </p>
                  <div className="flex gap-2">
                    <Input
                      type="password"
                      value={updateKey}
                      onChange={(e) => setUpdateKey(e.target.value)}
                      placeholder="xi-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                      className="font-mono text-sm flex-1"
                    />
                    <Button
                      onClick={handleUpdateKey}
                      disabled={isUpdating || !updateKey.trim()}
                      size="sm"
                      className="gap-1.5 shrink-0"
                    >
                      {isUpdating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                      {isUpdating ? 'Updating…' : 'Update Key'}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ) : null
        }
      />

      <IntegrationCapabilitiesCard capabilities={capabilities} />
    </div>
  );
}
