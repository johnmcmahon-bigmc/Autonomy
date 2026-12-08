import { useState, useEffect, useCallback } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { ensureRLSContext } from '@/lib/supabaseRLS';

export interface MessagingHouseData {
  id: string;
  product_id: string;
  propositions: {
    short: string;
    medium: string;
    long: string;
  };
  value_pillars: Array<{
    id: string;
    name: string;
    summary: string;
    tags: string[];
  }>;
  competitive_positioning: Array<{
    id: string;
    vs_segment: string;
    lead: string;
    bullets: string[];
  }>;
  channel_adaptations: Array<{
    id: string;
    channel: string;
    copy: string;
  }>;
  narratives?: {
    last_generated_at?: string;
    sources?: string[];
  };
  meta: {
    status: 'draft' | 'active' | 'archived';
    version: number;
    created_at: string;
    updated_at: string;
    created_by: string;
    updated_by: string;
  };
}

const EMPTY_DATA: Omit<MessagingHouseData, 'id' | 'product_id' | 'meta'> = {
  propositions: { short: '', medium: '', long: '' },
  value_pillars: [],
  competitive_positioning: [],
  channel_adaptations: [],
};

interface MessagingHouseBundle {
  canvas: MessagingHouseData | null;
  versions: any[];
  isLocked: boolean;
  lockedBy: string | null;
}

export const messagingHouseQueryKey = (productId: string | null) =>
  ['messaging-house', productId] as const;

export async function fetchMessagingHouseBundle(
  productId: string,
  userId: string,
): Promise<MessagingHouseBundle> {
  const contextSet = await ensureRLSContext(userId);
  if (!contextSet) throw new Error('Failed to establish database connection');

  // Direct query against the active version row — the get_active_messaging_house
  // RPC isn't deployed in every environment. We query messaging_house_versions
  // directly with the same filters the RPC would have applied.
  const [activeRes, versionsRes, lockRes] = await Promise.all([
    (supabase as any)
      .from('messaging_house_versions')
      .select('*')
      .eq('product_id', productId)
      .eq('status', 'active')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    (supabase as any)
      .from('messaging_house_versions')
      .select('*')
      .eq('product_id', productId)
      .order('version', { ascending: false }),
    (supabase as any)
      .from('messaging_house_locks')
      .select('*')
      .eq('product_id', productId)
      .gte('expires_at', new Date().toISOString())
      .single(),
  ]);

  // Treat missing-relation errors (Postgres 42P01) as an empty bundle so the
  // page renders cleanly in environments where the messaging_house_* tables
  // haven't been migrated yet — rather than surfacing a scary toast.
  const isMissingRelation = (err: { code?: string; message?: string } | null | undefined): boolean => {
    if (!err) return false;
    return err.code === '42P01' || (err.message ?? '').includes('does not exist');
  };

  if (
    isMissingRelation(activeRes.error) ||
    isMissingRelation(versionsRes.error)
  ) {
    return {
      canvas: null,
      versions: [],
      isLocked: false,
      lockedBy: null,
    };
  }

  if (activeRes.error && activeRes.error.code !== 'PGRST116') throw activeRes.error;
  if (versionsRes.error) throw versionsRes.error;
  if (lockRes.error && lockRes.error.code !== 'PGRST116' && !isMissingRelation(lockRes.error)) throw lockRes.error;

  const activeCanvas = activeRes.data as any;
  const canvas: MessagingHouseData | null = activeCanvas
    ? {
        ...((activeCanvas.data as unknown) as MessagingHouseData),
        id: activeCanvas.id,
        product_id: activeCanvas.product_id,
        meta: {
          status: activeCanvas.status,
          version: activeCanvas.version,
          created_at: activeCanvas.created_at,
          updated_at: activeCanvas.updated_at,
          created_by: activeCanvas.created_by,
          updated_by: activeCanvas.updated_by,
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

export async function prefetchMessagingHouse(
  queryClient: QueryClient,
  productId: string,
  userId: string,
): Promise<void> {
  await queryClient.prefetchQuery({
    queryKey: messagingHouseQueryKey(productId),
    queryFn: () => fetchMessagingHouseBundle(productId, userId),
    staleTime: 30_000,
  });
}

export function useMessagingHouse(productId: string | null) {
  const queryClient = useQueryClient();
  const cached = productId
    ? queryClient.getQueryData<MessagingHouseBundle>(messagingHouseQueryKey(productId))
    : undefined;

  const [canvas, setCanvas] = useState<MessagingHouseData | null>(cached?.canvas ?? null);
  const [versions, setVersions] = useState<any[]>(cached?.versions ?? []);
  const [isLocked, setIsLocked] = useState(cached?.isLocked ?? false);
  const [lockedBy, setLockedBy] = useState<string | null>(cached?.lockedBy ?? null);
  const [loading, setLoading] = useState(!cached);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { user } = useAuth();
  const { toast } = useToast();

  const updateCache = useCallback(
    (next: Partial<MessagingHouseBundle>) => {
      if (!productId) return;
      queryClient.setQueryData<MessagingHouseBundle>(
        messagingHouseQueryKey(productId),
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

    if (!cached) setLoading(true);
    setError(null);

    try {
      const bundle = await fetchMessagingHouseBundle(productId, user.id);
      setCanvas(bundle.canvas);
      setVersions(bundle.versions);
      setIsLocked(bundle.isLocked);
      setLockedBy(bundle.lockedBy);
      updateCache(bundle);
    } catch (err: any) {
      console.error('Error fetching messaging house:', err);
      setError(err.message || 'Failed to fetch messaging house');
      toast({
        title: 'Error loading messaging house',
        description: err.message || 'Failed to fetch messaging house. Please refresh the page.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [productId, user?.id, cached, updateCache, toast]);

  const saveCanvas = useCallback(
    async (canvasData: Partial<MessagingHouseData>) => {
      if (!productId || !user?.id) return false;

      setSaving(true);
      try {
        const contextSet = await ensureRLSContext(user.id);
        if (!contextSet) {
          throw new Error('Failed to establish database connection');
        }

        const version = canvas?.meta.version || 1;
        const payload = {
          product_id: productId,
          version,
          status: 'draft' as const,
          data: canvasData as any,
          updated_by: user.id,
          ...(canvas?.id ? {} : { created_by: user.id }),
        };

        const { data, error } = canvas?.id
          ? await (supabase as any)
              .from('messaging_house_versions')
              .update(payload)
              .eq('id', canvas.id)
              .select()
              .single()
          : await (supabase as any)
              .from('messaging_house_versions')
              .insert(payload)
              .select()
              .single();

        if (error) throw error;

        await (supabase as any).from('messaging_house_history').insert({
          canvas_id: data.id,
          product_id: productId,
          version: data.version,
          user_id: user.id,
          action: 'save',
          new_value: canvasData,
        });

        setCanvas({
          ...(canvasData as MessagingHouseData),
          id: data.id,
          product_id: data.product_id,
          meta: {
            status: data.status,
            version: data.version,
            created_at: data.created_at,
            updated_at: data.updated_at,
            created_by: data.created_by,
            updated_by: data.updated_by,
          },
        });

        toast({
          title: 'Messaging house saved',
          description: 'Your messaging house has been saved successfully.',
        });

        return true;
      } catch (err: any) {
        console.error('Error saving messaging house:', err);
        toast({
          title: 'Error saving messaging house',
          description: err.message || 'Failed to save messaging house.',
          variant: 'destructive',
        });
        return false;
      } finally {
        setSaving(false);
      }
    },
    [productId, user?.id, canvas, toast],
  );

  const createSnapshot = useCallback(
    async (name: string, description?: string) => {
      if (!productId || !user?.id) return false;

      try {
        const contextSet = await ensureRLSContext(user.id);
        if (!contextSet) {
          throw new Error('Failed to establish database connection');
        }

        const newVersion = Math.max(...versions.map((v) => v.version), 0) + 1;
        const seedData = canvas
          ? { ...canvas }
          : { ...EMPTY_DATA, product_id: productId };

        const { data, error } = await (supabase as any)
          .from('messaging_house_versions')
          .insert({
            product_id: productId,
            version: newVersion,
            name,
            description,
            status: 'draft',
            data: seedData as any,
            created_by: user.id,
            updated_by: user.id,
          })
          .select()
          .single();

        if (error) throw error;

        await (supabase as any).from('messaging_house_history').insert({
          canvas_id: data.id,
          product_id: productId,
          version: data.version,
          user_id: user.id,
          action: 'snapshot',
          new_value: { name, description },
        });

        await fetchCanvas();

        toast({
          title: 'Snapshot created',
          description: `Version ${newVersion} "${name}" has been created.`,
        });

        return true;
      } catch (err: any) {
        console.error('Error creating snapshot:', err);
        toast({
          title: 'Error creating snapshot',
          description: err.message || 'Failed to create snapshot.',
          variant: 'destructive',
        });
        return false;
      }
    },
    [productId, user?.id, canvas, versions, fetchCanvas, toast],
  );

  const activateVersion = useCallback(
    async (versionId: string) => {
      if (!productId || !user?.id) return false;

      try {
        const contextSet = await ensureRLSContext(user.id);
        if (!contextSet) {
          throw new Error('Failed to establish database connection');
        }

        if (canvas?.id) {
          await (supabase as any)
            .from('messaging_house_versions')
            .update({ status: 'archived' })
            .eq('id', canvas.id);
        }

        const { data, error } = await (supabase as any)
          .from('messaging_house_versions')
          .update({ status: 'active' })
          .eq('id', versionId)
          .select()
          .single();

        if (error) throw error;

        await (supabase as any).from('messaging_house_history').insert({
          canvas_id: versionId,
          product_id: productId,
          version: data.version,
          user_id: user.id,
          action: 'activate',
        });

        await fetchCanvas();

        toast({
          title: 'Version activated',
          description: `Version ${data.version} is now active.`,
        });

        return true;
      } catch (err: any) {
        console.error('Error activating version:', err);
        toast({
          title: 'Error activating version',
          description: err.message || 'Failed to activate version.',
          variant: 'destructive',
        });
        return false;
      }
    },
    [productId, user?.id, canvas, fetchCanvas, toast],
  );

  const generateNarratives = useCallback(async () => {
    if (!productId || !user?.id || !canvas) return false;

    try {
      const { data, error } = await supabase.functions.invoke('messaging-narratives', {
        body: { product_id: productId, canvas },
      });

      if (error) throw error;

      const updatedCanvas: MessagingHouseData = {
        ...canvas,
        propositions: {
          ...canvas.propositions,
          ...(data?.propositions ?? {}),
        },
        narratives: {
          ...(canvas.narratives ?? {}),
          last_generated_at: new Date().toISOString(),
          sources: ['ai-generated'],
        },
      };

      await saveCanvas(updatedCanvas);

      toast({
        title: 'Narratives generated',
        description: 'Short, medium, and long propositions have been refreshed.',
      });

      return true;
    } catch (err: any) {
      console.error('Error generating narratives:', err);
      toast({
        title: 'Error generating narratives',
        description: err.message || 'Failed to generate narratives.',
        variant: 'destructive',
      });
      return false;
    }
  }, [productId, user?.id, canvas, saveCanvas, toast]);

  useEffect(() => {
    fetchCanvas();
  }, [fetchCanvas]);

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
    generateNarratives,
  };
}
