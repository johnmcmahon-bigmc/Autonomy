import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';

/**
 * Real per-organisation credential management for Public Sector connectors
 * (GOV.UK Notify, GOV.UK Pay) — see
 * supabase/migrations/20260719170000_public_sector_integrations.sql and the
 * govuk-notify-connect / govuk-pay-connect edge functions. Mirrors the
 * GTM-side Twilio/SendGrid `/integrations` connect-flow pattern: validate
 * against the real API in the edge function, store the encrypted
 * credential server-side, and only ever surface connection *status* here,
 * never the raw credential value.
 */

export type PublicSectorIntegrationType = 'govuk_notify' | 'govuk_pay';

export interface PublicSectorIntegrationRow {
  id: string;
  organization_id: string;
  integration_type: PublicSectorIntegrationType;
  account_name: string | null;
  status: 'connected' | 'error';
  last_validated_at: string | null;
  connected_by: string | null;
  created_at: string;
  updated_at: string;
}

/** All connected Public Sector integrations for the current organisation. */
export function usePublicSectorIntegrations() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const orgId = workspace?.organization_id;

  return useQuery({
    queryKey: ['public-sector-integrations', orgId],
    queryFn: async (): Promise<PublicSectorIntegrationRow[]> => {
      if (!userId) throw new Error('User not authenticated');
      if (!orgId) throw new Error('Organization context not available');

      await ensureRLSContext(userId);

      // SECURITY DEFINER RPC — avoids the RLS-GUC race that made a genuinely
      // connected integration render as "Not connected" on first load.
      const { data, error } = await (supabase as any).rpc('list_public_sector_integrations', {
        p_organization_id: orgId,
        p_user_id: userId,
      });

      if (error) {
        console.error('Error fetching public sector integrations:', error);
        throw error;
      }
      return (data ?? []) as unknown as PublicSectorIntegrationRow[];
    },
    enabled: !!userId && !!orgId,
  });
}

/** Connection status for a single connector, derived from the list above. */
export function usePublicSectorIntegration(integrationType: PublicSectorIntegrationType) {
  const query = usePublicSectorIntegrations();
  const integration = (query.data ?? []).find((i) => i.integration_type === integrationType) ?? null;
  return { ...query, integration };
}

/**
 * Edge-function errors arrive as a FunctionsHttpError whose message is the
 * unhelpful "Failed to send a request to the Edge Function" / "non-2xx status
 * code". The real reason is in the response body, so read it and surface it —
 * that's the difference between "function unavailable" and "Notify rejected
 * the key" in the UI.
 */
async function edgeError(error: unknown, data: unknown): Promise<Error | null> {
  if (error) {
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.clone === 'function') {
      try {
        const text = await ctx.clone().text();
        if (text) {
          try {
            const body = JSON.parse(text) as { error?: string; message?: string; details?: string; stage?: string };
            const message = [body.error || body.message, body.details].filter(Boolean).join(' · ');
            if (message) return new Error(message);
          } catch {
            return new Error(text);
          }
        }
      } catch {
        /* response body already consumed or unavailable — fall through */
      }
    }
    const message = error instanceof Error ? error.message : String(error);
    if (/non-2xx status code/i.test(message)) {
      return new Error('The connector returned an error but the response details were unavailable. Please try again; if it repeats, check the edge function logs for govuk-notify-connect.');
    }
    if (/Failed to send a request|Failed to fetch|NetworkError/i.test(message)) {
      return new Error('The GOV.UK connector service could not be reached (function unavailable or blocked). Try again shortly.');
    }
    return new Error(message);
  }
  const err = (data as { error?: string } | null)?.error;
  return err ? new Error(err) : null;
}

export interface GovUkNotifyTemplate {
  id: string;
  name: string;
  type: string;
}

export interface GovUkNotifyConnectResult {
  success: true;
  integration_id?: string;
  account_name?: string;
  service_id?: string;
  validated_at?: string;
  templates?: GovUkNotifyTemplate[];
}

export function useConnectGovUkNotify() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (apiKey: string): Promise<GovUkNotifyConnectResult> => {
      if (!userId) throw new Error('User not authenticated');
      if (!workspace?.organization_id) throw new Error('Organization context not available');

      const { data, error } = await supabase.functions.invoke('govuk-notify-connect', {
        body: {
          organization_id: workspace.organization_id,
          api_key: apiKey,
          user_id: userId,
        },
      });

      const failure = await edgeError(error, data);
      if (failure) throw failure;
      return data as GovUkNotifyConnectResult;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['public-sector-integrations'] }),
  });
}

/** Validates a GOV.UK Notify key (or the stored one) without storing or sending anything. */
export function useTestGovUkNotify() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();

  return useMutation({
    mutationFn: async (apiKey: string): Promise<GovUkNotifyConnectResult> => {
      if (!workspace?.organization_id) throw new Error('Organization context not available');

      const { data, error } = await supabase.functions.invoke('govuk-notify-connect', {
        body: {
          organization_id: workspace.organization_id,
          api_key: apiKey,
          user_id: userId,
          mode: 'test',
        },
      });

      const failure = await edgeError(error, data);
      if (failure) throw failure;
      return data as GovUkNotifyConnectResult;
    },
  });
}

/** Sends a real test email through the organisation's connected Notify credential. */
export function useSendGovUkNotifyTestEmail() {
  const { workspace } = useAppBootstrap();

  return useMutation({
    mutationFn: async ({ templateId, emailAddress }: { templateId: string; emailAddress: string }) => {
      if (!workspace?.organization_id) throw new Error('Organization context not available');

      const { data, error } = await supabase.functions.invoke('govuk-notify-send', {
        body: {
          channel: 'email',
          template_id: templateId,
          email_address: emailAddress,
          organization_id: workspace.organization_id,
          reference: `connection-test-${Date.now()}`,
        },
      });

      const failure = await edgeError(error, data);
      if (failure) throw failure;
      return data as { id: string };
    },
  });
}


export function useConnectGovUkPay() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ apiKey, webhookSecret }: { apiKey: string; webhookSecret?: string }) => {
      if (!userId) throw new Error('User not authenticated');
      if (!workspace?.organization_id) throw new Error('Organization context not available');

      const { data, error } = await supabase.functions.invoke('govuk-pay-connect', {
        body: {
          organization_id: workspace.organization_id,
          api_key: apiKey,
          webhook_secret: webhookSecret,
          user_id: userId,
        },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data as { success: true; integration_id: string; webhook_url: string };
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['public-sector-integrations'] }),
  });
}

/**
 * Disconnect happens via a direct RLS DELETE (cascades to the encrypted
 * secret row) rather than an edge function — see the migration's
 * psi_anon_delete policy comment: there's nothing privileged about removing
 * a connection, only about creating/validating one.
 */
export function useDisconnectPublicSectorIntegration() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (integrationId: string) => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);

      const { error } = await supabase
        .from('public_sector_integrations' as any)
        .delete()
        .eq('id', integrationId);

      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['public-sector-integrations'] }),
  });
}
