import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

const THUMBNAIL_BUCKET = "pptx-layout-thumbnails";
const SIGNED_TTL_S = 60 * 60; // 1 hour

/**
 * Resolve a signed URL for a layout thumbnail stored in the
 * `pptx-layout-thumbnails` bucket.
 *
 * Storage path is whatever the profiler wrote (typically
 * `<org_id>/<layout_id>.jpg`). RLS scopes reads to org members.
 * Returns null when no path is provided.
 */
export const usePptxLayoutThumbnail = (storagePath: string | null | undefined) => {
  return useQuery({
    queryKey: ["pptx-layout-thumbnail", storagePath ?? null],
    queryFn: async (): Promise<string | null> => {
      if (!storagePath) return null;
      const { data, error } = await supabase.storage
        .from(THUMBNAIL_BUCKET)
        .createSignedUrl(storagePath, SIGNED_TTL_S);
      if (error || !data?.signedUrl) {
        console.warn("[usePptxLayoutThumbnail] sign URL failed:", error);
        return null;
      }
      return data.signedUrl;
    },
    enabled: !!storagePath,
    staleTime: SIGNED_TTL_S * 1000 * 0.8, // refresh shortly before TTL expires
  });
};
