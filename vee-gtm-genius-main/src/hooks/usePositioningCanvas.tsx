import { useState, useEffect, useCallback } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { ensureRLSContext } from '@/lib/supabaseRLS';

export interface PositioningCanvasData {
  id: string;
  product_id: string;
  anchors: {
    primary: {
      category: string;
      use_case: string;
      alternative: string;
    };
    secondary: {
      company: string;
      persona: string;
    };
  };
  problem: {
    summary: string;
    sub_problems: Array<{
      id: string;
      text: string;
      evidence_links?: string[];
    }>;
  };
  arguments: Array<{
    id: string;
    label?: string;
    sub_problem_ref: string;
    pillar: string;
    capabilities: string[];
    features: string[];
    benefits: Array<{
      text: string;
      proofs?: Array<{
        id: string;
        type: 'metric' | 'quote' | 'logo' | 'case_study' | 'clip' | 'screenshot' | 'link';
        title: string;
        value?: string;
        source_ref: string;
        notes?: string;
      }>;
    }>;
  }>;
  differentiation_summary: string;
  narratives?: {
    one_liner?: string;
    elevator_pitch?: string;
    long_form?: string;
    last_generated_at?: string;
    generation_sources?: string[];
  };
  meta: {
    status: 'draft' | 'active' | 'archived';
    version: number;
    created_at: string;
    updated_at: string;
    created_by: string;
    updated_by: string;
    tags?: string[];
  };
}

interface PositioningCanvasBundle {
  canvas: PositioningCanvasData | null;
  versions: any[];
  isLocked: boolean;
  lockedBy: string | null;
}

export const positioningCanvasQueryKey = (productId: string | null) =>
  ['positioning-canvas', productId] as const;

export async function fetchPositioningCanvasBundle(
  productId: string,
  userId: string,
): Promise<PositioningCanvasBundle> {
  const contextSet = await ensureRLSContext(userId);
  if (!contextSet) throw new Error('Failed to establish database connection');

  const [activeRes, versionsRes, lockRes] = await Promise.all([
    supabase
      .rpc('get_active_positioning_canvas', { p_user_id: userId, p_product_id: productId })
      .single(),
    supabase
      .from('positioning_canvas_versions')
      .select('*')
      .eq('product_id', productId)
      .order('version', { ascending: false }),
    supabase
      .from('positioning_canvas_locks')
      .select('*')
      .eq('product_id', productId)
      .gte('expires_at', new Date().toISOString())
      .single(),
  ]);

  if (activeRes.error && activeRes.error.code !== 'PGRST116') throw activeRes.error;
  if (versionsRes.error) throw versionsRes.error;
  if (lockRes.error && lockRes.error.code !== 'PGRST116') throw lockRes.error;

  const activeCanvas = activeRes.data as any;
  const canvas: PositioningCanvasData | null = activeCanvas
    ? {
        ...((activeCanvas.data as unknown) as PositioningCanvasData),
        id: activeCanvas.id,
        product_id: activeCanvas.product_id,
        meta: {
          status: activeCanvas.status,
          version: activeCanvas.version,
          created_at: activeCanvas.created_at,
          updated_at: activeCanvas.updated_at,
          created_by: activeCanvas.created_by,
          updated_by: activeCanvas.updated_by,
          tags: [],
        },
      }
    : null;

  const lockData = lockRes.data as any;
  return {
    canvas,
    versions: (versionsRes.data ?? []) as any[],
    isLocked: !!lockData && lockData.locked_by !== userId,
    lockedBy: lockData ? lockData.locked_by : null,
  };
}

/** Eager prefetch — call from a parent layout to fill the cache before the
 *  user clicks into Positioning. Skips network if data is already cached. */
export async function prefetchPositioningCanvas(
  queryClient: QueryClient,
  productId: string,
  userId: string,
): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: positioningCanvasQueryKey(productId),
    queryFn: () => fetchPositioningCanvasBundle(productId, userId),
    staleTime: 30_000,
  });
}

export function usePositioningCanvas(productId: string | null) {
  const queryClient = useQueryClient();
  const cached = productId
    ? queryClient.getQueryData<PositioningCanvasBundle>(positioningCanvasQueryKey(productId))
    : undefined;

  const [canvas, setCanvas] = useState<PositioningCanvasData | null>(cached?.canvas ?? null);
  const [versions, setVersions] = useState<any[]>(cached?.versions ?? []);
  const [isLocked, setIsLocked] = useState(cached?.isLocked ?? false);
  const [lockedBy, setLockedBy] = useState<string | null>(cached?.lockedBy ?? null);
  const [loading, setLoading] = useState(!cached);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { user } = useAuth();
  const { toast } = useToast();

  // Keep the QueryClient cache in sync with this instance's state so other
  // pillar pages and the parent layout's prefetcher see consistent data.
  const updateCache = useCallback(
    (next: Partial<PositioningCanvasBundle>) => {
      if (!productId) return;
      queryClient.setQueryData<PositioningCanvasBundle>(
        positioningCanvasQueryKey(productId),
        (prev) => ({
          canvas: next.canvas !== undefined ? next.canvas : prev?.canvas ?? null,
          versions: next.versions !== undefined ? next.versions : prev?.versions ?? [],
          isLocked: next.isLocked !== undefined ? next.isLocked : prev?.isLocked ?? false,
          lockedBy: next.lockedBy !== undefined ? next.lockedBy : prev?.lockedBy ?? null,
        }),
      );
    },
    [productId, queryClient],
  );

  const fetchCanvas = useCallback(async () => {
    if (!productId || !user?.id) {
      setLoading(false);
      return;
    }

    // Don't show a spinner when we already have cached data — fetch quietly
    // in the background and let the UI update when it arrives. This is what
    // makes tab switches feel instant.
    if (!cached) setLoading(true);
    setError(null);

    try {
      const bundle = await fetchPositioningCanvasBundle(productId, user.id);
      setCanvas(bundle.canvas);
      setVersions(bundle.versions);
      setIsLocked(bundle.isLocked);
      setLockedBy(bundle.lockedBy);
      updateCache(bundle);
    } catch (error: any) {
      console.error('Error fetching canvas:', error);
      setError(error.message || 'Failed to fetch positioning canvas');
      toast({
        title: "Error loading canvas",
        description: error.message || "Failed to fetch positioning canvas. Please refresh the page.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [productId, user?.id, cached, updateCache, toast]);

  const saveCanvas = useCallback(async (canvasData: Partial<PositioningCanvasData>) => {
    if (!productId || !user?.id) return false;

    setSaving(true);
    try {
      const contextSet = await ensureRLSContext(user.id);
      if (!contextSet) {
        throw new Error('Failed to establish database connection');
      }

      const version = canvas?.meta.version || 1;
      const canvasPayload = {
        product_id: productId,
        version: version,
        status: 'draft' as const,
        data: canvasData as any,
        updated_by: user.id,
        ...(canvas?.id ? {} : { created_by: user.id })
      };

      const { data, error } = canvas?.id 
        ? await supabase
            .from('positioning_canvas_versions')
            .update(canvasPayload)
            .eq('id', canvas.id)
            .select()
            .single()
        : await supabase
            .from('positioning_canvas_versions')
            .insert(canvasPayload)
            .select()
            .single();

      if (error) throw error;

      // Log to history
      await supabase
        .from('positioning_canvas_history')
        .insert({
          canvas_id: data.id,
          product_id: productId,
          version: data.version,
          user_id: user.id,
          action: 'save',
          new_value: canvasData
        });

        setCanvas({
          ...(canvasData as PositioningCanvasData),
          id: data.id,
          product_id: data.product_id,
          meta: {
            status: data.status,
            version: data.version,
            created_at: data.created_at,
            updated_at: data.updated_at,
            created_by: data.created_by,
            updated_by: data.updated_by,
            tags: []
          }
        });

      toast({
        title: "Canvas saved",
        description: "Your positioning canvas has been saved successfully.",
      });

      return true;
    } catch (error: any) {
      console.error('Error saving canvas:', error);
      toast({
        title: "Error saving canvas",
        description: error.message || "Failed to save positioning canvas.",
        variant: "destructive",
      });
      return false;
    } finally {
      setSaving(false);
    }
  }, [productId, user?.id, canvas, toast]);

  const createSnapshot = useCallback(async (name: string, description?: string) => {
    if (!productId || !user?.id || !canvas) return false;

    try {
      const contextSet = await ensureRLSContext(user.id);
      if (!contextSet) {
        throw new Error('Failed to establish database connection');
      }

      const newVersion = Math.max(...versions.map(v => v.version), 0) + 1;
      
      const { data, error } = await supabase
        .from('positioning_canvas_versions')
        .insert({
          product_id: productId,
          version: newVersion,
          name,
          description,
          status: 'draft',
          data: canvas as any,
          created_by: user.id,
          updated_by: user.id
        })
        .select()
        .single();

      if (error) throw error;

      // Log to history
      await supabase
        .from('positioning_canvas_history')
        .insert({
          canvas_id: data.id,
          product_id: productId,
          version: data.version,
          user_id: user.id,
          action: 'snapshot',
          new_value: { name, description }
        });

      // Refresh versions
      await fetchCanvas();

      toast({
        title: "Snapshot created",
        description: `Version ${newVersion} "${name}" has been created.`,
      });

      return true;
    } catch (error: any) {
      console.error('Error creating snapshot:', error);
      toast({
        title: "Error creating snapshot",
        description: error.message || "Failed to create snapshot.",
        variant: "destructive",
      });
      return false;
    }
  }, [productId, user?.id, canvas, versions, fetchCanvas, toast]);

  const activateVersion = useCallback(async (versionId: string) => {
    if (!productId || !user?.id) return false;

    try {
      const contextSet = await ensureRLSContext(user.id);
      if (!contextSet) {
        throw new Error('Failed to establish database connection');
      }

      // First deactivate current active version
      if (canvas?.id) {
        await supabase
          .from('positioning_canvas_versions')
          .update({ status: 'archived' })
          .eq('id', canvas.id);
      }

      // Activate the selected version
      const { data, error } = await supabase
        .from('positioning_canvas_versions')
        .update({ status: 'active' })
        .eq('id', versionId)
        .select()
        .single();

      if (error) throw error;

      // Log to history
      await supabase
        .from('positioning_canvas_history')
        .insert({
          canvas_id: versionId,
          product_id: productId,
          version: data.version,
          user_id: user.id,
          action: 'activate'
        });

      // Refresh canvas
      await fetchCanvas();

      toast({
        title: "Version activated",
        description: `Version ${data.version} is now active.`,
      });

      return true;
    } catch (error: any) {
      console.error('Error activating version:', error);
      toast({
        title: "Error activating version",
        description: error.message || "Failed to activate version.",
        variant: "destructive",
      });
      return false;
    }
  }, [productId, user?.id, canvas, fetchCanvas, toast]);

  const generateNarratives = useCallback(async () => {
    if (!productId || !user?.id || !canvas) return false;

    try {
      const { data, error } = await supabase.functions.invoke('positioning-narratives', {
        body: { 
          product_id: productId,
          canvas: canvas
        }
      });

      if (error) throw error;

      const updatedCanvas = {
        ...canvas,
        narratives: {
          ...canvas.narratives,
          ...data.narratives,
          last_generated_at: new Date().toISOString(),
          generation_sources: ['ai-generated']
        }
      };

      await saveCanvas(updatedCanvas);

      toast({
        title: "Narratives generated",
        description: "One-liner and elevator pitch have been generated from your canvas.",
      });

      return true;
    } catch (error: any) {
      console.error('Error generating narratives:', error);
      toast({
        title: "Error generating narratives",
        description: error.message || "Failed to generate narratives.",
        variant: "destructive",
      });
      return false;
    }
  }, [productId, user?.id, canvas, saveCanvas, toast]);

  useEffect(() => {
    fetchCanvas();
  }, [fetchCanvas]);

  // Mirror local state changes into the shared TanStack Query cache so the
  // next mount of this page on the same productId gets the up-to-date
  // snapshot for free.
  useEffect(() => {
    if (!productId || loading) return;
    updateCache({ canvas, versions, isLocked, lockedBy });
  }, [productId, loading, canvas, versions, isLocked, lockedBy, updateCache]);

  return {
    canvas,
    versions,
    isLocked,
    lockedBy,
    loading,
    saving,
    error,
    refetch: fetchCanvas,
    saveCanvas,
    createSnapshot,
    activateVersion,
    generateNarratives
  };
}