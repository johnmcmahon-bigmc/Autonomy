import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RichTextArea } from '@/components/ui/rich-text-area';
import { stripHtmlToPlainText } from '@/lib/renderRichText';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { ExternalLink, MessageSquare, Bell, Users, Send, Hash, Save } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { VeeSettings } from '@/components/icons/VeeIcons';
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { IntegrationPageHeader, IntegrationConnectionCard, IntegrationCapabilitiesCard, IntegrationSettingsCard } from './shared';

interface SlackIntegrationProps {
  productId: string;
}

interface Integration {
  id: string;
  account_name: string;
  last_synced_at: string;
  created_at: string;
  connection_data: any;
}

interface SlackChannel {
  id: string;
  name: string;
  is_channel: boolean;
  is_private: boolean;
  is_member: boolean;
}

const MESSAGE_TYPES = [
  { value: 'battlecard', label: '🎯 Battlecard Update', icon: '🎯' },
  { value: 'gtm_update', label: '📈 GTM Plan Update', icon: '📈' },
  { value: 'messaging_update', label: '💬 Messaging Update', icon: '💬' },
  { value: 'ai_insight', label: '🤖 AI Insight', icon: '🤖' },
  { value: 'general', label: '📢 General Update', icon: '📢' },
];

export function SlackIntegration({ productId }: SlackIntegrationProps) {
  const [integration, setIntegration] = useState<Integration | null>(null);
  const [channels, setChannels] = useState<SlackChannel[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showMessageDialog, setShowMessageDialog] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<string>('');
  const [selectedMessageType, setSelectedMessageType] = useState<string>('general');
  const [message, setMessage] = useState<string>('');
  const [debugInfo, setDebugInfo] = useState<any>(null);
  const [showDebug, setShowDebug] = useState(false);
  const [slackClientId, setSlackClientId] = useState('');
  const [slackClientSecret, setSlackClientSecret] = useState('');
  const [isSavingCredentials, setIsSavingCredentials] = useState(false);
  const [showCredentialsDialog, setShowCredentialsDialog] = useState(false);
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
      const data = (rows as any[])?.find((i: any) => i.integration_type === 'slack') ?? null;
      setIntegration(data);
    } catch (error) {
      console.error('Error loading integration:', error);
      toast({
        title: "Error",
        description: "Failed to load Slack integration status",
        variant: "destructive",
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
      const { data, error } = await supabase.functions.invoke('slack-oauth', {
        body: {
          product_id: productId,
          redirect_to: "https://preview--vee-gtm-genius.lovable.app/"
        }
      });

      if (error) throw error;

      // Redirect to Slack OAuth
      window.location.href = data.auth_url;
    } catch (error) {
      console.error('Error initiating OAuth:', error);
      toast({
        title: "Connection Failed",
        description: "Failed to initiate Slack connection",
        variant: "destructive",
      });
      setIsConnecting(false);
    }
  };

  const loadChannels = async () => {
    if (!integration) return;

    try {
      const { data, error } = await supabase.functions.invoke('slack-messaging', {
        body: {
          integration_id: integration.id,
          operation: 'list_channels'
        }
      });

      if (error) throw error;
      setChannels(data.channels || []);
      setShowMessageDialog(true);
    } catch (error) {
      console.error('Error loading channels:', error);
      toast({
        title: "Error",
        description: "Failed to load Slack channels",
        variant: "destructive",
      });
    }
  };

  const handleSendMessage = async () => {
    if (!integration || !selectedChannel || !message.trim()) return;

    setIsSending(true);
    try {
      // Strip HTML for messaging platforms that don't support rich text
      const plainTextMessage = stripHtmlToPlainText(message);

      const { data, error } = await supabase.functions.invoke('slack-messaging', {
        body: {
          integration_id: integration.id,
          operation: 'send_message',
          channel_id: selectedChannel,
          message: { content: plainTextMessage, title: 'Vee AI Update' },
          message_type: selectedMessageType
        }
      });

      if (error) throw error;

      toast({
        title: "Message Sent",
        description: "Your message has been sent to Slack successfully",
      });

      setShowMessageDialog(false);
      setMessage('');
      setSelectedChannel('');
    } catch (error) {
      console.error('Error sending message:', error);
      toast({
        title: "Send Failed",
        description: "Failed to send message to Slack",
        variant: "destructive",
      });
    } finally {
      setIsSending(false);
    }
  };

  const testConnection = async () => {
    if (!integration) return;

    try {
      const { data, error } = await supabase.functions.invoke('slack-messaging', {
        body: {
          integration_id: integration.id,
          operation: 'test_connection'
        }
      });

      if (error) {
        const msg = (error as any)?.message || '';
        const isDeployError = msg.includes('Failed to send') || msg.includes('FunctionsFetchError') || msg.includes('Edge Function') || msg.includes('relay');
        throw new Error(isDeployError
          ? 'Slack edge function not reachable. Ensure backend functions are deployed and Slack credentials are configured.'
          : msg || 'Unknown error');
      }

      toast({
        title: data.success ? "Connection Active" : "Connection Failed",
        description: data.success
          ? `Connected to ${data.team} as ${data.user}`
          : `Connection error: ${data.error}`,
        variant: data.success ? "default" : "destructive",
      });
    } catch (error: any) {
      console.error('Error testing connection:', error);
      toast({
        title: "Test Failed",
        description: error.message || "Failed to test Slack connection.",
        variant: "destructive",
      });
    }
  };

  const testSecrets = async () => {
    try {
      // Call the debug endpoint directly
      const response = await fetch('https://yehjduqagfajkpawevta.supabase.co/functions/v1/slack-oauth/debug');
      const data = await response.json();

      setDebugInfo(data);
      setShowDebug(true);

      if (data.secrets.missing.length === 0) {
        toast({
          title: "Secrets Available",
          description: "All Slack secrets are properly configured",
        });
      } else {
        toast({
          title: "Secrets Missing",
          description: `Missing: ${data.secrets.missing.join(', ')}`,
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error testing secrets:', error);
      toast({
        title: "Debug Failed",
        description: "Failed to check secret status",
        variant: "destructive",
      });
    }
  };

  const saveSlackCredentials = async () => {
    if (!slackClientId.trim() || !slackClientSecret.trim()) {
      toast({
        title: "Missing Information",
        description: "Please enter both Client ID and Client Secret",
        variant: "destructive",
      });
      return;
    }

    setIsSavingCredentials(true);
    try {
      const { data, error } = await supabase.functions.invoke('slack-credentials', {
        body: {
          client_id: slackClientId.trim(),
          client_secret: slackClientSecret.trim()
        }
      });

      if (error) throw error;

      toast({
        title: "Credentials Saved",
        description: "Slack credentials saved successfully! Edge functions will be redeployed automatically.",
      });

      setShowCredentialsDialog(false);
      setSlackClientId('');
      setSlackClientSecret('');

      // Refresh debug info after a short delay to allow redeployment
      setTimeout(() => {
        testSecrets();
      }, 2000);
    } catch (error) {
      console.error('Error saving credentials:', error);
      toast({
        title: "Save Failed",
        description: error instanceof Error ? error.message : 'Failed to save credentials',
        variant: "destructive",
      });
    } finally {
      setIsSavingCredentials(false);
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
        description: "Slack integration has been disconnected",
      });

      setIntegration(null);
      setChannels([]);
    } catch (error) {
      console.error('Error disconnecting:', error);
      toast({
        title: "Error",
        description: "Failed to disconnect Slack integration",
        variant: "destructive",
      });
    }
  };

  const capabilities = [
    { icon: <MessageSquare className="h-4 w-4 text-[#52c49d]" />, title: 'Channel messaging', description: 'Send AI-generated insights directly to team channels.' },
    { icon: <Bell className="h-4 w-4 text-[#52c49d]" />, title: 'Real-time alerts', description: 'Notify teams of launch events, releases, and updates.' },
    { icon: <Users className="h-4 w-4 text-[#52c49d]" />, title: 'User directory', description: 'Sync Slack users for mention targeting in STAR agents.' },
    { icon: <CustomBoltIcon className="h-4 w-4" color="#52c49d" />, title: 'GTM automation', description: 'Trigger Slack messages as part of automated GTM workflows.' },
  ];

  if (loading) return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <>
      <div className="space-y-6">
        <IntegrationPageHeader
          logo={<img src="/lovable-uploads/ce302205-59a4-4ef0-ba16-f3f82b2263cb.png" alt="Slack" className="h-8 w-8 object-contain" />}
          name="Slack"
          description="Send AI-generated insights and updates to your team channels."
          isConnected={!!integration}
        />
        <IntegrationConnectionCard
          isConnected={!!integration}
          accountName={integration?.account_name}
          connectedAt={integration?.created_at}
          onDisconnect={handleDisconnect}
          connectContent={
            <div className="flex flex-wrap gap-2">
              <Button onClick={handleConnect} disabled={isConnecting} className="gap-2">
                {isConnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
                Connect Slack
              </Button>
              <Dialog open={showCredentialsDialog} onOpenChange={setShowCredentialsDialog}>
                <DialogTrigger asChild>
                  <Button variant="outline" className="gap-2">
                    <VeeSettings className="h-4 w-4" />
                    Configure App
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Slack App Credentials</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 pt-4">
                    <div className="text-sm text-muted-foreground">
                      Enter your Slack app's Client ID and Client Secret to enable the integration.
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="client-id">Client ID</Label>
                      <Input
                        id="client-id"
                        type="text"
                        placeholder="Enter your Slack app Client ID"
                        value={slackClientId}
                        onChange={(e) => setSlackClientId(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="client-secret">Client Secret</Label>
                      <Input
                        id="client-secret"
                        type="password"
                        placeholder="Enter your Slack app Client Secret"
                        value={slackClientSecret}
                        onChange={(e) => setSlackClientSecret(e.target.value)}
                      />
                    </div>
                    <div className="flex justify-end space-x-2 pt-4">
                      <Button variant="outline" onClick={() => setShowCredentialsDialog(false)}>
                        Cancel
                      </Button>
                      <Button onClick={saveSlackCredentials} disabled={isSavingCredentials}>
                        {isSavingCredentials ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Save className="mr-2 h-4 w-4" />
                            Save Credentials
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          }
        />
        <IntegrationCapabilitiesCard capabilities={capabilities} />
        {integration && (
          <IntegrationSettingsCard title="Actions">
            <div className="flex flex-wrap gap-2">
              <Dialog open={showMessageDialog} onOpenChange={setShowMessageDialog}>
                <DialogTrigger asChild>
                  <Button size="sm" onClick={loadChannels} className="gap-2">
                    <Send className="h-4 w-4" />
                    Send to Slack
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>Send Message to Slack</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium">Channel</label>
                      <Select value={selectedChannel} onValueChange={setSelectedChannel}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a channel" />
                        </SelectTrigger>
                        <SelectContent>
                          {channels.map((channel) => (
                            <SelectItem key={channel.id} value={channel.id}>
                              <div className="flex items-center gap-2">
                                <Hash className="h-4 w-4" />
                                {channel.name}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="text-sm font-medium">Message Type</label>
                      <Select value={selectedMessageType} onValueChange={setSelectedMessageType}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {MESSAGE_TYPES.map((type) => (
                            <SelectItem key={type.value} value={type.value}>
                              {type.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <label className="text-sm font-medium">Message</label>
                      <RichTextArea
                        value={message}
                        onChange={setMessage}
                        placeholder="Enter your message content..."
                        minHeight="100px"
                      />
                    </div>

                    <div className="flex gap-2">
                      <Button
                        onClick={handleSendMessage}
                        disabled={!selectedChannel || !message.trim() || isSending}
                        className="flex-1"
                      >
                        {isSending ? (
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        ) : (
                          <Send className="h-4 w-4 mr-2" />
                        )}
                        Send Message
                      </Button>
                      <Button variant="outline" onClick={() => setShowMessageDialog(false)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
              <Button size="sm" variant="outline" onClick={testConnection}>
                Test Connection
              </Button>
            </div>
          </IntegrationSettingsCard>
        )}
      </div>

      {/* Debug Dialog */}
      <Dialog open={showDebug} onOpenChange={setShowDebug}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Slack Integration Debug Info</DialogTitle>
          </DialogHeader>
          {debugInfo && (
            <div className="space-y-4">
              <div>
                <h4 className="font-medium text-sm mb-2">Secrets Status</h4>
                <div className="bg-[#F8F8FF] p-3 rounded-ds-8 text-sm">
                  <p><strong>Client ID Available:</strong> {debugInfo.secrets.hasId ? '✅ Yes' : '❌ No'}</p>
                  <p><strong>Client Secret Available:</strong> {debugInfo.secrets.hasSecret ? '✅ Yes' : '❌ No'}</p>
                  {debugInfo.secrets.missing.length > 0 && (
                    <p className="text-[#c9201d]"><strong>Missing:</strong> {debugInfo.secrets.missing.join(', ')}</p>
                  )}
                </div>
              </div>

              <div>
                <h4 className="font-medium text-sm mb-2">Environment Variables</h4>
                <div className="bg-[#F8F8FF] p-3 rounded-ds-8 text-sm max-h-40 overflow-y-auto">
                  <pre className="text-xs">
                    {JSON.stringify(debugInfo.envVars, null, 2)}
                  </pre>
                </div>
              </div>

              <p className="text-xs text-[#676597]">
                Timestamp: {debugInfo.timestamp}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
