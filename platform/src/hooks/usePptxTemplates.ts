// ─────────────────────────────────────────────────────────────────────
// PPTX template data hooks.
//
// Mirrors the pattern in `useBuyerRoomTemplates.ts` — TanStack Query for
// reads, mutations call either the Supabase table directly (for
// metadata) or an edge function (for the upload flow, which needs to
// parse bytes on the server).
//
// The list query joins `pptx_template_versions` so the consumer can
// render "name — vN" without a second round-trip.
// ─────────────────────────────────────────────────────────────────────

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@clerk/clerk-react";

import { supabase } from "@/integrations/supabase/client";
import { extractEdgeFunctionError } from "@/lib/edgeFunctionError";
import { useToast } from "@/hooks/use-toast";
import { useBootstrapWorkspace } from "./useBootstrapWorkspace";

// All read + write paths for pptx_* tables go through the SECURITY DEFINER
// RPCs added in migration `…20260428000001_pptx_list_rpcs_security_definer.sql`.
// Direct PostgREST SELECT / UPDATE silently RLS-filters to 0 rows when the
// pooled connection didn't carry the priming `set_config('app.current_user_id')`
// — that's what made just-uploaded templates flash and vanish before this
// fix landed. The RPCs gate ownership on an explicit `p_user_id` argument
// + a team_members join, with `row_security = off` so the function's own
// SELECTs aren't subject to the same broken policy.

// Keep the shapes permissive — the authoritative Zod schema lives on the
// edge function side; clients just hold whatever the server returned.
export interface PptxLayoutSummary {
  id: string;
  name: string;
  placeholders: Array<{ idx: string; type: string | null; name: string | null }>;
  has_image_placeholder: boolean;
  thumbnail_storage_path: string | null;
}

export interface PptxParsedMetadata {
  slide_width_emu: number;
  slide_height_emu: number;
  theme: {
    major_font: string | null;
    minor_font: string | null;
    colors: Array<{ name: string; hex: string }>;
  };
  layouts: PptxLayoutSummary[];
  thumbnail_status: "pending" | "done" | "skipped";
}

export interface PptxTemplateVersion {
  id: string;
  template_id: string;
  version_number: number;
  storage_path: string;
  file_size_bytes: number;
  parsed_metadata: PptxParsedMetadata;
  uploaded_by: string;
  uploaded_at: string;
}

export interface PptxTemplate {
  id: string;
  organization_id: string;
  name: string;
  description: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
  versions: PptxTemplateVersion[];
}

export interface PptxLayoutHint {
  id: string;
  template_version_id: string;
  layout_id: string;
  display_label: string | null;
  usage_hint: string | null;
}

// ── Queries ─────────────────────────────────────────────────────────

export const usePptxTemplates = () => {
  const { userId } = useAuth();
  const { data: workspace } = useBootstrapWorkspace();
  const organizationId = workspace?.organization_id ?? null;

  return useQuery({
    queryKey: ["pptx-templates", userId, organizationId],
    queryFn: async (): Promise<PptxTemplate[]> => {
      if (!userId) throw new Error("Not authenticated");
      if (!organizationId) return [];
      // SECURITY DEFINER RPC returns SETOF jsonb — each row is the
      // template plus a `versions` array embedded as jsonb. Same shape
      // the prior PostgREST embed used to return, so the call sites in
      // PptxTemplates.tsx (TemplateRow, TemplateDetailSheet) keep working.
      const { data, error } = await (supabase as unknown as {
        rpc: (
          name: string,
          args: Record<string, unknown>,
        ) => Promise<{ data: unknown; error: unknown }>;
      }).rpc("pptx_list_templates", {
        p_user_id: userId,
        p_organization_id: organizationId,
        p_include_archived: false,
      });
      if (error) {
        console.error("[usePptxTemplates] pptx_list_templates failed:", error);
        throw error;
      }
      const rows = Array.isArray(data) ? (data as unknown[]) : [];
      // Each row is a jsonb document — already in PptxTemplate shape with
      // versions embedded. Defensive sort in case a future SQL change
      // removes the ORDER BY in the version subquery.
      const templates = rows as PptxTemplate[];
      for (const t of templates) {
        if (Array.isArray(t.versions)) {
          t.versions.sort((a, b) => b.version_number - a.version_number);
        } else {
          t.versions = [];
        }
      }
      return templates;
    },
    enabled: !!userId && !!organizationId,
  });
};

export const usePptxLayoutHints = (templateVersionId: string | undefined) => {
  const { userId } = useAuth();

  return useQuery({
    queryKey: ["pptx-layout-hints", templateVersionId, userId],
    queryFn: async (): Promise<PptxLayoutHint[]> => {
      if (!userId) throw new Error("Not authenticated");
      if (!templateVersionId) return [];
      const { data, error } = await (supabase as unknown as {
        rpc: (
          name: string,
          args: Record<string, unknown>,
        ) => Promise<{ data: unknown; error: unknown }>;
      }).rpc("pptx_list_layout_hints", {
        p_user_id: userId,
        p_template_version_id: templateVersionId,
      });
      if (error) throw error;
      return (Array.isArray(data) ? data : []) as PptxLayoutHint[];
    },
    enabled: !!userId && !!templateVersionId,
  });
};

// ── Mutations ────────────────────────────────────────────────────────

export interface UploadPptxTemplateArgs {
  action: "create" | "new_version";
  file: File;
  name?: string;              // required for action='create'
  description?: string;
  template_id?: string;       // required for action='new_version'
}

export const useUploadPptxTemplate = () => {
  const { userId } = useAuth();
  const { data: workspace } = useBootstrapWorkspace();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (args: UploadPptxTemplateArgs) => {
      if (!userId) throw new Error("Not authenticated");
      if (!workspace?.organization_id) throw new Error("Organization context unavailable");

      const form = new FormData();
      form.set("user_id", userId);
      form.set("organization_id", workspace.organization_id);
      form.set("action", args.action);
      form.set("file", args.file);
      if (args.name) form.set("name", args.name);
      if (args.description) form.set("description", args.description);
      if (args.template_id) form.set("template_id", args.template_id);

      const { data, error } = await supabase.functions.invoke(
        "pptx-template-upload",
        { body: form },
      );
      // supabase-js wraps non-2xx as FunctionsHttpError whose .message is a
      // generic "Edge Function returned a non-2xx status code". The helper
      // pulls the real `{ error }` JSON body out of the attached Response.
      if (error) throw await extractEdgeFunctionError(error, data);
      if (data?.error) throw new Error(data.error);
      return data as {
        template_id: string;
        version_id: string;
        version_number: number;
        storage_path: string;
        parsed_metadata: PptxParsedMetadata;
      };
    },
    onSuccess: async (result, vars) => {
      // Optimistically seed the cache with the freshly-uploaded row. The
      // edge function inserts with service-role (RLS-bypassed) but the
      // follow-up refetch reads via the Clerk user's RLS context — brief
      // replication lag or a stale RLS session occasionally returned an
      // empty result, leaving the UI on "No templates yet" even though
      // the row existed. Seeding first guarantees the new template is
      // visible immediately; invalidate still runs so any server-side
      // fields (storage_path, timestamps) overwrite the optimistic shape
      // as soon as the refetch returns.
      if (vars.action === "create" && workspace?.organization_id && userId) {
        // The list query key now includes organization_id (see
        // usePptxTemplates) so the optimistic seed must match the same
        // shape — otherwise it lands on a stale cache entry no consumer
        // is reading from and the user sees an empty list during the
        // refetch window.
        queryClient.setQueryData<PptxTemplate[]>(
          ["pptx-templates", userId, workspace.organization_id],
          (prev) => {
            const list = prev ?? [];
            if (list.some((t) => t.id === result.template_id)) return list;
            const now = new Date().toISOString();
            const optimistic: PptxTemplate = {
              id: result.template_id,
              organization_id: workspace.organization_id,
              name: vars.name ?? vars.file.name.replace(/\.pptx$/i, ""),
              description: vars.description ?? null,
              created_by: userId,
              created_at: now,
              updated_at: now,
              archived_at: null,
              versions: [
                {
                  id: result.version_id,
                  template_id: result.template_id,
                  version_number: result.version_number,
                  storage_path: result.storage_path,
                  file_size_bytes: vars.file.size,
                  parsed_metadata: result.parsed_metadata,
                  uploaded_by: userId,
                  uploaded_at: now,
                },
              ],
            };
            return [optimistic, ...list];
          },
        );
      }
      // Await so the refetch actually lands before the UI settles into its
      // post-upload state — prevents the "just-uploaded template is
      // missing" flash reported in QA.
      await queryClient.invalidateQueries({ queryKey: ["pptx-templates"] });
      // variant:"success" wires in the DS circle-check leading icon (§7.2).
      toast({
        title: "Template uploaded",
        description: "Layouts are ready to use.",
        variant: "success",
      });
    },
    onError: (err) => {
      toast({
        title: "Upload failed",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    },
  });
};

export const useUpsertPptxLayoutHint = () => {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (args: {
      template_version_id: string;
      layout_id: string;
      display_label: string | null;
      usage_hint: string | null;
    }) => {
      if (!userId) throw new Error("Not authenticated");
      const { data, error } = await (supabase as unknown as {
        rpc: (
          name: string,
          args: Record<string, unknown>,
        ) => Promise<{ data: unknown; error: unknown }>;
      }).rpc("pptx_upsert_layout_hint", {
        p_user_id: userId,
        p_template_version_id: args.template_version_id,
        p_layout_id: args.layout_id,
        p_display_label: args.display_label,
        p_usage_hint: args.usage_hint,
      });
      if (error) throw error;
      return data as PptxLayoutHint;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["pptx-layout-hints", vars.template_version_id] });
    },
    onError: (err) => {
      toast({
        title: "Hint save failed",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    },
  });
};

export const useArchivePptxTemplate = () => {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (template_id: string) => {
      if (!userId) throw new Error("Not authenticated");
      const { data, error } = await (supabase as unknown as {
        rpc: (
          name: string,
          args: Record<string, unknown>,
        ) => Promise<{ data: unknown; error: unknown }>;
      }).rpc("pptx_archive_template", {
        p_user_id: userId,
        p_template_id: template_id,
      });
      if (error) throw error;
      // Server returns boolean — false means caller wasn't authorised or
      // the template id doesn't exist. Surface as an error rather than a
      // silent no-op so the UI's optimistic remove doesn't desync.
      if (data === false) {
        throw new Error("Template not found or not in your organisation");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pptx-templates"] });
      toast({ title: "Template archived", variant: "success" });
    },
    onError: (err) => {
      toast({
        title: "Archive failed",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    },
  });
};

export const useDownloadPptxTemplate = () => {
  const { userId } = useAuth();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (version: PptxTemplateVersion) => {
      if (!userId) throw new Error("Not authenticated");
      // Storage signed URLs go through bucket RLS, not the table RLS the
      // pptx_* RPCs solved. The bucket policy in the original migration
      // (20260503000001) is the same get_current_clerk_user_id() pattern,
      // but storage's pooled-connection lifecycle is different — the
      // signed-url path has historically worked while table SELECTs
      // failed. Leaving direct here; if/when this surfaces as a bug we
      // ship a `pptx_signed_download_url` SECURITY DEFINER RPC too.
      const { data, error } = await supabase.storage
        .from("pptx-templates")
        .createSignedUrl(version.storage_path, 300);
      if (error || !data?.signedUrl) throw error ?? new Error("Sign failed");
      return data.signedUrl;
    },
    onError: (err) => {
      toast({
        title: "Download failed",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    },
  });
};
