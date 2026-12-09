
import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Video, Globe } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { VeeLayers } from '@/components/icons/VeeIcons';
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { useToast } from '@/hooks/use-toast';
import { useUser } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { IntegrationPageHeader, IntegrationConnectionCard, IntegrationCapabilitiesCard, IntegrationSettingsCard } from './shared';

interface HeyGenIntegrationProps {
  organizationId: string;
  productId?: string;
  onSaved?: () => void;
}

export function HeyGenIntegration({ organizationId, productId, onSaved }: HeyGenIntegrationProps) {
  const [testing, setTesting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [defaultAvatar, setDefaultAvatar] = useState('');
  const [defaultLocale, setDefaultLocale] = useState('en-GB');
  const [avatars, setAvatars] = useState<Array<{ id: string; name: string; thumbnailUrl?: string }>>([]);
  const [allowedAvatarIds, setAllowedAvatarIds] = useState<string[]>([]);
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [visibleCount, setVisibleCount] = useState(100);
  const { toast } = useToast();
  const { user } = useUser();

  const loadOrgSettings = async () => {
    if (!user?.id) return;
    try {
      // Use RPC so user_id is passed directly — avoids connection-pool RLS issue
      const { data, error } = await supabase
        .rpc('get_heygen_org_settings' as any, {
          p_user_id:         user.id,
          p_organization_id: organizationId,
        });

      const row = Array.isArray(data) ? data[0] : data;
      if (row && !error) {
        setAllowedAvatarIds(row.allowed_avatar_ids || []);
        setDefaultAvatar(row.default_avatar_id || '');
        setDefaultLocale(row.default_locale || 'en-GB');
        // Settings exist → user previously connected; show Connected immediately
        // rather than waiting for the live API test to complete.
        setIsConnected(true);
      }
    } catch (error) {
      console.error('Error loading org settings:', error);
    }
  };

  const testConnection = async () => {
    setTesting(true);
    try {
      // Test the connection by trying to fetch all avatars (unfiltered)
      const { data, error } = await supabase.functions.invoke('heygen-avatars', {
        body: { unfiltered: true }
      });

      if (error) {
        console.error('Supabase function error:', error);
        const msg = (error as any)?.message || '';
        const isDeployError = msg.includes('Failed to send') || msg.includes('FunctionsFetchError') || msg.includes('Edge Function') || msg.includes('non-2xx');
        toast({
          title: "Connection failed",
          description: isDeployError
            ? 'HeyGen edge function not reachable. Ensure the HEYGEN_API_KEY secret is configured in Supabase.'
            : msg || 'Connection failed',
          variant: "destructive",
        });
        return;
      }

      if (data?.error) {
        console.error('HeyGen function returned error:', data.error);
        setIsConnected(false);

        toast({
          title: "HeyGen API Error",
          description: data.error,
          variant: "destructive",
        });
        return;
      }

      if (data?.avatars && data.avatars.length > 0) {
        setAvatars(data.avatars);
        setIsConnected(true);
        toast({
          title: "Connection successful",
          description: `Connected successfully! Found ${data.avatars.length} avatar(s).`,
        });
      } else {
        setIsConnected(false);
        toast({
          title: "No avatars found",
          description: "Connected to HeyGen but no avatars are available in your account.",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      console.error('HeyGen connection test failed:', error);
      setIsConnected(false);
      toast({
        title: "Connection failed",
        description: `Unexpected error: ${error.message || 'Unknown error occurred'}`,
        variant: "destructive",
      });
    } finally {
      setTesting(false);
    }
  };

  const saveSettings = async () => {
    if (!user?.id) {
      toast({
        title: "Authentication error",
        description: "User not authenticated.",
        variant: "destructive",
      });
      return;
    }

    setLoadingSettings(true);
    try {
      const { data, error } = await supabase.rpc('upsert_heygen_org_settings' as any, {
        p_user_id:            user.id,
        p_organization_id:    organizationId,
        p_allowed_avatar_ids: allowedAvatarIds,
        p_default_avatar_id:  defaultAvatar || null,
        p_default_locale:     defaultLocale,
        p_product_id:         productId || null,
      });

      if (error) {
        console.error('Error saving settings:', error);
        toast({
          title: "Save failed",
          description: "Failed to save organization settings.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Settings saved",
        description: "HeyGen organization settings have been saved.",
      });

      onSaved?.();
    } catch (error) {
      console.error('Error saving settings:', error);
      toast({
        title: "Save failed",
        description: "Failed to save organization settings.",
        variant: "destructive",
      });
    } finally {
      setLoadingSettings(false);
    }
  };

  const toggleAvatarSelection = (avatarId: string) => {
    setAllowedAvatarIds(prev =>
      prev.includes(avatarId)
        ? prev.filter(id => id !== avatarId)
        : [...prev, avatarId]
    );
  };

  const filteredAvatars = avatars.filter(avatar =>
    avatar.name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const visibleAvatars = filteredAvatars.slice(0, visibleCount);
  const allowedAvatars = avatars.filter(avatar => allowedAvatarIds.includes(avatar.id));

  useEffect(() => {
    loadOrgSettings();
  }, [organizationId]);

  const capabilities = [
    { icon: <Video className="h-4 w-4 text-[#594CE8]" />, title: 'Avatar videos', description: 'Generate professional talking-head videos with selected avatars.' },
    { icon: <Globe className="h-4 w-4 text-[#594CE8]" />, title: 'Voice localisation', description: 'Synthesise speech in your preferred language and accent.' },
    { icon: <VeeLayers className="h-4 w-4 text-[#594CE8]" />, title: 'Launch enablement', description: 'Auto-generate video assets for product launches and releases.' },
    { icon: <CustomBoltIcon className="h-4 w-4" color="#594CE8" />, title: 'STAR automation', description: 'Trigger video creation as a step in STAR agent workflows.' },
  ];

  return (
    <div className="space-y-6">
      <IntegrationPageHeader
        logo={<img src="/lovable-uploads/HeyGen-logo-purple.png" alt="HeyGen" className="h-8 w-8 object-contain" />}
        name="HeyGen"
        description="Create avatar videos for launch enablement, release updates, and explainers."
        isConnected={isConnected}
        isLoading={testing && !isConnected}
      />
      <IntegrationConnectionCard
        isConnected={isConnected}
        accountName={isConnected ? 'HeyGen API' : undefined}
        connectContent={
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">HeyGen API key is managed securely via Supabase secrets.</p>
            <Button onClick={testConnection} disabled={testing} variant="outline" className="gap-2">
              {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Test Connection
            </Button>
            <div className="text-xs text-muted-foreground bg-muted/40 rounded-ds-8 p-3">
              <p className="font-medium mb-1">Getting your HeyGen API Key:</p>
              <ol className="list-decimal list-inside space-y-1">
                <li>Sign up at <a href="https://heygen.com" target="_blank" rel="noopener noreferrer" className="text-[#0D4BA8] hover:underline">heygen.com</a></li>
                <li>Go to your account settings</li>
                <li>Navigate to API Keys section</li>
                <li>Generate a new API key</li>
              </ol>
            </div>
          </div>
        }
      />
      <IntegrationCapabilitiesCard capabilities={capabilities} />
      {isConnected && (
        <IntegrationSettingsCard title="Avatar & voice settings">
          <div className="space-y-6">
            {/* Avatar Selection */}
            {avatars.length > 0 && (
              <div className="space-y-3">
                <div>
                  <Label>Allowed Avatars for Organisation</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Select which avatars your organisation can use for video generation
                  </p>
                </div>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search avatars..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-64 overflow-y-auto border rounded p-3">
                  {visibleAvatars.map((avatar) => (
                    <div
                      key={avatar.id}
                      className={`flex items-center space-x-2 p-2 rounded border cursor-pointer transition-colors ${
                        allowedAvatarIds.includes(avatar.id)
                          ? 'bg-primary/10 border-primary'
                          : 'border-border hover:bg-muted'
                      }`}
                      onClick={() => toggleAvatarSelection(avatar.id)}
                    >
                      <input
                        type="checkbox"
                        checked={allowedAvatarIds.includes(avatar.id)}
                        readOnly
                        className="rounded pointer-events-none"
                      />
                      {avatar.thumbnailUrl && (
                        <img
                          src={avatar.thumbnailUrl}
                          alt={avatar.name}
                          className="w-8 h-8 rounded object-cover"
                        />
                      )}
                      <span className="text-sm">{avatar.name}</span>
                    </div>
                  ))}
                </div>
                {filteredAvatars.length > visibleCount && (
                  <Button
                    variant="outline"
                    onClick={() => setVisibleCount(prev => prev + 100)}
                    className="w-full"
                  >
                    Load more avatars ({visibleCount} of {filteredAvatars.length} shown)
                  </Button>
                )}
                <p className="text-xs text-muted-foreground">
                  Selected: {allowedAvatarIds.length} / {avatars.length} avatars
                  {searchTerm && ` • Showing ${filteredAvatars.length} matching "${searchTerm}"`}
                </p>
              </div>
            )}

            {/* Default Avatar */}
            {allowedAvatars.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="defaultAvatar">Default Avatar (optional)</Label>
                <Select value={defaultAvatar} onValueChange={setDefaultAvatar}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a default avatar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {allowedAvatars.map((avatar) => (
                      <SelectItem key={avatar.id} value={avatar.id}>
                        {avatar.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Default Voice Locale */}
            <div className="space-y-2">
              <Label htmlFor="defaultLocale">Default Voice Locale</Label>
              <Select value={defaultLocale} onValueChange={setDefaultLocale}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en-GB">English (UK)</SelectItem>
                  <SelectItem value="en-US">English (US)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Save Button */}
            <div className="flex justify-end">
              <Button
                onClick={saveSettings}
                disabled={!isConnected || loadingSettings}
              >
                {loadingSettings ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Saving...
                  </>
                ) : 'Save'}
              </Button>
            </div>
          </div>
        </IntegrationSettingsCard>
      )}
    </div>
  );
}
