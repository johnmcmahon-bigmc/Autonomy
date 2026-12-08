import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@clerk/clerk-react";

import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface PptxLayoutClassification {
  id: string;
  template_version_id: string;
  layout_id: string;
  archetype: string | null;
  friendly_label: string | null;
  use_when: string[] | null;
  avoid_when: string[] | null;
  fit_scores: Record<string, number> | null;
  excluded: boolean;
  exclude_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UpsertClassificationInput {
  template_version_id: string;
  layout_id: string;
  archetype?: string | null;
  friendly_label?: string | null;
  use_when?: string[] | null;
  avoid_when?: string[] | null;
  fit_scores?: Record<string, number> | null;
  excluded?: boolean;
  exclude_reason?: string | null;
}

const QUERY_KEY = (templateVersionId: string | undefined, userId: string | null | undefined) =>
  ["pptx-layout-classifications", templateVersionId ?? null, userId ?? null] as const;

export const usePptxLayoutClassifications = (
  templateVersionId: string | undefined,
) => {
  const { userId } = useAuth();

  return useQuery({
    queryKey: QUERY_KEY(templateVersionId, userId),
    queryFn: async (): Promise<PptxLayoutClassification[]> => {
      if (!userId) throw new Error("Not authenticated");
      if (!templateVersionId) return [];

      const { data, error } = await (supabase as unknown as {
        rpc: (
          name: string,
          args: Record<string, unknown>,
        ) => Promise<{ data: unknown; error: unknown }>;
      }).rpc("pptx_list_layout_classifications", {
        p_user_id: userId,
        p_template_version_id: templateVersionId,
      });

      if (error) {
        console.error("[usePptxLayoutClassifications] list failed:", error);
        throw error;
      }

      return Array.isArray(data) ? (data as PptxLayoutClassification[]) : [];
    },
    enabled: !!userId && !!templateVersionId,
  });
};

export const useUpsertPptxLayoutClassification = () => {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (input: UpsertClassificationInput): Promise<PptxLayoutClassification> => {
      if (!userId) throw new Error("Not authenticated");

      const { data, error } = await (supabase as unknown as {
        rpc: (
          name: string,
          args: Record<string, unknown>,
        ) => Promise<{ data: unknown; error: unknown }>;
      }).rpc("pptx_upsert_layout_classification", {
        p_user_id: userId,
        p_template_version_id: input.template_version_id,
        p_layout_id: input.layout_id,
        p_archetype: input.archetype ?? null,
        p_friendly_label: input.friendly_label ?? null,
        p_use_when: input.use_when ?? null,
        p_avoid_when: input.avoid_when ?? null,
        p_fit_scores: input.fit_scores ?? null,
        p_excluded: input.excluded ?? false,
        p_exclude_reason: input.exclude_reason ?? null,
      });

      if (error) {
        console.error("[useUpsertPptxLayoutClassification] failed:", error);
        throw error;
      }
      return data as PptxLayoutClassification;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEY(variables.template_version_id, userId),
      });
      toast({ title: "Layout updated", description: "Override saved." });
    },
    onError: (err) => {
      toast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Could not save the override.",
        variant: "destructive",
      });
    },
  });
};
