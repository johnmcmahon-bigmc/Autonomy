import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@clerk/clerk-react";
import { ensureRLSContext } from "@/lib/supabaseRLS";
import { useToast } from "@/hooks/use-toast";
import { useBootstrapWorkspace } from "./useBootstrapWorkspace";

export type EnablementAsset = {
  id: string;
  title: string;
  description?: string;
  file_type: string;
  file_url?: string;
  tags?: string[];
  persona_tags?: string[];
  stage_tags?: string[];
  competitor_tags?: string[];
  launch_ids?: string[];
  view_count?: number;
  download_count?: number;
  file_size?: number;
  expires_at?: string;
  is_active?: boolean;
  gamma_id?: string;
  gamma_url?: string;
  thumbnail_url?: string;
  source_star_id?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  created_by?: string;
  organization_id: string;
};

export const useEnablementAssets = () => {
  const { userId } = useAuth();
  const { toast } = useToast();

  return useQuery({
    queryKey: ["enablement-assets", userId],
    queryFn: async (): Promise<EnablementAsset[]> => {
      if (!userId) throw new Error("User not authenticated");
      
      await ensureRLSContext(userId);
      
      const { data, error } = await supabase
        .from("enablement_assets")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching enablement assets:", error);
        throw error;
      }

      return data;
    },
    enabled: !!userId,
  });
};

export const useCreateEnablementAsset = () => {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: workspace } = useBootstrapWorkspace();

  return useMutation({
    mutationFn: async (asset: { title: string; file_type: string; [key: string]: any }) => {
      if (!userId) throw new Error("User not authenticated");
      if (!workspace?.organization_id) throw new Error("Organization context not available");
      
      await ensureRLSContext(userId);
      
      const { data, error } = await supabase
        .from("enablement_assets")
        .insert([{
          ...asset,
          created_by: userId,
          organization_id: workspace.organization_id,
          is_active: true,
          view_count: 0,
          download_count: 0,
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["enablement-assets"] });
      toast({
        title: "Asset created",
        description: "Your enablement asset has been created successfully.",
      });
    },
    onError: (error) => {
      console.error("Error creating enablement asset:", error);
      toast({
        title: "Error",
        description: "Failed to create enablement asset. Please try again.",
        variant: "destructive",
      });
    },
  });
};

export const useUploadAssetFile = () => {
  const { userId } = useAuth();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ file, assetId }: { file: File; assetId?: string }) => {
      if (!userId) throw new Error("User not authenticated");

      const fileExt = file.name.split('.').pop();
      const fileName = `${assetId || Date.now()}.${fileExt}`;
      const filePath = `${userId}/${fileName}`;

      const { data, error } = await supabase.storage
        .from("enablement-assets")
        .upload(filePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (error) throw error;

      const { data: { publicUrl } } = supabase.storage
        .from("enablement-assets")
        .getPublicUrl(filePath);

      return {
        path: data.path,
        url: publicUrl,
      };
    },
    onError: (error) => {
      console.error("Error uploading file:", error);
      toast({
        title: "Upload failed",
        description: "Failed to upload file. Please try again.",
        variant: "destructive",
      });
    },
  });
};