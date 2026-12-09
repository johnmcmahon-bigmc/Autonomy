import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { ExternalLink, Users, FileText } from "@/components/icons/ds";
import { Loader2, Share2 } from "lucide-react";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { IntegrationPageHeader, IntegrationConnectionCard, IntegrationCapabilitiesCard, IntegrationSettingsCard } from './shared';

interface LinkedInIntegrationProps {
  productId: string;
}

interface Integration {
  id: string;
  account_name: string;
  last_synced_at: string;
  created_at: string;
  connection_data: any;
}

export function LinkedInIntegration({ productId }: LinkedInIntegrationProps) {
  const [integration, setIntegration] = useState<Integration | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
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
      const data = (rows as any[])?.find((i: any) => i.integration_type === 'linkedin') ?? null;
      setIntegration(data);
    } catch (error) {
      console.error('Error loading LinkedIn integration:', error);
      toast({
        title: 'Error',
        description: 'Failed to load LinkedIn integration status',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIntegration();
  }, [productId, user?.id]);

  const handleConnect = async () => {
    setIsConnecting(true);
    try {
      const { data, error } = await supabase.functions.invoke('linkedin-oauth', {
        body: {
          product_id: productId,
          redirect_to: window.location.origin + '/integrations/linkedin',
        },
      });

      if (error) throw error;
      window.location.href = data.auth_url;
    } catch (error) {
      console.error('Error initiating LinkedIn OAuth:', error);
      toast({
        title: 'Connection Failed',
        description: 'Failed to initiate LinkedIn connection',
        variant: 'destructive',
      });
      setIsConnecting(false);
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

      toast({
        title: 'Disconnected',
        description: 'LinkedIn integration has been disconnected',
      });
      setIntegration(null);
    } catch (error) {
      console.error('Error disconnecting LinkedIn:', error);
      toast({
        title: 'Error',
        description: 'Failed to disconnect LinkedIn integration',
        variant: 'destructive',
      });
    }
  };

  const capabilities = [
    { icon: <Share2 className="h-4 w-4 text-[#52c49d]" />, title: 'Personal posting', description: 'Publish AI-drafted thought leadership posts to your LinkedIn profile.' },
    { icon: <FileText className="h-4 w-4 text-[#52c49d]" />, title: 'Text & image posts', description: 'Create text-only or text + image posts with generated assets.' },
    { icon: <Users className="h-4 w-4 text-[#52c49d]" />, title: 'Gatekeeper approval', description: 'All AI-generated posts require human approval before publishing.' },
    { icon: <CustomBoltIcon className="h-4 w-4" color="#52c49d" />, title: 'Workflow automation', description: 'Trigger LinkedIn posts from STAR agent flows — launches, insights, digests.' },
  ];

  if (loading) return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );

  const personUrn = integration?.connection_data?.person_urn;
  const tier = integration?.connection_data?.tier;

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={
          <img src="/lovable-uploads/linkedin-icon.png" alt="LinkedIn" className="h-8 w-8 rounded" />
        }
        name="LinkedIn"
        description="Publish AI-generated thought leadership and updates to your LinkedIn profile."
        isConnected={!!integration}
      />

      <IntegrationConnectionCard
        isConnected={!!integration}
        accountName={integration?.account_name}
        connectedAt={integration?.created_at}
        onDisconnect={handleDisconnect}
        connectContent={
          <Button onClick={handleConnect} disabled={isConnecting} className="gap-2">
            {isConnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
            Connect LinkedIn
          </Button>
        }
      />

      <IntegrationCapabilitiesCard capabilities={capabilities} />

      {integration && (
        <IntegrationSettingsCard title="Connection Details">
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Profile</span>
              <span className="font-medium">{integration.account_name}</span>
            </div>
            {personUrn && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Person URN</span>
                <span className="font-mono text-xs text-muted-foreground">{personUrn}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Posting tier</span>
              <span className="font-medium capitalize">{tier || 'Personal'}</span>
            </div>
          </div>
        </IntegrationSettingsCard>
      )}

      {/* Phase 2 placeholder */}
      <IntegrationSettingsCard title="Company Page Posting">
        <div className="flex items-center gap-3 py-2">
          <div className="h-8 w-8 rounded-ds-8 bg-muted/50 flex items-center justify-center">
            <Users className="h-4 w-4 text-muted-foreground" />
          </div>
          <div>
            <p className="text-sm font-medium text-muted-foreground">Coming Soon</p>
            <p className="text-xs text-muted-foreground">Post as your company page with Organization Admin access.</p>
          </div>
        </div>
      </IntegrationSettingsCard>
    </div>
  );
}
