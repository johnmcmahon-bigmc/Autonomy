import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { toast } from 'sonner';

interface Integration {
  id: string;
  product_id: string;
  integration_type: string;
  created_at: string;
  updated_at: string;
}

export function useIntegrations(productId?: string) {
  const { user } = useUser();
  const queryClient = useQueryClient();

  // Query for all integrations for a product
  const {
    data: integrations,
    isLoading,
    error,
    refetch,
    isFetching
  } = useQuery({
    queryKey: ['integrations', productId],
    queryFn: async (): Promise<Integration[]> => {
      if (!productId || !user?.id) return [];

      // Use RPC so user_id is passed directly — avoids session-config loss
      // across pooled Supabase connections (same pattern as star_definitions).
      const { data, error } = await supabase
        .rpc('get_integrations_for_product' as any, {
          p_user_id:    user.id,
          p_product_id: productId,
        });

      if (error) {
        console.error('[integrations] Error fetching integrations:', error);
        throw error;
      }

      return (data as Integration[]) || [];
    },
    enabled: !!(productId && user?.id),
    staleTime: 30000, // Consider data fresh for 30 seconds
    gcTime: 300000, // Keep in cache for 5 minutes
    placeholderData: (previousData) => previousData, // Keep previous data while refetching
  });

  // Derived state - only compute when data is defined
  const connectedTypes = new Set(integrations?.map(int => int.integration_type) || []);
  const slackIntegration = integrations?.find(int => int.integration_type === 'slack');
  const isSlackConnected = !!slackIntegration;

  // Set up real-time subscription for integrations
  useEffect(() => {
    if (!productId || !user?.id) return;

    const channel = supabase
      .channel('integration-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'integrations',
          filter: `product_id=eq.${productId}`
        },
        (payload) => {
          console.log('Integration change detected:', payload);
          // Invalidate and refetch the integrations query
          queryClient.invalidateQueries({ queryKey: ['integrations', productId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [productId, user?.id, queryClient]);

  // Mutation to create integration
  const createIntegrationMutation = useMutation({
    mutationFn: async ({ productId, integrationType }: { productId: string; integrationType: string }) => {
      if (!user?.id) throw new Error('User not authenticated');
      
      await ensureRLSContext(user.id);

      const { data, error } = await supabase
        .from('integrations')
        .insert([{ 
          product_id: productId, 
          integration_type: integrationType 
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      // Update the cache immediately
      queryClient.setQueryData(['integrations', productId], (old: Integration[] = []) => [
        ...old,
        data
      ]);
      
      toast.success(`${data.integration_type} integration connected successfully`);
    },
    onError: (error: any) => {
      console.error('Error creating integration:', error);
      toast.error(`Failed to connect integration: ${error.message}`);
    }
  });

  // Mutation to delete integration
  const deleteIntegrationMutation = useMutation({
    mutationFn: async ({ integrationId, integrationType }: { integrationId: string; integrationType: string }) => {
      if (!user?.id) throw new Error('User not authenticated');
      
      await ensureRLSContext(user.id);

      const { error } = await supabase
        .from('integrations')
        .delete()
        .eq('id', integrationId);

      if (error) throw error;
      return { integrationId, integrationType };
    },
    onSuccess: (variables) => {
      // Update the cache immediately
      queryClient.setQueryData(['integrations', productId], (old: Integration[] = []) => 
        old.filter(int => int.id !== variables.integrationId)
      );
      
      toast.success(`${variables.integrationType} integration disconnected successfully`);
    },
    onError: (error: any) => {
      console.error('Error deleting integration:', error);
      toast.error(`Failed to disconnect integration: ${error.message}`);
    }
  });

  // Helper functions
  const connectIntegration = async (integrationType: string) => {
    if (!productId) {
      toast.error('Please select a product first');
      return;
    }
    
    // For Slack, use OAuth flow instead of direct integration creation
    if (integrationType === 'slack') {
      try {
        const { data, error } = await supabase.functions.invoke('slack-oauth', {
          body: { product_id: productId }
        });

        if (error) {
          console.error('Slack OAuth error:', error);
          toast.error('Failed to start Slack OAuth flow');
          return;
        }

        // Redirect to Slack OAuth
        window.location.href = data.auth_url;
      } catch (error) {
        console.error('Slack OAuth error:', error);
        toast.error('Failed to start Slack OAuth flow');
      }
      return;
    }

    // For LinkedIn, use OAuth flow
    if (integrationType === 'linkedin') {
      try {
        const { data, error } = await supabase.functions.invoke('linkedin-oauth', {
          body: { product_id: productId }
        });

        if (error) {
          console.error('LinkedIn OAuth error:', error);
          toast.error('Failed to start LinkedIn OAuth flow');
          return;
        }

        window.location.href = data.auth_url;
      } catch (error) {
        console.error('LinkedIn OAuth error:', error);
        toast.error('Failed to start LinkedIn OAuth flow');
      }
      return;
    }
    
    createIntegrationMutation.mutate({ productId, integrationType });
  };

  const disconnectIntegration = (integrationType: string) => {
    const integration = integrations.find(int => int.integration_type === integrationType);
    if (!integration) {
      toast.error('Integration not found');
      return;
    }
    
    deleteIntegrationMutation.mutate({ 
      integrationId: integration.id, 
      integrationType 
    });
  };

  const toggleSlackIntegration = async (enabled: boolean) => {
    if (enabled && !isSlackConnected) {
      await connectIntegration('slack');
    } else if (!enabled && isSlackConnected && slackIntegration) {
      deleteIntegrationMutation.mutate({ 
        integrationId: slackIntegration.id, 
        integrationType: 'slack' 
      });
    }
  };

  return {
    integrations: integrations || [],
    connectedTypes,
    isSlackConnected,
    slackIntegration,
    isLoading,
    isFetching,
    error,
    refetch,
    connectIntegration,
    disconnectIntegration,
    toggleSlackIntegration,
    isConnecting: createIntegrationMutation.isPending,
    isDisconnecting: deleteIntegrationMutation.isPending,
  };
}