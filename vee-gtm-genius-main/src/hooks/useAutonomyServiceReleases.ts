import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';

export interface AutonomyServiceRelease {
  id: string;
  organization_id: string;
  service_area_id: string;
  service_id: string;
  version: number;
  status: 'review' | 'ready' | 'preview' | 'published' | 'superseded' | 'withdrawn';
  release_name: string;
  manifest: Record<string, unknown>;
  manifest_hash: string;
  validation_report: {
    ready?: boolean;
    blockers?: Array<Record<string, unknown>>;
    warnings?: Array<Record<string, unknown>>;
    counts?: Record<string, number>;
  };
  scenario_summary: {
    total?: number;
    ready?: number;
    needsReview?: number;
  };
  created_by: string | null;
  approved_by: string | null;
  approved_at: string | null;
  published_by: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

const key = (serviceId?: string) => ['autonomy-service-releases', serviceId ?? 'none'];

function errorMessage(error: any, fallback: string) {
  return [error?.message, error?.details, error?.hint]
    .filter((value) => typeof value === 'string' && value.trim())
    .join(' · ') || fallback;
}

async function invalidate(queryClient: ReturnType<typeof useQueryClient>, serviceId: string | undefined) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: key(serviceId) }),
    queryClient.invalidateQueries({ queryKey: ['autonomy-services'] }),
    queryClient.invalidateQueries({ queryKey: ['autonomy-service-builder', serviceId] }),
  ]);
}

export function useAutonomyServiceReleases(serviceId: string | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: key(serviceId),
    queryFn: async (): Promise<AutonomyServiceRelease[]> => {
      if (!userId || !serviceId) return [];
      const { data, error } = await (supabase as any).rpc('list_autonomy_service_releases', {
        p_service_id: serviceId,
        p_user_id: userId,
      });
      if (error) throw new Error(errorMessage(error, 'Service releases could not be loaded.'));
      return Array.isArray(data) ? data as AutonomyServiceRelease[] : [];
    },
    enabled: Boolean(userId && serviceId),
  });
}

export function usePrepareAutonomyServiceRelease(serviceId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (releaseName?: string): Promise<AutonomyServiceRelease> => {
      if (!userId || !serviceId) throw new Error('Missing Service context.');
      const { data, error } = await (supabase as any).rpc('prepare_autonomy_service_release', {
        p_service_id: serviceId,
        p_user_id: userId,
        p_release_name: releaseName?.trim() || null,
      });
      if (error) throw new Error(errorMessage(error, 'The Service release could not be prepared.'));
      return data as AutonomyServiceRelease;
    },
    onSuccess: async () => { await invalidate(queryClient, serviceId); },
  });
}

/**
 * Service Authoring v2 preparation. In addition to deterministic validation it
 * compiles any ready Resident Experience draft into the immutable Procedure
 * invocation contract before the release snapshot is hashed.
 */
export function usePrepareAutonomyServicePreview(serviceId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (releaseName?: string): Promise<AutonomyServiceRelease> => {
      if (!userId || !serviceId) throw new Error('Missing Service context.');
      const { data, error } = await (supabase as any).rpc('prepare_autonomy_service_preview', {
        p_service_id: serviceId,
        p_user_id: userId,
        p_release_name: releaseName?.trim() || null,
      });
      if (error) throw new Error(errorMessage(error, 'Preview readiness could not be prepared.'));
      return data as AutonomyServiceRelease;
    },
    onSuccess: async () => { await invalidate(queryClient, serviceId); },
  });
}

export function usePublishAutonomyServicePreview(serviceId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (releaseId: string): Promise<AutonomyServiceRelease> => {
      if (!userId || !serviceId) throw new Error('Missing Service context.');
      const { data, error } = await (supabase as any).rpc('publish_autonomy_service_preview', {
        p_release_id: releaseId,
        p_user_id: userId,
      });
      if (error) throw new Error(errorMessage(error, 'The Service could not be published to Preview.'));
      return data as AutonomyServiceRelease;
    },
    onSuccess: async () => { await invalidate(queryClient, serviceId); },
  });
}

export function usePublishAutonomyServiceRelease(serviceId: string | undefined) {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (releaseId: string): Promise<AutonomyServiceRelease> => {
      if (!userId || !serviceId) throw new Error('Missing Service context.');
      const { data, error } = await (supabase as any).rpc('publish_autonomy_service_release', {
        p_release_id: releaseId,
        p_user_id: userId,
      });
      if (error) throw new Error(errorMessage(error, 'The Service release could not be published.'));
      return data as AutonomyServiceRelease;
    },
    onSuccess: async () => { await invalidate(queryClient, serviceId); },
  });
}
