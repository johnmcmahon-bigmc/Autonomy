import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@clerk/clerk-react";

import { supabase } from "@/integrations/supabase/client";
import { useBootstrapWorkspace } from "./useBootstrapWorkspace";

export interface PptxGeneration {
  id: string;
  organization_id: string;
  star_execution_id: string | null;
  template_version_id: string;
  prompt: string;
  input_payload: Record<string, unknown>;
  deck_plan: Record<string, unknown> | null;
  output_storage_path: string | null;
  slide_count: number | null;
  generation_ms: number | null;
  anthropic_tokens_in: number | null;
  anthropic_tokens_out: number | null;
  status: "success" | "failed";
  error: string | null;
  created_at: string;
  // v2 fields
  pipeline_version: "v1" | "v2" | null;
  narrative_plan: Record<string, unknown> | null;
  slide_manifest: Record<string, unknown> | null;
  plan_tokens_in: number | null;
  plan_tokens_out: number | null;
  map_tokens_in: number | null;
  map_tokens_out: number | null;
  deck_type: string | null;
  content_brief: Record<string, unknown> | null;
  source_node_ids: string[] | null;
  qa_iterations: number | null;
  qa_defect_report: Record<string, unknown> | null;
  qa_status: "skipped" | "passed" | "failed_after_retries" | null;
}

export interface UsePptxGenerationsOptions {
  limit?: number;
  starExecutionId?: string;
}

/**
 * Lists generation runs for the current org via SECURITY DEFINER RPC.
 * Optionally filters client-side to a single STAR execution.
 */
export const usePptxGenerations = (opts: UsePptxGenerationsOptions = {}) => {
  const { userId } = useAuth();
  const { data: workspace } = useBootstrapWorkspace();
  const organizationId = workspace?.organization_id ?? null;

  return useQuery({
    queryKey: [
      "pptx-generations",
      userId,
      organizationId,
      opts.limit ?? 50,
      opts.starExecutionId ?? null,
    ],
    queryFn: async (): Promise<PptxGeneration[]> => {
      if (!userId) throw new Error("Not authenticated");
      if (!organizationId) return [];

      const { data, error } = await (supabase as unknown as {
        rpc: (
          name: string,
          args: Record<string, unknown>,
        ) => Promise<{ data: unknown; error: unknown }>;
      }).rpc("pptx_list_generations", {
        p_user_id: userId,
        p_organization_id: organizationId,
        p_limit: opts.limit ?? 50,
        p_offset: 0,
      });

      if (error) {
        console.error("[usePptxGenerations] pptx_list_generations failed:", error);
        throw error;
      }

      const rows = Array.isArray(data) ? (data as PptxGeneration[]) : [];
      if (opts.starExecutionId) {
        return rows.filter((r) => r.star_execution_id === opts.starExecutionId);
      }
      return rows;
    },
    enabled: !!userId && !!organizationId,
  });
};
