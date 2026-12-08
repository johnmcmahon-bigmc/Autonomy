import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RichTextArea } from '@/components/ui/rich-text-area';
import { stripHtmlToPlainText } from '@/lib/renderRichText';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { MessageSquare, Bell, Users, Send, Hash, ExternalLink } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { VeeShield } from '@/components/icons/VeeIcons';
import { IntegrationPageHeader, IntegrationConnectionCard, IntegrationCapabilitiesCard, IntegrationSettingsCard } from './shared';

interface TeamsIntegration {
  id: string;
  account_name: string;
  connection_data: any;
  created_at: string;
}

interface TeamsIntegrationProps {
  productId: string;
}

interface TeamsTeam {
  id: string;
  displayName: string;
  description?: string;
}

interface TeamsChannel {
  id: string;
  displayName: string;
  description?: string;
  membershipType: string;
}

export const TeamsIntegration: React.FC<TeamsIntegrationProps> = ({ productId }) => {
  const [integration, setIntegration] = useState<TeamsIntegration | null>(null);
  const [teams, setTeams] = useState<TeamsTeam[]>([]);
  const [channels, setChannels] = useState<TeamsChannel[]>([]);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [sending, setSending] = useState(false);
  const [showMessageDialog, setShowMessageDialog] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState<string>('');
  const [selectedChannel, setSelectedChannel] = useState<string>('');
  const [message, setMessage] = useState('');
  const { toast } = useToast();
  const { user } = useAuth();

  const [searchParams, setSearchParams] = useSearchParams();

  // Detect successful OAuth redirect
  useEffect(() => {
    if (searchParams.get('teams_connected') === 'true') {
      toast({
        title: "Connected!",
        description: "Microsoft Teams has been connected successfully.",
      });
      // Clean the URL
      searchParams.delete('teams_connected');
      setSearchParams(searchParams, { replace: true });
    }
  }, []);

  useEffect(() => {
    fetchIntegration();
  }, [productId, user?.id]);

  const fetchIntegration = async () => {
    try {
      setLoading(true);
      if (!user?.id) return;
      // Use RPC to avoid connection-pool RLS issue
      const { data: rows, error } = await supabase
        .rpc('get_integrations_for_product' as any, {
          p_user_id:    user.id,
          p_product_id: productId,
        });

      if (error) {
        console.error('Error fetching Teams integration:', error);
        toast({
          title: "Error",
          description: "Failed to fetch Teams integration status",
          variant: "destructive",
        });
      } else {
        const data = (rows as any[])?.find((i: any) => i.integration_type === 'teams') ?? null;
        setIntegration(data);
      }
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async () => {
    try {
      setConnecting(true);

      const { data, error } = await supabase.functions.invoke('teams-oauth', {
        body: { product_id: productId, redirect_to: `${window.location.origin}/integrations/teams` }
      });

      if (error) throw error;

      if (data?.auth_url) {
        window.location.href = data.auth_url;
      }
    } catch (error) {
      console.error('Error connecting to Teams:', error);
      toast({
        title: "Connection Failed",
        description: "Failed to initiate Teams connection. Please try again.",
        variant: "destructive",
      });
    } finally {
      setConnecting(false);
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

      setIntegration(null);
      toast({
        title: "Disconnected",
        description: "Teams integration has been disconnected",
      });
    } catch (error) {
      console.error('Error disconnecting Teams:', error);
      toast({
        title: "Error",
        description: "Failed to disconnect Teams integration",
        variant: "destructive",
      });
    }
  };

  const loadTeamsAndChannels = async () => {
    if (!integration) return;

    try {
      const { data, error } = await supabase.functions.invoke('teams-messaging', {
        body: {
          integration_id: integration.id,
          operation: 'list_teams_and_channels'
        }
      });

      if (error) throw error;

      setTeams(data.teams || []);
      setShowMessageDialog(true);
    } catch (error) {
      console.error('Error loading teams:', error);
      toast({
        title: "Error",
        description: "Failed to load Teams and channels",
        variant: "destructive",
      });
    }
  };

  const loadChannels = async (teamId: string) => {
    if (!integration || !teamId) return;

    try {
      console.log('Loading channels for team:', teamId);

      const { data, error } = await supabase.functions.invoke('teams-messaging', {
        body: {
          integration_id: integration.id,
          operation: 'list_channels',
          team_id: teamId
        }
      });

      console.log('Channels response:', { data, error });

      if (error) throw error;

      console.log('Setting channels:', data.channels);
      setChannels(data.channels || []);
    } catch (error) {
      console.error('Error loading channels:', error);
      toast({
        title: "Error",
        description: "Failed to load channels",
        variant: "destructive",
      });
    }
  };

  const handleSendMessage = async () => {
    if (!integration || !selectedTeam || !selectedChannel || !message.trim()) return;

    try {
      setSending(true);

      // Strip HTML for messaging platforms that don't support rich text
      const plainTextMessage = stripHtmlToPlainText(message);

      console.log('Sending Teams message with payload:', {
        integration_id: integration.id,
        team_id: selectedTeam,
        channel_id: selectedChannel,
        content: plainTextMessage
      });

      const { data, error } = await supabase.functions.invoke('teams-messaging', {
        body: {
          integration_id: integration.id,
          team_id: selectedTeam,
          channel_id: selectedChannel,
          content: plainTextMessage
        }
      });

      console.log('Teams messaging response:', { data, error });

      if (error) throw error;

      if (data?.success) {
        toast({
          title: "Message Sent",
          description: "Your message has been sent to Teams successfully",
        });
        setShowMessageDialog(false);
        setMessage('');
        setSelectedTeam('');
        setSelectedChannel('');
      }
    } catch (error: any) {
      console.error('Error sending Teams message:', error);

      // Try to extract structured error from the edge function response
      let description = 'Failed to send message to Teams. Please try again.';
      try {
        const ctx = error?.context;
        if (ctx && typeof ctx.json === 'function') {
          const body = await ctx.json();
          if (body?.error_code === 'BOT_NOT_IN_ROSTER') {
            description = body.details || 'The Vee bot is not installed in this Team/Channel. Add the Vee app to the Team in Microsoft Teams.';
          } else if (body?.details) {
            description = body.details;
          }
        }
      } catch (_) { /* ignore parse errors */ }

      toast({
        title: "Send Failed",
        description,
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  const testConnection = async () => {
    if (!integration) return;

    try {
      const { data, error } = await supabase.functions.invoke('teams-messaging', {
        body: {
          integration_id: integration.id,
          operation: 'test_connection'
        }
      });

      if (error) {
        const msg = (error as any)?.message || '';
        const isDeployError = msg.includes('Failed to send') || msg.includes('FunctionsFetchError') || msg.includes('Edge Function') || msg.includes('relay');
        throw new Error(isDeployError
          ? 'Teams edge function not reachable. Ensure backend functions are deployed and Microsoft credentials are configured.'
          : msg || 'Unknown error');
      }

      toast({
        title: data.success ? "Connection Active" : "Connection Failed",
        description: data.success
          ? `Connected as ${data.user_name || 'Teams User'}`
          : `Connection error: ${data.error}`,
        variant: data.success ? "default" : "destructive",
      });
    } catch (error: any) {
      console.error('Error testing connection:', error);
      toast({
        title: "Test Failed",
        description: error.message || "Failed to test Teams connection.",
        variant: "destructive",
      });
    }
  };

  const capabilities = [
    { icon: <MessageSquare className="h-4 w-4 text-[#0D4BA8]" />, title: 'Channel posting', description: 'Post AI-generated updates to Teams channels.' },
    { icon: <Bell className="h-4 w-4 text-[#0D4BA8]" />, title: 'Team notifications', description: 'Alert teams on launches, pipeline changes, and releases.' },
    { icon: <Users className="h-4 w-4 text-[#0D4BA8]" />, title: 'Team targeting', description: 'Select specific teams and channels per notification type.' },
    { icon: <VeeShield className="h-4 w-4 text-[#0D4BA8]" />, title: 'Secure delivery', description: 'Uses OAuth 2.0 with enterprise-grade permissions.' },
  ];

  if (loading) return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={<img src="/lovable-uploads/af89102f-13fe-44c4-8237-e8e44c24f9a2.png" alt="Microsoft Teams" className="h-8 w-8 object-contain" />}
        name="Microsoft Teams"
        description="Send updates and notifications to your team channels."
        isConnected={!!integration}
      />
      <IntegrationConnectionCard
        isConnected={!!integration}
        accountName={integration?.account_name}
        connectedAt={integration?.created_at}
        onDisconnect={handleDisconnect}
        connectContent={
          <Button onClick={handleConnect} disabled={connecting} className="gap-2">
            {connecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
            Connect Microsoft Teams
          </Button>
        }
      />
      <IntegrationCapabilitiesCard capabilities={capabilities} />
      {integration && (
        <IntegrationSettingsCard title="Actions">
          <div className="flex flex-wrap gap-2">
            <Dialog open={showMessageDialog} onOpenChange={setShowMessageDialog}>
              <DialogTrigger asChild>
                <Button size="sm" onClick={loadTeamsAndChannels} className="gap-2">
                  <Send className="h-4 w-4" />
                  Send to Teams
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Send Message to Teams</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium">Team</label>
                    <Select value={selectedTeam} onValueChange={(value) => {
                      setSelectedTeam(value);
                      setSelectedChannel('');
                      setChannels([]);
                      if (value) loadChannels(value);
                    }}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a team" />
                      </SelectTrigger>
                      <SelectContent>
                        {teams.map((team) => (
                          <SelectItem key={team.id} value={team.id}>
                            <div className="flex items-center gap-2">
                              <Users className="h-4 w-4" />
                              {team.displayName}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {selectedTeam && (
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
                                {channel.displayName}
                                {channel.membershipType === 'private' && (
                                  <Badge variant="secondary" className="text-xs">Private</Badge>
                                )}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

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
                      disabled={!selectedTeam || !selectedChannel || !message.trim() || sending}
                      className="flex-1"
                    >
                      {sending ? (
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
  );
};
