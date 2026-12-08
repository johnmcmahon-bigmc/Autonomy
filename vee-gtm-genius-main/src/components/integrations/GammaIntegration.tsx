import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Eye, EyeOff, ExternalLink, FileText, Globe, Archive } from "@/components/icons/ds";
import { Loader2, Monitor } from "lucide-react";
import { IntegrationPageHeader, IntegrationConnectionCard, IntegrationCapabilitiesCard } from './shared';

interface GammaIntegrationProps {
  productId: string;
}

export function GammaIntegration({ productId }: GammaIntegrationProps) {
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [integrationId, setIntegrationId] = useState<string | null>(null);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    checkConnection();
  }, [productId, user?.id]);

  const checkConnection = async () => {
    try {
      if (!user?.id) return;
      // Use RPC to avoid connection-pool RLS issue
      const { data: rows } = await supabase
        .rpc('get_integrations_for_product' as any, {
          p_user_id:    user.id,
          p_product_id: productId,
        });

      const data = (rows as any[])?.find((i: any) => i.integration_type === 'gamma') ?? null;
      if (data) {
        setIsConnected(true);
        setIntegrationId(data.id);
        const masked = (data.connection_data as Record<string, string>)?.api_key_hint ?? '';
        setApiKey(masked);
      }
    } catch (error) {
      console.error('Error checking Gamma connection:', error);
    }
  };

  const handleSave = async () => {
    if (!apiKey.trim()) {
      toast({ title: 'API key required', description: 'Please enter your Gamma API key.', variant: 'destructive' });
      return;
    }

    setIsLoading(true);
    try {
      const hint = `${apiKey.slice(0, 4)}${'•'.repeat(Math.max(0, apiKey.length - 8))}${apiKey.slice(-4)}`;

      if (integrationId) {
        // Update connection_data (hint only) — do NOT store plaintext token
        const { error } = await supabase
          .from('integrations')
          .update({
            connection_data: { api_key_hint: hint, connected_at: new Date().toISOString() },
            updated_at: new Date().toISOString(),
          })
          .eq('id', integrationId);
        if (error) throw error;

        // Store actual key in integration_secrets
        const { error: secretError } = await supabase
          .from('integration_secrets')
          .upsert({
            integration_id: integrationId,
            encrypted_access_token: apiKey,
            updated_at: new Date().toISOString(),
          }, { onConflict: 'integration_id' });
        if (secretError) throw secretError;
      } else {
        const { data, error } = await supabase
          .from('integrations')
          .insert({
            product_id: productId,
            integration_type: 'gamma',
            connection_data: { api_key_hint: hint, connected_at: new Date().toISOString() },
          })
          .select('id')
          .single();
        if (error) throw error;
        setIntegrationId(data.id);

        // Store actual key in integration_secrets
        const { error: secretError } = await supabase
          .from('integration_secrets')
          .insert({
            integration_id: data.id,
            encrypted_access_token: apiKey,
          });
        if (secretError) throw secretError;
      }

      setIsConnected(true);
      toast({ title: 'Gamma connected', description: 'Your Gamma API key has been saved.' });
    } catch (error) {
      console.error('Error saving Gamma API key:', error);
      toast({ title: 'Save failed', description: 'Failed to save Gamma API key. Please try again.', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisconnect = async () => {
    if (!integrationId || !user?.id) return;
    setIsLoading(true);
    try {
      const { error } = await supabase
        .rpc('delete_integration' as any, {
          p_user_id:        user.id,
          p_integration_id: integrationId,
        });
      if (error) throw error;

      setIsConnected(false);
      setIntegrationId(null);
      setApiKey('');
      toast({ title: 'Disconnected', description: 'Gamma integration has been removed.' });
    } catch (error) {
      console.error('Error disconnecting Gamma:', error);
      toast({ title: 'Disconnection failed', description: 'Failed to remove Gamma integration.', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  const apiKeyInput = (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label htmlFor="gamma-api-key" className="text-sm">API Key</Label>
        <div className="relative">
          <Input
            id="gamma-api-key"
            type={showKey ? 'text' : 'password'}
            placeholder="Enter your Gamma API key…"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShowKey(!showKey)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          Find your API key in{' '}
          <a
            href="https://gamma.app/settings/api"
            target="_blank"
            rel="noopener noreferrer"
            className="underline inline-flex items-center gap-0.5"
          >
            Gamma Settings → API <ExternalLink className="h-3 w-3" />
          </a>
        </p>
      </div>
      <Button onClick={handleSave} disabled={isLoading || !apiKey.trim()} className="gap-2">
        {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
        {isConnected ? 'Update API Key' : 'Save & Connect'}
      </Button>
    </div>
  );

  const capabilities = [
    { icon: <Monitor className="h-4 w-4 text-[#594CE8]" />, title: 'Deck generation', description: 'Autonomously generate board-ready presentation decks.' },
    { icon: <FileText className="h-4 w-4 text-[#594CE8]" />, title: 'Branded templates', description: 'Apply your brand templates to all generated decks.' },
    { icon: <Globe className="h-4 w-4 text-[#594CE8]" />, title: 'Multilingual voice', description: 'Synthesise narration in your selected locale.' },
    { icon: <Archive className="h-4 w-4 text-[#594CE8]" />, title: 'Auto-archive', description: 'Completed decks are saved to your Content Library.' },
  ];

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={<img src="https://www.google.com/s2/favicons?domain=gamma.app&sz=64" alt="Gamma" className="h-8 w-8 object-contain" />}
        name="Gamma"
        description="AI-powered presentation generation for launch assets and reports."
        isConnected={isConnected}
      />
      <IntegrationConnectionCard
        isConnected={isConnected}
        accountName={isConnected ? 'Gamma API' : undefined}
        onDisconnect={handleDisconnect}
        isDisconnecting={isLoading}
        connectContent={apiKeyInput}
        additionalInfo={isConnected ? apiKeyInput : undefined}
      />
      <IntegrationCapabilitiesCard capabilities={capabilities} />
    </div>
  );
}
