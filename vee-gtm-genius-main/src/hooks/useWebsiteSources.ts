/* eslint-disable @typescript-eslint/no-explicit-any -- website_sources/website_source_pages
   and the create_website_source RPC are new and not yet in the generated Supabase types. */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';

// Website synchronisation (Add Source PRD Phase 3). A website source keeps a
// page/section/domain/sitemap current; the sync-website-source edge function
// crawls it, inventories pages, and (re)indexes changed ones as governed
// knowledge_documents. Config is created via the create_website_source RPC.

export type SyncStatus = 'idle' | 'syncing' | 'ok' | 'failed';
export type ScopeType = 'single_page' | 'section' | 'domain' | 'sitemap';
export type Schedule = 'manual' | 'daily' | 'weekly' | 'monthly';

export interface WebsiteSourceRow {
  id: string;
  organization_id: string;
  service_area_id: string | null;
  name: string;
  start_url: string;
  scope_type: ScopeType;
  allowed_domains: string[];
  include_patterns: string[];
  exclude_patterns: string[];
  crawl_depth: number;
  max_pages: number;
  schedule: Schedule;
  on_change: 'draft' | 'reindex' | 'demo';
  default_governance: Record<string, unknown>;
  sync_status: SyncStatus;
  last_sync_at: string | null;
  next_sync_at: string | null;
  last_success_at: string | null;
  last_error: string | null;
  page_count: number;
  created_at: string;
  updated_at: string;
}

export interface WebsitePageRow {
  id: string;
  website_source_id: string;
  url: string;
  canonical_url: string | null;
  title: string | null;
  status: 'active' | 'changed' | 'removed' | 'error';
  error_message: string | null;
  content_hash: string | null;
  knowledge_document_id: string | null;
  last_seen_at: string | null;
  removed_at: string | null;
}

export interface WebsiteSourceDraft {
  serviceAreaId: string | null;
  name: string;
  startUrl: string;
  scopeType: ScopeType;
  includePatterns: string[];
  excludePatterns: string[];
  crawlDepth: number;
  maxPages: number;
  schedule: Schedule;
  defaultGovernance: Record<string, unknown>;
}

const KEY = (serviceAreaId: string | null | undefined) => ['website-sources', serviceAreaId ?? 'all'];

export function useWebsiteSources(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: KEY(serviceAreaId),
    queryFn: async (): Promise<WebsiteSourceRow[]> => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);
      let query = (supabase.from('website_sources' as any) as any)
        .select('*').order('created_at', { ascending: false });
      if (serviceAreaId) query = query.eq('service_area_id', serviceAreaId);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as WebsiteSourceRow[];
    },
    enabled: !!userId && serviceAreaId !== undefined,
    refetchInterval: (q) => {
      const rows = (q.state.data as WebsiteSourceRow[] | undefined) ?? [];
      return rows.some((r) => r.sync_status === 'syncing') ? 4000 : false;
    },
  });
}

export function useWebsiteSourcePages(websiteSourceId: string | null | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['website-source-pages', websiteSourceId],
    queryFn: async (): Promise<WebsitePageRow[]> => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);
      const { data, error } = await (supabase.from('website_source_pages' as any) as any)
        .select('*').eq('website_source_id', websiteSourceId).order('url', { ascending: true });
      if (error) throw error;
      return (data ?? []) as WebsitePageRow[];
    },
    enabled: !!userId && !!websiteSourceId,
  });
}

export function useCreateWebsiteSource() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (draft: WebsiteSourceDraft): Promise<WebsiteSourceRow> => {
      if (!userId) throw new Error('User not authenticated');
      const orgId = workspace?.organization_id;
      if (!orgId) throw new Error('Organization context not available');
      await ensureRLSContext(userId);

      const { data, error } = await supabase.rpc('create_website_source' as any, {
        p_organization_id: orgId,
        p_service_area_id: draft.serviceAreaId,
        p_name: draft.name,
        p_start_url: draft.startUrl,
        p_scope_type: draft.scopeType,
        p_allowed_domains: [],
        p_include_patterns: draft.includePatterns,
        p_exclude_patterns: draft.excludePatterns,
        p_crawl_depth: draft.crawlDepth,
        p_max_pages: draft.maxPages,
        p_schedule: draft.schedule,
        p_on_change: 'draft',
        p_default_governance: draft.defaultGovernance,
        p_user_id: userId,
      });
      if (error) {
        const message = error.message?.trim();
        throw new Error(message ? `${message}${error.code ? ` (${error.code})` : ''}` : 'Could not create the sync.');
      }
      return data as WebsiteSourceRow;
    },
    onSuccess: (_row, draft) => {
      queryClient.invalidateQueries({ queryKey: KEY(draft.serviceAreaId) });
      queryClient.invalidateQueries({ queryKey: KEY(undefined) });
    },
  });
}

export function useSyncWebsiteSource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (websiteSourceId: string) => {
      const { data, error } = await supabase.functions.invoke('sync-website-source', {
        body: { website_source_id: websiteSourceId },
      });
      if (error) throw new Error(error.message ?? 'Sync failed to start.');
      return data as { ok?: boolean; error?: string; pages?: number; created?: number; changed?: number; removed?: number };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['website-sources'] });
      queryClient.invalidateQueries({ queryKey: ['website-source-pages'] });
      queryClient.invalidateQueries({ queryKey: ['knowledge-sources'] });
    },
  });
}

export function useDeleteWebsiteSource() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);
      const { error } = await (supabase.from('website_sources' as any) as any).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['website-sources'] }),
  });
}
