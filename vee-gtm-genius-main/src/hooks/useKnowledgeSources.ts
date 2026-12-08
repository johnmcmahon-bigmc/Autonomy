import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';

/**
 * Governed knowledge sources — the real backing for the Train → Knowledge
 * "Add source" workflow (PRD: Add Source and Governed Knowledge Management).
 *
 * knowledge_documents can be read by org members (anon RLS) but never written
 * by the anon client — a governed row is created via the create_knowledge_source
 * SECURITY DEFINER RPC (20260722120000), then indexed by the existing
 * ingest-knowledge edge function, which chunks + embeds the extracted text and
 * flips indexing_status to 'indexed'/'failed'.
 */

export type IndexingStatus = 'pending' | 'fetching' | 'indexed' | 'failed' | 'superseded';
export type BindingStatus = 'binding' | 'advisory' | 'informative';
export type CitationBehaviour = 'always' | 'when_relevant' | 'never';
export type SourceMethod = 'upload' | 'webpage' | 'website_sync' | 'pasted_text' | 'connector';

/** The 9 machine-readable document types the knowledge_documents CHECK allows. */
export type DocumentType =
  | 'primary_legislation' | 'secondary_legislation' | 'statutory_guidance'
  | 'local_policy' | 'procedure' | 'service_standard' | 'operational_guidance'
  | 'faq' | 'research';

export interface KnowledgeSourceRow {
  id: string;
  organization_id: string;
  service_area_id: string | null;
  document_key: string;
  title: string;
  document_type: DocumentType;
  authority_level: number;
  binding_status: BindingStatus;
  jurisdiction: string | null;
  source_url: string | null;
  source_publisher: string | null;
  effective_from: string | null;
  effective_to: string | null;
  version_label: string | null;
  indexing_status: IndexingStatus;
  indexed_at: string | null;
  chunk_count: number;
  error_message: string | null;
  owner_role: string | null;
  review_cycle: string | null;
  citation_behaviour: CitationBehaviour;
  ontology_mappings: string[];
  source_method: SourceMethod | null;
  metadata: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

/** Everything the Add Source form collects for one governed source. */
export interface KnowledgeSourceDraft {
  serviceAreaId: string | null;
  title: string;
  documentType: DocumentType;
  authorityLevel: number;
  bindingStatus: BindingStatus;
  jurisdiction?: string;
  sourceUrl?: string;
  sourcePublisher?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  versionLabel?: string;
  ownerRole?: string;
  reviewCycle?: string;
  citationBehaviour: CitationBehaviour;
  ontologyMappings: string[];
  sourceMethod: SourceMethod;
  /** Extended PRD governance dimensions, stored in metadata until promoted to columns. */
  metadata: Record<string, unknown>;
  /** Already-extracted plain text to index. */
  content: string;
}

const KEY = (serviceAreaId: string | null | undefined) => ['knowledge-sources', serviceAreaId ?? 'all'];

// ── Acquisition + AI classification (Phase 1b) ────────────────────────────────

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Extract plain text from a PDF/DOCX (or any binary) via the edge function. */
export async function extractDocumentText(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { data, error } = await supabase.functions.invoke('extract-document-text', {
    body: { filename: file.name, mime: file.type, content_base64: toBase64(bytes) },
  });
  if (error) throw new Error(error.message ?? 'Could not read that document.');
  const res = data as { text?: string; error?: string };
  if (res.error) throw new Error(res.error);
  return res.text ?? '';
}

export interface WebpageSource {
  url: string;
  canonical_url: string;
  title: string;
  publisher?: string;
  published_date?: string;
  etag?: string;
  last_modified?: string;
  text: string;
  characters: number;
}

/** Fetch + extract readable text from a single webpage (Phase 2 / FR2). */
export async function fetchWebpageSource(url: string): Promise<WebpageSource> {
  const { data, error } = await supabase.functions.invoke('fetch-webpage-source', { body: { url } });
  if (error) throw new Error(error.message ?? 'Could not fetch that page.');
  const res = data as WebpageSource & { error?: string };
  if (res.error) throw new Error(res.error);
  return res;
}

export type Confidence = 'high' | 'review' | 'low';

export interface ClassificationSuggestions {
  title?: string | null;
  document_type?: string | null;
  publisher?: string | null;
  issuing_authority_type?: string | null;
  jurisdiction?: string | null;
  effective_from?: string | null;
  effective_to?: string | null;
  version_label?: string | null;
  binding_key?: string | null;
  likely_service_area_ids?: string[];
  likely_procedure_keys?: string[];
  key_obligations?: string[];
  key_definitions?: string[];
  evidence_requirements?: string[];
  deadlines?: string[];
  reason?: string;
}

export interface ClassificationResult {
  available: boolean;
  suggestions: ClassificationSuggestions;
  confidence: Record<string, Confidence>;
}

export interface ClassifyInput {
  title?: string;
  filename?: string;
  content: string;
  serviceAreas?: { id: string; name: string; domain?: string }[];
  procedures?: { key: string; name: string }[];
}

/** Ask the classifier to suggest governance metadata for extracted source text. */
export function useClassifyKnowledgeSource() {
  return useMutation({
    mutationFn: async (input: ClassifyInput): Promise<ClassificationResult> => {
      const { data, error } = await supabase.functions.invoke('classify-knowledge-source', { body: input });
      if (error) return { available: false, suggestions: {}, confidence: {} };
      return data as ClassificationResult;
    },
  });
}

/** Live governed sources for a service area (org-scoped by RLS). */
export function useKnowledgeSources(serviceAreaId: string | null | undefined) {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const orgId = workspace?.organization_id;

  return useQuery({
    queryKey: [...KEY(serviceAreaId), orgId],
    queryFn: async (): Promise<KnowledgeSourceRow[]> => {
      if (!userId) throw new Error('User not authenticated');
      if (!orgId) throw new Error('Organization context not available');

      // Read through one SECURITY DEFINER call. The old two-request pattern
      // (`set_clerk_user_context` then direct table select) could hit a
      // different pooled DB connection for the SELECT, causing RLS to evaluate
      // as no user and cache an empty list until a manual refresh.
      const { data, error } = await (supabase as any).rpc('list_knowledge_sources', {
        p_organization_id: orgId,
        p_service_area_id: serviceAreaId ?? null,
        p_user_id: userId,
      });
      if (error) throw error;
      return (data ?? []) as unknown as KnowledgeSourceRow[];
    },
    enabled: !!userId && !!orgId && serviceAreaId !== undefined,
    // Surface indexing progress (pending → fetching → indexed) without a manual
    // refresh, the same way useStarExecutions polls a running execution.
    refetchInterval: (query) => {
      const rows = (query.state.data as KnowledgeSourceRow[] | undefined) ?? [];
      return rows.some((r) => r.indexing_status === 'pending' || r.indexing_status === 'fetching')
        ? 4000
        : false;
    },
  });
}

/** Create a governed source (RPC) then index its extracted text (edge function). */
export function useCreateKnowledgeSource() {
  const { userId } = useAuth();
  const { workspace } = useAppBootstrap();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (draft: KnowledgeSourceDraft): Promise<KnowledgeSourceRow> => {
      if (!userId) throw new Error('User not authenticated');
      const orgId = workspace?.organization_id;
      if (!orgId) throw new Error('Organization context not available');

      await ensureRLSContext(userId);

      // 1) Mint the governed row (status 'pending') via the SECURITY DEFINER RPC.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- new RPC not yet in generated types
      const { data: created, error: rpcError } = await supabase.rpc('create_knowledge_source' as any, {
        p_organization_id: orgId,
        p_service_area_id: draft.serviceAreaId,
        p_title: draft.title,
        p_document_type: draft.documentType,
        p_authority_level: draft.authorityLevel,
        p_binding_status: draft.bindingStatus,
        p_jurisdiction: draft.jurisdiction || null,
        p_source_url: draft.sourceUrl || null,
        p_source_publisher: draft.sourcePublisher || null,
        p_effective_from: draft.effectiveFrom || null,
        p_effective_to: draft.effectiveTo || null,
        p_version_label: draft.versionLabel || null,
        p_owner_role: draft.ownerRole || null,
        p_review_cycle: draft.reviewCycle || null,
        p_citation_behaviour: draft.citationBehaviour,
        p_ontology_mappings: draft.ontologyMappings,
        p_source_method: draft.sourceMethod,
        p_metadata: draft.metadata,
        p_user_id: userId,
      });

      if (rpcError) {
        const message = rpcError.message?.trim();
        throw new Error(message ? `${message}${rpcError.code ? ` (${rpcError.code})` : ''}` : 'Could not create the source.');
      }

      const row = created as unknown as KnowledgeSourceRow;

      // Show the row in the list immediately as "Queued" while indexing runs.
      queryClient.invalidateQueries({ queryKey: KEY(draft.serviceAreaId) });
      queryClient.invalidateQueries({ queryKey: KEY(undefined) });

      // 2) Index the extracted text. ingest-knowledge flips indexing_status to
      //    'indexed'/'failed' and records chunk_count/error_message on the row.
      try {
        const { data: ingest, error: ingestError } = await supabase.functions.invoke('ingest-knowledge', {
          body: {
            organization_id: orgId,
            service_area_id: draft.serviceAreaId,
            knowledge_document_id: row.id,
            title: draft.title,
            source: draft.sourcePublisher || draft.sourceMethod,
            uri: draft.sourceUrl || null,
            content: draft.content,
            created_by: userId,
          },
        });
        if (ingestError) throw new Error(ingestError.message ?? 'ingest-knowledge invoke failed');
        if (ingest && (ingest as { error?: string }).error) {
          throw new Error((ingest as { error?: string }).error!);
        }
      } catch (err) {
        // Stamp the row as failed so the UI surfaces the reason instead of
        // spinning on "Queued" forever when the edge function can't be reached.
        console.error('ingest-knowledge failed:', err);
        await supabase.from('knowledge_documents').update({
          indexing_status: 'failed',
          error_message: String((err as Error)?.message ?? 'Indexing failed').slice(0, 1000),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- narrow update
        } as any).eq('id', row.id);
      }

      return row;
    },
    onSuccess: (_row, draft) => {
      queryClient.invalidateQueries({ queryKey: KEY(draft.serviceAreaId) });
      queryClient.invalidateQueries({ queryKey: KEY(undefined) });
    },
  });
}

/** Edit governance metadata / tags on an existing knowledge source. */
export interface KnowledgeSourceEdit {
  id: string;
  serviceAreaId?: string | null;
  title?: string;
  documentType?: DocumentType;
  authorityLevel?: number;
  bindingStatus?: BindingStatus;
  jurisdiction?: string | null;
  sourceUrl?: string | null;
  sourcePublisher?: string | null;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  versionLabel?: string | null;
  ownerRole?: string | null;
  reviewCycle?: string | null;
  citationBehaviour?: CitationBehaviour;
  ontologyMappings?: string[];
  metadata?: Record<string, unknown>;
}

export function useUpdateKnowledgeSource() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (edit: KnowledgeSourceEdit): Promise<KnowledgeSourceRow> => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- new RPC not in generated types
      const { data, error } = await supabase.rpc('update_knowledge_source' as any, {
        p_id: edit.id,
        p_title: edit.title ?? null,
        p_document_type: edit.documentType ?? null,
        p_authority_level: edit.authorityLevel ?? null,
        p_binding_status: edit.bindingStatus ?? null,
        p_jurisdiction: edit.jurisdiction ?? null,
        p_source_url: edit.sourceUrl ?? null,
        p_source_publisher: edit.sourcePublisher ?? null,
        p_effective_from: edit.effectiveFrom ?? null,
        p_effective_to: edit.effectiveTo ?? null,
        p_version_label: edit.versionLabel ?? null,
        p_owner_role: edit.ownerRole ?? null,
        p_review_cycle: edit.reviewCycle ?? null,
        p_citation_behaviour: edit.citationBehaviour ?? null,
        p_ontology_mappings: edit.ontologyMappings ?? null,
        p_metadata: edit.metadata ?? null,
        p_user_id: userId,
      });
      if (error) {
        const msg = error.message?.trim();
        throw new Error(msg ? `${msg}${error.code ? ` (${error.code})` : ''}` : 'Could not update the source.');
      }
      return data as unknown as KnowledgeSourceRow;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['knowledge-sources'] });
    },
  });
}

export function useDeleteKnowledgeSource() {
  const { userId } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      if (!userId) throw new Error('User not authenticated');
      await ensureRLSContext(userId);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- new RPC not in generated types
      const { error } = await supabase.rpc('delete_knowledge_source' as any, {
        p_id: id,
        p_user_id: userId,
      });
      if (error) {
        const msg = error.message?.trim();
        throw new Error(msg ? `${msg}${error.code ? ` (${error.code})` : ''}` : 'Could not delete the source.');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['knowledge-sources'] });
    },
  });
}

