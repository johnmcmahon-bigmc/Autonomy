import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@clerk/clerk-react";

import { supabase } from "@/integrations/supabase/client";

export interface PptxTemplateProfile {
  id: string;
  template_version_id: string;
  profile_json: Record<string, unknown>;
  status: "pending" | "profiling" | "ready" | "needs_review" | "failed";
  error: string | null;
  profiler_version: string;
  profiled_at: string | null;
  created_at: string;
  updated_at: string;
}

export const usePptxProfile = (templateVersionId: string | undefined) => {
  const { userId } = useAuth();

  return useQuery({
    queryKey: ["pptx-profile", templateVersionId, userId],
    queryFn: async (): Promise<PptxTemplateProfile | null> => {
      if (!userId) throw new Error("Not authenticated");
      if (!templateVersionId) return null;

      const { data, error } = await (supabase as unknown as {
        rpc: (
          name: string,
          args: Record<string, unknown>,
        ) => Promise<{ data: unknown; error: unknown }>;
      }).rpc("pptx_get_template_profile", {
        p_user_id: userId,
        p_template_version_id: templateVersionId,
      });

      if (error) {
        console.error("[usePptxProfile] pptx_get_template_profile failed:", error);
        throw error;
      }

      const rows = Array.isArray(data) ? (data as PptxTemplateProfile[]) : [];
      return rows[0] ?? null;
    },
    enabled: !!userId && !!templateVersionId,
    refetchInterval: (query) => {
      const profile = query.state.data;
      if (!profile) return false;
      if (profile.status === "pending" || profile.status === "profiling") {
        return 5000;
      }
      return false;
    },
  });
};
