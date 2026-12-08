import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@clerk/clerk-react";
import { ensureRLSContext } from "@/lib/supabaseRLS";
import { useToast } from "@/hooks/use-toast";
import { useBootstrapWorkspace } from "./useBootstrapWorkspace";

export type BuyerRoomTemplate = {
  id: string;
  organization_id: string;
  name: string;
  template_type: 'new_product' | 'feature' | 'renewal' | 'expansion';
  description?: string;
  map_template: Array<{
    title: string;
    owner_type: 'seller' | 'buyer' | 'both';
    description?: string;
  }>;
  content_tags: string[];
  is_default: boolean;
  created_at: string;
  updated_at: string;
  created_by?: string;
};

export const useBuyerRoomTemplates = () => {
  const { userId } = useAuth();

  return useQuery({
    queryKey: ["buyer-room-templates", userId],
    queryFn: async (): Promise<BuyerRoomTemplate[]> => {
      if (!userId) throw new Error("User not authenticated");
      
      await ensureRLSContext(userId);
      
      const { data, error } = await supabase
        .from("buyer_room_templates")
        .select("*")
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching buyer room templates:", error);
        throw error;
      }

      return data as BuyerRoomTemplate[];
    },
    enabled: !!userId,
  });
};

export const useCreateBuyerRoomTemplate = () => {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: workspace } = useBootstrapWorkspace();

  return useMutation({
    mutationFn: async (template: Omit<BuyerRoomTemplate, 'id' | 'organization_id' | 'created_at' | 'updated_at' | 'created_by'>) => {
      if (!userId) throw new Error("User not authenticated");
      if (!workspace?.organization_id) throw new Error("Organization context not available");
      
      await ensureRLSContext(userId);
      
      const { data, error } = await supabase
        .from("buyer_room_templates")
        .insert([{
          ...template,
          organization_id: workspace.organization_id,
          created_by: userId,
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["buyer-room-templates"] });
      toast({
        title: "Template created",
        description: "Buyer room template has been created successfully.",
      });
    },
    onError: (error) => {
      console.error("Error creating buyer room template:", error);
      toast({
        title: "Error",
        description: "Failed to create buyer room template. Please try again.",
        variant: "destructive",
      });
    },
  });
};

export const useUpdateBuyerRoomTemplate = () => {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<BuyerRoomTemplate> }) => {
      if (!userId) throw new Error("User not authenticated");
      
      await ensureRLSContext(userId);
      
      const { data, error } = await supabase
        .from("buyer_room_templates")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["buyer-room-templates"] });
      toast({
        title: "Template updated",
        description: "Buyer room template has been updated successfully.",
      });
    },
    onError: (error) => {
      console.error("Error updating buyer room template:", error);
      toast({
        title: "Error",
        description: "Failed to update buyer room template. Please try again.",
        variant: "destructive",
      });
    },
  });
};