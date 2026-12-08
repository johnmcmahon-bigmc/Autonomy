import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@clerk/clerk-react";
import { ensureRLSContext } from "@/lib/supabaseRLS";
import { useToast } from "@/hooks/use-toast";

export type MapItem = {
  id: string;
  buyer_room_id: string;
  title: string;
  description?: string;
  owner_type: 'seller' | 'buyer' | 'both';
  owner_name?: string;
  due_date?: string;
  completed: boolean;
  completed_at?: string;
  completed_by?: string;
  order_index: number;
  metadata: Record<string, any>;
  created_at: string;
  updated_at: string;
};

export const useMapItems = (buyerRoomId: string) => {
  const { userId } = useAuth();

  return useQuery({
    queryKey: ["map-items", buyerRoomId, userId],
    queryFn: async (): Promise<MapItem[]> => {
      if (!userId) throw new Error("User not authenticated");
      
      await ensureRLSContext(userId);
      
      const { data, error } = await supabase
        .from("map_items")
        .select("*")
        .eq("buyer_room_id", buyerRoomId)
        .order("order_index", { ascending: true });

      if (error) {
        console.error("Error fetching MAP items:", error);
        throw error;
      }

      return data as MapItem[];
    },
    enabled: !!userId && !!buyerRoomId,
  });
};

export const useCreateMapItem = () => {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (item: Omit<MapItem, 'id' | 'created_at' | 'updated_at'>) => {
      if (!userId) throw new Error("User not authenticated");
      
      await ensureRLSContext(userId);
      
      const { data, error } = await supabase
        .from("map_items")
        .insert([item])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["map-items", data.buyer_room_id] });
      queryClient.invalidateQueries({ queryKey: ["buyer-rooms"] });
      toast({
        title: "Task added",
        description: "New MAP task has been added successfully.",
      });
    },
    onError: (error) => {
      console.error("Error creating MAP item:", error);
      toast({
        title: "Error",
        description: "Failed to create MAP task. Please try again.",
        variant: "destructive",
      });
    },
  });
};

export const useUpdateMapItem = () => {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<MapItem> }) => {
      if (!userId) throw new Error("User not authenticated");
      
      await ensureRLSContext(userId);
      
      // If completing a task, add completion metadata
      if (updates.completed && !updates.completed_at) {
        updates.completed_at = new Date().toISOString();
        updates.completed_by = userId;
      }
      
      const { data, error } = await supabase
        .from("map_items")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["map-items", data.buyer_room_id] });
      queryClient.invalidateQueries({ queryKey: ["buyer-rooms"] });
      
      // Show different toast based on completion status
      if (data.completed) {
        toast({
          title: "Task completed",
          description: `"${data.title}" has been marked as completed.`,
        });
      } else {
        toast({
          title: "Task updated",
          description: "MAP task has been updated successfully.",
        });
      }
    },
    onError: (error) => {
      console.error("Error updating MAP item:", error);
      toast({
        title: "Error",
        description: "Failed to update MAP task. Please try again.",
        variant: "destructive",
      });
    },
  });
};

export const useDeleteMapItem = () => {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!userId) throw new Error("User not authenticated");
      
      await ensureRLSContext(userId);
      
      const { error } = await supabase
        .from("map_items")
        .delete()
        .eq("id", id);

      if (error) throw error;
      return id;
    },
    onSuccess: (_, id) => {
      // Invalidate queries for all buyer rooms since we don't know which room this item belonged to
      queryClient.invalidateQueries({ queryKey: ["map-items"] });
      queryClient.invalidateQueries({ queryKey: ["buyer-rooms"] });
      toast({
        title: "Task deleted",
        description: "MAP task has been deleted successfully.",
      });
    },
    onError: (error) => {
      console.error("Error deleting MAP item:", error);
      toast({
        title: "Error",
        description: "Failed to delete MAP task. Please try again.",
        variant: "destructive",
      });
    },
  });
};

export const useReorderMapItems = () => {
  const { userId } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ items }: { items: { id: string; order_index: number }[] }) => {
      if (!userId) throw new Error("User not authenticated");
      
      await ensureRLSContext(userId);
      
      // Update all items in parallel
      const updates = items.map(item => 
        supabase
          .from("map_items")
          .update({ order_index: item.order_index })
          .eq("id", item.id)
      );
      
      const results = await Promise.all(updates);
      
      // Check for errors
      const errors = results.filter(result => result.error);
      if (errors.length > 0) {
        throw new Error(`Failed to reorder ${errors.length} items`);
      }
      
      return items;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["map-items"] });
      toast({
        title: "Tasks reordered",
        description: "MAP tasks have been reordered successfully.",
      });
    },
    onError: (error) => {
      console.error("Error reordering MAP items:", error);
      toast({
        title: "Error",
        description: "Failed to reorder MAP tasks. Please try again.",
        variant: "destructive",
      });
    },
  });
};