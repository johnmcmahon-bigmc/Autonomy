import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useAuth } from '@/contexts/AuthContext';
import { useAuth as useClerkAuth } from '@clerk/clerk-react';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import type { StarDefinition, StarDirection, StarTriggerType, StarAutonomyLevel, ActionChainStep } from '@/types/stars';

/**
 * RBAC Phase C — canvas tier validation.
 *
 * Pre-flight `validate_star_canvas` before save so the user gets a clean toast
 * pointing at the offending node rather than the server-side
 * `NODE_TIER_DENIED: {...}` raise. Server still revalidates as the canonical
 * boundary.
 */
interface TierViolation {
  node_id?: string;
  node_type?: string;
  node_key?: string;
  tier?: string;
  required_permission?: string;
}

async function validateCanvasTiers(
  userId: string,
  orgId: string,
  canvasData: unknown,
): Promise<{ ok: boolean; violations: TierViolation[] }> {
  const { data, error } = await (supabase as any).rpc('validate_star_canvas', {
    p_user_id: userId,
    p_organization_id: orgId,
    p_canvas_data: canvasData,
  });
  if (error) {
    // Validator missing (e.g. migration not yet deployed) or transient RPC
    // failure — don't block saves, let server-side validation be the guard.
    console.warn('[validate_star_canvas] skipped:', error.message);
    return { ok: true, violations: [] };
  }
  const payload = (data ?? {}) as { ok?: boolean; violations?: TierViolation[] };
  return { ok: payload.ok !== false, violations: payload.violations ?? [] };
}

function formatTierViolation(v: TierViolation): string {
  const label = v.node_key || v.node_type || 'node';
  const tier = v.tier ? ` (${v.tier})` : '';
  return `${label}${tier}`;
}

export function useStarDefinitions() {
  const { user } = useAuth();
  const { getToken } = useClerkAuth();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();
  const orgId = workspace?.organization_id;

  const query = useQuery({
    queryKey: ['star-definitions', orgId],
    enabled: !!user?.id && !!orgId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_star_definitions_for_org' as any, {
        p_user_id: user!.id,
        p_org_id: orgId!,
      });
      if (error) throw error;
      return (data ?? []) as unknown as StarDefinition[];
    },
  });

  const createStar = useMutation({
    mutationFn: async (input: {
      name: string;
      description?: string;
      direction: StarDirection;
      trigger_type: StarTriggerType;
      trigger_config?: Record<string, unknown>;
      context_scope?: string[];
      action_chain?: ActionChainStep[];
      autonomy_level: StarAutonomyLevel;
      delivery_channels?: string[];
      product_id?: string | null;
      // Raw React Flow graph. When provided, this becomes the source of
      // truth for the canvas on reload — `StarCanvasBuilder` reads
      // `star.canvas_data.nodes` ahead of falling back to `starToFlow`,
      // so node types that have no representation in `action_chain`
      // (loopNode, systemUpdateNode, …) and per-source metadata that
      // `flowToStar` discards (e.g. Linear vs the bare object name
      // "projects") survive the save → reload round-trip.
      canvas_data?: { nodes: unknown[]; edges: unknown[] } | null;
    }) => {
      // Re-establish RLS context immediately before the write — connection
      // pooling can drop the session variable set at bootstrap time.
      await ensureRLSContext(user?.id);

      // Phase C: validate node-tier entitlements client-side before hitting
      // the create RPC. The server re-validates via `validate_star_canvas`.
      // Prefer the full canvas_data graph when present; fall back to
      // action_chain so existing callers without a canvas keep validating.
      if (input.canvas_data && Array.isArray(input.canvas_data.nodes) && input.canvas_data.nodes.length > 0) {
        const result = await validateCanvasTiers(user!.id, orgId!, input.canvas_data);
        if (!result.ok) {
          const list = result.violations.map(formatTierViolation).join(', ');
          const message = `Your role can't execute: ${list}. Ask a Workspace Admin to upgrade your access.`;
          toast.error(message);
          throw new Error(message);
        }
      } else if (input.action_chain && input.action_chain.length > 0) {
        const result = await validateCanvasTiers(user!.id, orgId!, { nodes: input.action_chain });
        if (!result.ok) {
          const list = result.violations.map(formatTierViolation).join(', ');
          const message = `Your role can't execute: ${list}. Ask a Workspace Admin to upgrade your access.`;
          toast.error(message);
          throw new Error(message);
        }
      }

      const { data, error } = await supabase.rpc('create_star_definition', {
        p_user_id: user!.id,
        p_organization_id: orgId!,
        p_name: input.name,
        p_description: input.description ?? null,
        p_direction: input.direction,
        p_trigger_type: input.trigger_type,
        p_trigger_config: input.trigger_config ?? {},
        p_context_scope: input.context_scope ?? [],
        p_action_chain: input.action_chain ?? [],
        p_autonomy_level: input.autonomy_level,
        p_delivery_channels: input.delivery_channels ?? [],
        p_product_id: input.product_id ?? null,
        ...(input.canvas_data !== undefined && { p_canvas_data: input.canvas_data }),
      } as any);
      if (error) throw error;
      return data as unknown as StarDefinition;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['star-definitions'] }),
  });

  const toggleEnabled = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      const { error } = await supabase.rpc('update_star_definition' as any, {
        p_user_id: user!.id,
        p_id: id,
        p_enabled: enabled,
      });
      if (error) throw error;
    },
    onMutate: async ({ id, enabled }) => {
      await queryClient.cancelQueries({ queryKey: ['star-definitions'] });
      const previous = queryClient.getQueryData<StarDefinition[]>(['star-definitions', orgId]);
      queryClient.setQueryData<StarDefinition[]>(['star-definitions', orgId], old =>
        old?.map(s => s.id === id ? { ...s, enabled } : s) ?? []
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['star-definitions', orgId], context.previous);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['star-definitions'] }),
  });

  const deleteStar = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('delete_star_definition' as any, {
        p_user_id: user!.id,
        p_id: id,
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['star-definitions'] }),
  });

  const updateStar = useMutation({
    mutationFn: async ({ id, ...fields }: Partial<StarDefinition> & { id: string }) => {
      // Phase C: pre-save canvas validation. Only runs when the caller is
      // actually changing canvas_data (the canvas builder always sends it;
      // shallow field edits don't).
      const canvasData = (fields as any).canvas_data;
      if (canvasData !== undefined && canvasData !== null) {
        const result = await validateCanvasTiers(user!.id, orgId!, canvasData);
        if (!result.ok) {
          const list = result.violations.map(formatTierViolation).join(', ');
          const message = `Your role can't execute: ${list}. Ask a Workspace Admin to upgrade your access.`;
          toast.error(message);
          throw new Error(message);
        }
      }

      const { error } = await supabase.rpc('update_star_definition' as any, {
        p_user_id: user!.id,
        p_id: id,
        ...(fields.name !== undefined             && { p_name: fields.name }),
        ...(fields.description !== undefined      && { p_description: fields.description }),
        ...(fields.enabled !== undefined          && { p_enabled: fields.enabled }),
        ...(fields.direction !== undefined        && { p_direction: fields.direction }),
        ...(fields.trigger_type !== undefined     && { p_trigger_type: fields.trigger_type }),
        ...(fields.trigger_config !== undefined   && { p_trigger_config: fields.trigger_config }),
        ...(fields.context_scope !== undefined    && { p_context_scope: fields.context_scope }),
        ...(fields.action_chain !== undefined     && { p_action_chain: fields.action_chain }),
        ...(fields.autonomy_level !== undefined   && { p_autonomy_level: fields.autonomy_level }),
        ...(fields.delivery_channels !== undefined && { p_delivery_channels: fields.delivery_channels }),
        ...((fields as any).canvas_data !== undefined    && { p_canvas_data: (fields as any).canvas_data }),
        ...((fields as any).brand_voice_uk !== undefined && { p_brand_voice_uk: (fields as any).brand_voice_uk }),
        ...((fields as any).cover_image_url !== undefined && { p_cover_image_url: (fields as any).cover_image_url ?? '' }),
      });
      if (error) throw error;
    },
    // Optimistically update the cache so the card grid reflects changes immediately
    // when the user presses Back before the refetch completes.
    onMutate: async ({ id, ...fields }) => {
      await queryClient.cancelQueries({ queryKey: ['star-definitions'] });
      const previous = queryClient.getQueryData<StarDefinition[]>(['star-definitions', orgId]);
      queryClient.setQueryData<StarDefinition[]>(['star-definitions', orgId], old =>
        old?.map(s => s.id === id ? { ...s, ...fields } : s) ?? []
      );
      return { previous };
    },
    onError: (_err, _vars, context: any) => {
      if (context?.previous) {
        queryClient.setQueryData(['star-definitions', orgId], context.previous);
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['star-definitions'] }),
  });

  const executeStar = useMutation({
    mutationFn: async (starId: string) => {
      const SUPABASE_URL = "https://yehjduqagfajkpawevta.supabase.co";
      const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InllaGpkdXFhZ2ZhamtwYXdldnRhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTI3ODE2MTEsImV4cCI6MjA2ODM1NzYxMX0.ItK14zhD1RhYz4LUWf3Igr7bCwgy6pY0eCyybIv4yvQ";
      const clerkToken = await getToken();
      const response = await fetch(`${SUPABASE_URL}/functions/v1/star-executor`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': SUPABASE_ANON_KEY,
          'Authorization': `Bearer ${clerkToken ?? SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ star_id: starId, user_id: user!.id }),
      });
      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`star-executor failed (${response.status}): ${errText}`);
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['star-executions'] });
    },
  });

  return {
    stars: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    createStar,
    updateStar,
    toggleEnabled,
    deleteStar,
    executeStar,
  };
}
