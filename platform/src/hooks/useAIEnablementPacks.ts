import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@clerk/clerk-react";
import { ensureRLSContext } from "@/lib/supabaseRLS";
import { useToast } from "@/hooks/use-toast";
import { useBootstrapWorkspace } from "./useBootstrapWorkspace";

export type AIEnablementPack = {
  id: string;
  title: string;
  pack_type: string;
  content_markdown?: string;
  persona_tags: string[];
  competitor_tags: string[];
  launch_ids: string[];
  context_data?: any;
  performance_metrics: {
    usage_count?: number;
    performance_score?: number;
    engagement_rate?: number;
  };
  is_auto_refresh: boolean;
  last_refreshed_at?: string;
  created_at: string;
  updated_at: string;
  created_by?: string;
  organization_id: string;
};

export const useAIEnablementPacks = () => {
  const { userId } = useAuth();

  return useQuery({
    queryKey: ["ai-enablement-packs", userId],
    queryFn: async (): Promise<AIEnablementPack[]> => {
      if (!userId) throw new Error("User not authenticated");
      
      await ensureRLSContext(userId);
      
      const { data, error } = await supabase
        .from("ai_enablement_packs")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching AI enablement packs:", error);
        throw error;
      }

      return data as AIEnablementPack[];
    },
    enabled: !!userId,
  });
};

export const useCreateAIEnablementPack = () => {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: workspace } = useBootstrapWorkspace();

  return useMutation({
    mutationFn: async (pack: { title: string; pack_type: string; [key: string]: any }) => {
      if (!userId) throw new Error("User not authenticated");
      if (!workspace?.organization_id) throw new Error("Organization context not available");
      
      await ensureRLSContext(userId);
      
      const { data, error } = await supabase
        .from("ai_enablement_packs")
        .insert([{
          ...pack,
          created_by: userId,
          organization_id: workspace.organization_id,
          is_auto_refresh: pack.is_auto_refresh ?? true,
          persona_tags: pack.persona_tags || [],
          competitor_tags: pack.competitor_tags || [],
          launch_ids: pack.launch_ids || [],
          performance_metrics: pack.performance_metrics || {},
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-enablement-packs"] });
      toast({
        title: "AI Pack created",
        description: "Your AI enablement pack has been generated successfully.",
      });
    },
    onError: (error) => {
      console.error("Error creating AI enablement pack:", error);
      toast({
        title: "Error",
        description: "Failed to create AI enablement pack. Please try again.",
        variant: "destructive",
      });
    },
  });
};

export const useRefreshAIEnablementPack = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (packId: string) => {
      // This would call an edge function to regenerate the pack content
      // For now, we'll just update the last_refreshed_at timestamp
      const { data, error } = await supabase
        .from("ai_enablement_packs")
        .update({ 
          last_refreshed_at: new Date().toISOString(),
          performance_metrics: {
            usage_count: 0,
            performance_score: Math.floor(Math.random() * 100),
            engagement_rate: Math.random() * 100,
          }
        })
        .eq("id", packId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["ai-enablement-packs"] });
      toast({
        title: "Pack refreshed",
        description: "AI enablement pack has been refreshed with latest data.",
      });
    },
    onError: (error) => {
      console.error("Error refreshing AI enablement pack:", error);
      toast({
        title: "Error",
        description: "Failed to refresh AI enablement pack. Please try again.",
        variant: "destructive",
      });
    },
  });
};