import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Wand2, FileText } from "@/components/icons/ds";
import { Loader2, ImageIcon, TestTube } from "lucide-react";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { IntegrationPageHeader, IntegrationConnectionCard, IntegrationCapabilitiesCard } from './shared';

interface OpenAIIntegrationProps {
  productId: string;
}

interface Integration {
  id: string;
  integration_type: string;
  product_id: string;
  created_at: string;
  updated_at: string;
  connection_data: any;
}

export function OpenAIIntegration({ productId }: OpenAIIntegrationProps) {
  const [integration, setIntegration] = useState<Integration | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [testing, setTesting] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    loadIntegration();
  }, [productId, user?.id]);

  const loadIntegration = async () => {
    try {
      if (!user?.id) return;
      // Use RPC to avoid connection-pool RLS issue
      const { data: rows, error } = await supabase
        .rpc('get_integrations_for_product' as any, {
          p_user_id:    user.id,
          p_product_id: productId,
        });

      if (error) {
        throw error;
      }

      const data = (rows as any[])?.find((i: any) => i.integration_type === 'openai') ?? null;
      setIntegration(data);
    } catch (error) {
      console.error('Error loading OpenAI integration:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async () => {
    setConnecting(true);
    try {
      const { error } = await supabase
        .from('integrations')
        .insert({
          product_id: productId,
          integration_type: 'openai',
          connection_data: {
            model: 'gpt-4',
            features: ['persona_images', 'content_generation'],
            status: 'connected'
          }
        });

      if (error) throw error;

      toast({
        title: "OpenAI Connected",
        description: "OpenAI integration has been successfully connected.",
      });

      await loadIntegration();
    } catch (error: any) {
      console.error('Error connecting OpenAI:', error);
      toast({
        title: "Connection Failed",
        description: error.message || "Failed to connect to OpenAI.",
        variant: "destructive",
      });
    } finally {
      setConnecting(false);
    }
  };

  const testConnection = async () => {
    setTesting(true);
    try {
      // Lightweight test: verify the integration record is still active in the database
      if (!user?.id) throw new Error('Not authenticated');
      const { data: rows, error } = await supabase.rpc('get_integrations_for_product' as any, {
        p_user_id: user.id,
        p_product_id: productId,
      });
      if (error) throw error;
      const record = (rows as any[])?.find((i: any) => i.integration_type === 'openai');
      if (!record) throw new Error('OpenAI integration record not found. Try reconnecting.');
      toast({
        title: "Integration Active",
        description: "OpenAI integration is connected and ready.",
      });
    } catch (error: any) {
      console.error('Error testing OpenAI connection:', error);
      toast({
        title: "Connection Test Failed",
        description: error.message || "Failed to verify OpenAI integration.",
        variant: "destructive",
      });
    } finally {
      setTesting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      if (!integration || !user?.id) return;

      const { error } = await supabase
        .rpc('delete_integration' as any, {
          p_user_id:        user.id,
          p_integration_id: integration.id,
        });

      if (error) throw error;

      toast({
        title: "OpenAI Disconnected",
        description: "OpenAI integration has been disconnected.",
      });

      setIntegration(null);
    } catch (error: any) {
      console.error('Error disconnecting OpenAI:', error);
      toast({
        title: "Disconnection Failed",
        description: error.message || "Failed to disconnect OpenAI.",
        variant: "destructive",
      });
    }
  };

  const isConnected = integration?.connection_data?.status === 'connected';

  const capabilities = [
    { icon: <Wand2 className="h-4 w-4 text-[#52c49d]" />, title: 'Content generation', description: 'Generate positioning copy, messaging, and launch assets.' },
    { icon: <ImageIcon className="h-4 w-4 text-[#52c49d]" />, title: 'Persona imagery', description: 'Generate representative images for buyer personas.' },
    { icon: <FileText className="h-4 w-4 text-[#52c49d]" />, title: 'Document drafting', description: 'Draft PRDs, release notes, and enablement documents.' },
    { icon: <CustomBoltIcon className="h-4 w-4" color="#52c49d" />, title: 'STAR agent AI', description: 'Powers all AI steps inside your STAR automation workflows.' },
  ];

  if (loading) return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={<img src="https://cdn.simpleicons.org/openai" alt="OpenAI" className="h-8 w-8 object-contain" />}
        name="OpenAI"
        description="AI-powered content generation and persona images for your GTM workflows."
        isConnected={isConnected}
      />
      <IntegrationConnectionCard
        isConnected={isConnected}
        accountName={isConnected ? (integration?.connection_data?.model || 'GPT-4o') : undefined}
        connectedAt={integration?.created_at}
        onDisconnect={handleDisconnect}
        connectContent={
          <Button onClick={handleConnect} disabled={connecting} className="gap-2">
            {connecting && <Loader2 className="h-4 w-4 animate-spin" />}
            Connect OpenAI
          </Button>
        }
        additionalInfo={
          isConnected ? (
            <Button
              variant="outline"
              size="sm"
              onClick={testConnection}
              disabled={testing}
              className="gap-2"
            >
              {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <TestTube className="h-3.5 w-3.5" />}
              Test Connection
            </Button>
          ) : undefined
        }
      />
      <IntegrationCapabilitiesCard capabilities={capabilities} />
    </div>
  );
}
