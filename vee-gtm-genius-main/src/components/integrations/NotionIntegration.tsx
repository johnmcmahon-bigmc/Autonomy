import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { ExternalLink, FileText, Database, BookOpen, RefreshCw, Download } from "@/components/icons/ds";
import { Loader2, TestTube } from "lucide-react";
import { IntegrationPageHeader, IntegrationConnectionCard, IntegrationCapabilitiesCard, IntegrationSettingsCard } from './shared';

interface NotionIntegrationProps {
  productId: string;
}

interface Integration {
  id: string;
  account_name: string;
  last_synced_at: string;
  created_at: string;
  connection_data: any;
}

interface NotionPage {
  id: string;
  properties: any;
  url: string;
  last_edited_time: string;
  created_time: string;
}

const OBJECT_TYPES = [
  { value: 'buyer_persona', label: 'Buyer Persona' },
  { value: 'messaging_framework', label: 'Messaging Framework' },
  { value: 'competitor_battlecard', label: 'Competitor Battlecard' },
  { value: 'gtm_plan', label: 'GTM Plan' },
  { value: 'value_proposition', label: 'Value Proposition' },
  { value: 'icp_data', label: 'ICP Data' },
  { value: 'general', label: 'General Content' },
];

export function NotionIntegration({ productId }: NotionIntegrationProps) {
  const [integration, setIntegration] = useState<Integration | null>(null);
  const [pages, setPages] = useState<NotionPage[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showPageSelector, setShowPageSelector] = useState(false);
  const [selectedObjectType, setSelectedObjectType] = useState<string>('');
  const { toast } = useToast();
  const { user } = useAuth();

  const loadIntegration = async () => {
    try {
      if (!user?.id) return;
      // Use RPC to avoid connection-pool RLS issue
      const { data: rows, error } = await supabase
        .rpc('get_integrations_for_product' as any, {
          p_user_id:    user.id,
          p_product_id: productId,
        });

      if (error) throw error;
      const row = (rows as any[])?.find((i: any) => i.integration_type === 'notion') ?? null;
      setIntegration(row);
    } catch (error) {
      console.error('Error loading integration:', error);
      toast({
        title: "Error",
        description: "Failed to load Notion integration status",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIntegration();
    // If we just came back from Notion OAuth, reload to pick up the new record
    const params = new URLSearchParams(window.location.search);
    if (params.get('notion_connected') === 'true') {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [productId, user?.id]);

  const handleConnect = async () => {
    setIsConnecting(true);
    try {
      // Pass redirect_to so the callback never depends on the SITE_URL secret
      const redirectTo = `${window.location.origin}/integrations/notion?notion_connected=true`;
      const { data, error } = await supabase.functions.invoke('notion-oauth', {
        body: { product_id: productId, redirect_to: redirectTo }
      });

      if (error) throw error;

      // Redirect to Notion OAuth
      window.location.href = data.auth_url;
    } catch (error) {
      console.error('Error initiating OAuth:', error);
      toast({
        title: "Connection Failed",
        description: "Failed to initiate Notion connection",
        variant: "destructive",
      });
      setIsConnecting(false);
    }
  };

  const testConnection = async () => {
    setIsTesting(true);
    try {
      if (!user?.id) throw new Error('Not authenticated');
      const { data: rows, error } = await supabase.rpc('get_integrations_for_product' as any, {
        p_user_id: user.id,
        p_product_id: productId,
      });
      if (error) throw error;
      const record = (rows as any[])?.find((i: any) => i.integration_type === 'notion');
      if (!record) throw new Error('Notion integration record not found. Try reconnecting.');
      toast({
        title: "Integration Active",
        description: "Notion integration is connected and ready.",
      });
    } catch (error: any) {
      console.error('Error testing Notion connection:', error);
      toast({
        title: "Connection Test Failed",
        description: error.message || "Failed to verify Notion integration.",
        variant: "destructive",
      });
    } finally {
      setIsTesting(false);
    }
  };

  const loadPages = async () => {
    if (!integration) return;

    try {
      const { data, error } = await supabase.functions.invoke('notion-sync', {
        body: {
          integration_id: integration.id,
          operation: 'list_pages'
        }
      });

      if (error) throw error;
      setPages(data.pages || []);
      setShowPageSelector(true);
    } catch (error: any) {
      console.error('Error loading pages:', error);
      const msg = error?.message || '';
      const isDeployError = msg.includes('Failed to send') || msg.includes('FunctionsFetchError') || msg.includes('Edge Function') || msg.includes('relay');
      toast({
        title: "Failed to load pages",
        description: isDeployError
          ? 'Notion edge function not reachable. Ensure backend functions are deployed and Notion credentials are configured.'
          : msg || "Failed to load Notion pages.",
        variant: "destructive",
      });
    }
  };

  const handleIngestPage = async (pageId: string) => {
    if (!integration || !selectedObjectType) return;

    setIsSyncing(true);
    try {
      const { data, error } = await supabase.functions.invoke('notion-sync', {
        body: {
          integration_id: integration.id,
          operation: 'ingest',
          page_id: pageId,
          object_type: selectedObjectType
        }
      });

      if (error) throw error;

      toast({
        title: "Page Ingested",
        description: "Notion page has been successfully imported into Vee",
      });

      setShowPageSelector(false);
    } catch (error) {
      console.error('Error ingesting page:', error);
      toast({
        title: "Ingest Failed",
        description: "Failed to import Notion page",
        variant: "destructive",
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

      if (error) throw error;

      toast({
        title: "Disconnected",
        description: "Notion integration has been disconnected",
      });

      setIntegration(null);
      setPages([]);
    } catch (error) {
      console.error('Error disconnecting:', error);
      toast({
        title: "Error",
        description: "Failed to disconnect Notion integration",
        variant: "destructive",
      });
    }
  };

  const getPageTitle = (page: NotionPage): string => {
    const properties = page.properties;

    for (const [key, prop] of Object.entries(properties)) {
      if ((prop as any).type === 'title' && (prop as any).title?.length > 0) {
        return (prop as any).title.map((t: any) => t.plain_text).join('');
      }
    }

    return 'Untitled Page';
  };

  const capabilities = [
    { icon: <FileText className="h-4 w-4 text-[#676597]" />, title: 'Page import', description: 'Pull documents, wikis, and notes into your knowledge base.' },
    { icon: <Database className="h-4 w-4 text-[#676597]" />, title: 'Database sync', description: 'Sync structured Notion databases as product data.' },
    { icon: <BookOpen className="h-4 w-4 text-[#676597]" />, title: 'Knowledge base', description: 'Feed positioning docs and frameworks into Vee context.' },
    { icon: <RefreshCw className="h-4 w-4 text-[#676597]" />, title: 'Continuous sync', description: 'Keep content up to date as your Notion workspace evolves.' },
  ];

  if (loading) return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={<img src="/lovable-uploads/40eba783-764b-4980-8afb-9771c4b36851.png" alt="Notion" className="h-8 w-8 object-contain" />}
        name="Notion"
        description="Sync content and knowledge from your Notion workspace."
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
            Connect Notion
          </Button>
        }
        additionalInfo={
          !!integration ? (
            <Button variant="outline" size="sm" onClick={testConnection} disabled={isTesting} className="gap-2">
              {isTesting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <TestTube className="h-3.5 w-3.5" />}
              Test Connection
            </Button>
          ) : undefined
        }
      />
      <IntegrationCapabilitiesCard capabilities={capabilities} />
      {integration && (
        <IntegrationSettingsCard title="Import pages">
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Select Notion pages to import into Vee's knowledge base.</p>
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={loadPages} disabled={isSyncing} className="gap-2">
                {isSyncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                Select pages to import
              </Button>
            <Dialog open={showPageSelector} onOpenChange={setShowPageSelector}>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Import Notion Pages</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium">Object Type</label>
                    <Select value={selectedObjectType} onValueChange={setSelectedObjectType}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select what this content represents" />
                      </SelectTrigger>
                      <SelectContent>
                        {OBJECT_TYPES.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="max-h-80 overflow-y-auto space-y-2">
                    {pages.map((page) => (
                      <div
                        key={page.id}
                        className="flex items-center justify-between p-3 border rounded-ds-8"
                      >
                        <div>
                          <p className="font-medium">{getPageTitle(page)}</p>
                          <p className="text-sm text-muted-foreground">
                            Updated {new Date(page.last_edited_time).toLocaleDateString()}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => handleIngestPage(page.id)}
                          disabled={!selectedObjectType || isSyncing}
                        >
                          {isSyncing ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            'Import'
                          )}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              </DialogContent>
            </Dialog>
            </div>
          </div>
        </IntegrationSettingsCard>
      )}
    </div>
  );
}
