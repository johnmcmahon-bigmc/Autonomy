import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@clerk/clerk-react";

export type WorkspaceRole = 'owner' | 'admin' | 'member' | 'guest';
export type TeamRole = 'owner' | 'admin' | 'member' | 'guest';

export interface TeamRoleAssignment {
  team_id: string;
  team_name: string;
  role: TeamRole;
}

export type WorkspaceContext = {
  organization_id: string;
  organization_name: string;
  team_id: string;
  team_name: string;
  portfolio_id: string;
  portfolio_name: string;
  current_product_id: string;
  current_product_name: string;
  current_product_description?: string;
  onboarding_completed: boolean;
  onboarding_organization_setup: boolean;
  onboarding_document_upload: boolean;
  onboarding_integration_setup: boolean;
  onboarding_prompt_execution: boolean;
};

export const useBootstrapWorkspace = () => {
  const { userId } = useAuth();

  return useQuery({
    queryKey: ["bootstrap-workspace", userId],
    queryFn: async (): Promise<WorkspaceContext> => {
      if (!userId) throw new Error("User not authenticated");
      
      const { data, error } = await supabase
        .rpc("bootstrap_workspace", { p_user_id: userId });

      if (error) {
        console.error("Error bootstrapping workspace:", error);
        throw error;
      }

      if (!data || data.length === 0) {
        throw new Error("No workspace data returned");
      }

      return data[0] as WorkspaceContext;
    },
    enabled: !!userId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });
};