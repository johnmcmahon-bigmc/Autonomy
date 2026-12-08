import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@clerk/clerk-react";
import { ensureRLSContext } from "@/lib/supabaseRLS";
import { useToast } from "@/hooks/use-toast";
import { useBootstrapWorkspace } from "./useBootstrapWorkspace";

export type BuyerRoom = {
  id: string;
  room_name: string;
  buyer_company?: string;
  buyer_contacts: Array<{
    name: string;
    role: string;
    email?: string;
  }>;
  deal_id?: string;
  launch_id?: string;
  status: string;
  mutual_action_plan: {
    items?: Array<{
      task: string;
      owner: string;
      dueDate: string;
      completed: boolean;
    }>;
    progress?: number;
  };
  template_data?: any;
  custom_branding?: any;
  access_token?: string;
  expires_at?: string;
  created_at: string;
  updated_at: string;
  created_by?: string;
  organization_id: string;
};

export const useBuyerRooms = () => {
  const { userId } = useAuth();

  return useQuery({
    queryKey: ["buyer-rooms", userId],
    queryFn: async (): Promise<BuyerRoom[]> => {
      if (!userId) throw new Error("User not authenticated");
      
      await ensureRLSContext(userId);
      
      const { data, error } = await supabase
        .from("buyer_rooms")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching buyer rooms:", error);
        throw error;
      }

      return data as BuyerRoom[];
    },
    enabled: !!userId,
  });
};

export const useCreateBuyerRoom = () => {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: workspace } = useBootstrapWorkspace();

  return useMutation({
    mutationFn: async (room: { room_name: string; [key: string]: any }) => {
      if (!userId) throw new Error("User not authenticated");
      if (!workspace?.organization_id) throw new Error("Organization context not available");
      
      await ensureRLSContext(userId);
      
      const { data, error } = await supabase
        .from("buyer_rooms")
        .insert([{
          ...room,
          created_by: userId,
          organization_id: workspace.organization_id,
          access_token: crypto.randomUUID(),
          status: 'active',
          buyer_contacts: room.buyer_contacts || [],
          mutual_action_plan: room.mutual_action_plan || {},
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["buyer-rooms"] });
      toast({
        title: "Buyer room created",
        description: "Your buyer room has been created successfully.",
      });
    },
    onError: (error) => {
      console.error("Error creating buyer room:", error);
      toast({
        title: "Error",
        description: "Failed to create buyer room. Please try again.",
        variant: "destructive",
      });
    },
  });
};

export const useBuyerEngagement = (buyerRoomId: string) => {
  const { userId } = useAuth();

  return useQuery({
    queryKey: ["buyer-engagement", buyerRoomId, userId],
    queryFn: async () => {
      if (!userId) throw new Error("User not authenticated");
      
      await ensureRLSContext(userId);
      
      const { data, error } = await supabase
        .from("buyer_engagement")
        .select("*")
        .eq("buyer_room_id", buyerRoomId)
        .order("engaged_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!userId && !!buyerRoomId,
  });
};