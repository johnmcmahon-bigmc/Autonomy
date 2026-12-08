import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { MessageSquare, Phone, Globe, BarChart3, Copy, Check, RefreshCw } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { VeeShield } from '@/components/icons/VeeIcons';
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { IntegrationPageHeader, IntegrationConnectionCard, IntegrationCapabilitiesCard } from './shared';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import { TwilioMessageLog } from './TwilioMessageLog';
import { TwilioPhoneNumbers } from './TwilioPhoneNumbers';
import { TwilioSendMessage } from './TwilioSendMessage';

interface TwilioIntegrationProps {
  productId: string;
}

interface Integration {
  id: string;
  account_name: string;
  connection_data: any;
  created_at: string;
}

export function TwilioIntegration({ productId }: TwilioIntegrationProps) {
  const [integration, setIntegration] = useState<Integration | null>(null);
  const [loading, setLoading] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [accountSid, setAccountSid] = useState('');
  const [authToken, setAuthToken] = useState('');
  const [fromNumber, setFromNumber] = useState('');
  const [updateToken, setUpdateToken] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [webhookCopied, setWebhookCopied] = useState(false);
  const [verifySignatures, setVerifySignatures] = useState(false);
  const [messageLogKey, setMessageLogKey] = useState(0);
  const { toast } = useToast();
  const { user } = useAuth();

  const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? '';
  const webhookUrl = SUPABASE_URL ? `${SUPABASE_URL}/functions/v1/twilio-webhook` : '';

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

      const found = (rows as any[])?.find((i: any) => i.integration_type === 'twilio') ?? null;
      setIntegration(found);
      setVerifySignatures(found?.connection_data?.verify_signatures === true);
    } catch (error) {
      console.error('Error loading Twilio integration:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (productId && user?.id) loadIntegration();
  }, [productId, user?.id]);

  const handleConnect = async () => {
    if (!accountSid.trim() || !authToken.trim()) {
      toast({ title: 'Credentials required', description: 'Please enter your Account SID and Auth Token.', variant: 'destructive' });
      return;
    }

    try {
      setConnecting(true);

      const { data, error } = await supabase.functions.invoke('twilio-connect', {
        body: {
          product_id: productId,
          account_sid: accountSid.trim(),
          auth_token: authToken.trim(),
          from_number: fromNumber.trim(),
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({
        title: 'Connected',
        description: `Twilio integration is active. Account: ${data.account_name ?? 'Connected'}`,
      });
      setAccountSid('');
      setAuthToken('');
      setFromNumber('');
      setTimeout(() => loadIntegration(), 1000);
    } catch (error: any) {
      console.error('Connection error:', error);
      toast({
        title: 'Connection failed',
        description: error.message || 'Failed to connect Twilio. Check your credentials.',
        variant: 'destructive',
      });
    } finally {
      setConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    if (!integration) return;

    try {
      setDisconnecting(true);

      await supabase.from('integration_secrets' as any).delete().eq('integration_id', integration.id);
      await supabase.from('integrations' as any).delete().eq('id', integration.id);

      toast({ title: 'Disconnected', description: 'Twilio integration has been removed.' });
      setIntegration(null);
    } catch (error: any) {
      console.error('Disconnect error:', error);
      toast({ title: 'Error', description: 'Failed to disconnect. Please try again.', variant: 'destructive' });
    } finally {
      setDisconnecting(false);
    }
  };

  const handleUpdateToken = async () => {
    if (!updateToken.trim() || !integration) return;

    try {
      setIsUpdating(true);

      const { data, error } = await supabase.functions.invoke('twilio-connect', {
        body: {
          product_id: productId,
          account_sid: integration.connection_data?.account_sid,
          auth_token: updateToken.trim(),
          from_number: integration.connection_data?.from_number ?? '',
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({
        title: 'Auth token updated',
        description: 'Credentials validated successfully.',
      });
      setUpdateToken('');
      setTimeout(() => loadIntegration(), 1000);
    } catch (error: any) {
      console.error('Update token error:', error);
      toast({
        title: 'Update failed',
        description: error.message || 'Failed to validate the new auth token.',
        variant: 'destructive',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleToggleSignatureVerification = async (enabled: boolean) => {
    if (!integration) return;
    setVerifySignatures(enabled);
    const updatedData = { ...integration.connection_data, verify_signatures: enabled };
    await supabase.from('integrations' as any).update({ connection_data: updatedData }).eq('id', integration.id);
    toast({ title: enabled ? 'Signature verification enabled' : 'Signature verification disabled' });
  };

  const handleCopyWebhookUrl = () => {
    if (!webhookUrl) return;
    navigator.clipboard?.writeText(webhookUrl).catch(() => {});
    setWebhookCopied(true);
    setTimeout(() => setWebhookCopied(false), 2000);
  };

  const logo = getIntegrationIcon('Twilio');

  const capabilities = [
    {
      icon: <MessageSquare className="h-4 w-4 text-[#52c49d]" />,
      title: 'SMS Delivery',
      description: 'Send SMS messages from agentic flows to any phone number worldwide.',
    },
    {
      icon: <Globe className="h-4 w-4 text-[#52c49d]" />,
      title: 'WhatsApp Delivery',
      description: 'Deliver WhatsApp messages with rich text and media attachments.',
    },
    {
      icon: <Phone className="h-4 w-4 text-[#52c49d]" />,
      title: 'Media Attachments',
      description: 'Attach images and documents to outbound messages via MediaUrl.',
    },
    {
      icon: <BarChart3 className="h-4 w-4 text-[#52c49d]" />,
      title: 'Message Tracking',
      description: 'Track delivery status and message SIDs for audit trails.',
    },
    {
      icon: <CustomBoltIcon className="h-4 w-4" color="#52c49d" />,
      title: 'Inbound Triggers',
      description: 'Trigger agentic flows when SMS or WhatsApp messages are received.',
    },
  ];

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={logo ? <img src={logo} alt="Twilio" className="h-7 w-7 object-contain" /> : <MessageSquare className="h-7 w-7 text-[#c9201d]" />}
        name="Twilio"
        description="SMS and WhatsApp messaging for agentic alerts and delivery"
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
              <p className="text-sm font-medium mb-1">Account SID</p>
              <p className="text-xs text-muted-foreground mb-2">
                Find your Account SID at{' '}
                <a href="https://console.twilio.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  console.twilio.com
                </a>
                {' '}(starts with AC)
              </p>
              <Input
                type="text"
                value={accountSid}
                onChange={(e) => setAccountSid(e.target.value)}
                placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                className="font-mono text-sm"
              />
            </div>
            <div>
              <p className="text-sm font-medium mb-1">Auth Token</p>
              <p className="text-xs text-muted-foreground mb-2">
                Your primary Auth Token — kept encrypted at rest.
              </p>
              <Input
                type="password"
                value={authToken}
                onChange={(e) => setAuthToken(e.target.value)}
                placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                className="font-mono text-sm"
              />
            </div>
            <div>
              <p className="text-sm font-medium mb-1">From Number</p>
              <p className="text-xs text-muted-foreground mb-2">
                Your Twilio phone number (with country code). Used as the sender for SMS and WhatsApp.
              </p>
              <Input
                type="tel"
                value={fromNumber}
                onChange={(e) => setFromNumber(e.target.value)}
                placeholder="+447700900000"
                className="font-mono text-sm"
              />
            </div>
            <Button onClick={handleConnect} disabled={connecting || !accountSid.trim() || !authToken.trim()} className="w-full">
              {connecting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {connecting ? 'Validating...' : 'Connect Twilio'}
            </Button>
          </div>
        }
        additionalInfo={
          integration ? (
            <div className="space-y-4 mt-3">
              {integration.connection_data?.from_number && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Phone className="h-3.5 w-3.5" />
                  <span>From: <span className="font-mono font-medium text-foreground">{integration.connection_data.from_number}</span></span>
                </div>
              )}
              {integration.connection_data?.account_status && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className={`w-1.5 h-1.5 rounded-full ${integration.connection_data.account_status === 'active' ? 'bg-[#52c49d]' : 'bg-[#594CE8]'}`} />
                  <span>Account status: {integration.connection_data.account_status}</span>
                </div>
              )}

              {/* Webhook URL */}
              {webhookUrl && (
                <div className="border-t border-border/50 pt-4">
                  <p className="text-sm font-medium mb-1">Inbound Webhook URL</p>
                  <p className="text-xs text-muted-foreground mb-2">
                    Configure this URL in your Twilio Console under Phone Numbers &rarr; Configure &rarr; Messaging webhook.
                  </p>
                  <div className="flex gap-1.5">
                    <Input
                      readOnly
                      value={webhookUrl}
                      className="h-8 text-[10px] font-mono flex-1 bg-muted/30"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 shrink-0 gap-1.5"
                      onClick={handleCopyWebhookUrl}
                    >
                      {webhookCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {webhookCopied ? 'Copied' : 'Copy'}
                    </Button>
                  </div>
                </div>
              )}

              {/* Update auth token */}
              <div className="border-t border-border/50 pt-4">
                <p className="text-sm font-medium mb-1">Update Auth Token</p>
                <p className="text-xs text-muted-foreground mb-2">
                  If your token was regenerated, paste the new one here. No need to disconnect.
                </p>
                <div className="flex gap-2">
                  <Input
                    type="password"
                    value={updateToken}
                    onChange={(e) => setUpdateToken(e.target.value)}
                    placeholder="New auth token"
                    className="font-mono text-sm flex-1"
                  />
                  <Button
                    onClick={handleUpdateToken}
                    disabled={isUpdating || !updateToken.trim()}
                    size="sm"
                    className="gap-1.5 shrink-0"
                  >
                    {isUpdating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                    {isUpdating ? 'Updating...' : 'Update'}
                  </Button>
                </div>
              </div>

              {/* Webhook Security */}
              <div className="border-t border-border/50 pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium flex items-center gap-1.5">
                      <VeeShield className="h-3.5 w-3.5 text-muted-foreground" />
                      Webhook Signature Verification
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Validate the X-Twilio-Signature header on inbound messages to reject spoofed requests.
                    </p>
                  </div>
                  <Switch
                    checked={verifySignatures}
                    onCheckedChange={handleToggleSignatureVerification}
                  />
                </div>
              </div>
            </div>
          ) : null
        }
      />

      <IntegrationCapabilitiesCard capabilities={capabilities} />

      {integration && (
        <>
          <TwilioPhoneNumbers integrationId={integration.id} />

          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-muted-foreground">Messages</h3>
            <TwilioSendMessage
              integrationId={integration.id}
              onMessageSent={() => setMessageLogKey(k => k + 1)}
            />
          </div>
          <TwilioMessageLog key={messageLogKey} integrationId={integration.id} />
        </>
      )}
    </div>
  );
}
