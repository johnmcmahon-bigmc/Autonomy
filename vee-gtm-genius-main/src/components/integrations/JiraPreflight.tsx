import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { XCircle, Copy } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';

interface JiraPreflightProps {
  onStatusChange?: (ok: boolean, info?: {
    expectedRedirectUri: string;
    configuredRedirectUri?: string;
    clientIdPresent: boolean;
  }) => void;
}

export const JiraPreflight: React.FC<JiraPreflightProps> = ({ onStatusChange }) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [clientIdPresent, setClientIdPresent] = useState<boolean>(false);
  const [configuredRedirectUri, setConfiguredRedirectUri] = useState<string | undefined>(undefined);
  const [ranOnce, setRanOnce] = useState(false);
  const [hasInitialLoad, setHasInitialLoad] = useState(false);

  const expectedRedirectUri = useMemo(() => `https://yehjduqagfajkpawevta.supabase.co/functions/v1/jira-oauth`, []);

  const runPreflight = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('jira-config');
      if (error) throw error;

      const clientId = data?.client_id as string | undefined;
      const redirect = data?.redirect_uri as string | undefined;

      setClientIdPresent(!!clientId);
      setConfiguredRedirectUri(redirect);

      const ok = !!clientId && redirect === expectedRedirectUri;
      onStatusChange?.(ok, {
        expectedRedirectUri,
        configuredRedirectUri: redirect,
        clientIdPresent: !!clientId,
      });

      setRanOnce(true);

      // Only show toast if manually triggered
      if (hasInitialLoad) {
        toast({
          title: ok ? 'Preflight passed' : 'Preflight check',
          description: ok
            ? 'Client ID and redirect URI are correctly configured.'
            : 'Review the values below and update your Atlassian app if needed.',
        });
      }
    } catch (e: any) {
      onStatusChange?.(false, {
        expectedRedirectUri,
        configuredRedirectUri: undefined,
        clientIdPresent: false,
      });
      // Only show toast if manually triggered
      if (hasInitialLoad) {
        toast({
          title: 'Preflight failed',
          description: e?.message || 'Could not load Jira config from backend',
          variant: 'destructive',
        });
      }
    } finally {
      setLoading(false);
    }
  }, [expectedRedirectUri, onStatusChange, toast]);

  // Remove auto-run to prevent constant execution

  const copy = async (text?: string) => {
    if (!text) return;
    await navigator.clipboard.writeText(text);
    toast({ title: 'Copied', description: 'Value copied to clipboard' });
  };

  const redirectMatches = configuredRedirectUri === expectedRedirectUri;
  const overallOk = clientIdPresent && redirectMatches;

  return (
    <div className="rounded-ds-8 border p-3 space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {overallOk ? (
            <VeeCircleCheck className="h-4 w-4 text-[#52c49d]" />
          ) : (
            <XCircle className="h-4 w-4 text-[#594CE8]" />
          )}
          <p className="text-sm">Jira Preflight</p>
        </div>
        <Button 
          size="sm" 
          variant="outline" 
          onClick={() => {
            setHasInitialLoad(true);
            runPreflight();
          }} 
          disabled={loading}
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Run Preflight'}
        </Button>
      </div>

      <div className="grid gap-2 text-sm">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-medium">Expected Redirect URI</p>
            <p className="text-muted-foreground break-all">{expectedRedirectUri}</p>
          </div>
          <Button size="icon" variant="ghost" onClick={() => copy(expectedRedirectUri)} aria-label="Copy expected redirect URI">
            <Copy className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-medium">Configured Redirect URI</p>
            <p className="text-muted-foreground break-all">
              {configuredRedirectUri ?? (ranOnce ? 'Unavailable' : '...')}
            </p>
          </div>
          <Button size="icon" variant="ghost" onClick={() => copy(configuredRedirectUri)} aria-label="Copy configured redirect URI" disabled={!configuredRedirectUri}>
            <Copy className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-medium">Client ID</p>
            <p className="text-muted-foreground">{clientIdPresent ? 'Present' : 'Missing'}</p>
          </div>
          {/* We deliberately do not show the client id value here for security reasons */}
        </div>
      </div>

      {!overallOk && (
        <p className="text-xs text-muted-foreground">
          If these don’t match, update the callback URL in your Atlassian developer app to exactly match the Expected Redirect URI above.
        </p>
      )}
    </div>
  );
};