
import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { toast } from 'sonner';
import { useSlackTokenValidation } from './useSlackTokenValidation';

export interface SlackUser {
  id: string;
  slack_user_id: string;
  display_name: string | null;
  email: string | null;
  avatar_url: string | null;
  is_bot: boolean;
  is_deleted: boolean;
}

export function useSlackUsers(productId?: string) {
  const [users, setUsers] = useState<SlackUser[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user } = useUser();
  const { hasValidToken, needsReauth } = useSlackTokenValidation(productId);

  useEffect(() => {
    if (!productId || !user || !hasValidToken) return;

    const fetchUsers = async () => {
      try {
        setIsLoading(true);
        setError(null);
        await ensureRLSContext(user.id);

        // Check if Slack integration exists
        const { data: integration } = await supabase
          .from('integrations')
          .select('id')
          .eq('product_id', productId)
          .eq('integration_type', 'slack')
          .single();

        if (!integration) {
          setUsers([]);
          return;
        }

        // Fetch cached Slack users from database - limit to top 20 for performance
        const { data: slackUsers, error: fetchError } = await supabase
          .from('slack_users')
          .select('id, slack_user_id, display_name, email, avatar_url, is_bot, is_deleted')
          .eq('integration_id', integration.id)
          .eq('is_deleted', false)
          .eq('is_bot', false)
          .order('display_name')
          .limit(20);

        if (fetchError) throw fetchError;

        setUsers(slackUsers || []);

        // If we have no users, automatically try to sync
        if (!slackUsers || slackUsers.length === 0) {
          console.log('No Slack users found, attempting auto-sync...');
          try {
            await syncUsers(integration.id, false); // Don't show toast for auto-sync
          } catch (syncError) {
            console.log('Auto-sync failed, user can manually sync if needed');
          }
        }
      } catch (err) {
        console.error('Error fetching Slack users:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch users');
        setUsers([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchUsers();
  }, [productId, user, hasValidToken]);

  const syncUsers = async (integrationId: string, showToast = true) => {
    try {
      if (showToast) {
        toast.info('Syncing Slack users...');
      }

      // Call slack-messaging edge function to sync users
      const { data, error } = await supabase.functions.invoke('slack-messaging', {
        body: {
          operation: 'sync_users',
          integration_id: integrationId
        }
      });

      if (error) throw error;

      console.log('Sync response:', data);
      
      if (showToast) {
        toast.success('Slack users synced successfully');
      }

      // Refresh the users list
      const { data: slackUsers, error: fetchError } = await supabase
        .from('slack_users')
        .select('id, slack_user_id, display_name, email, avatar_url, is_bot, is_deleted')
        .eq('integration_id', integrationId)
        .eq('is_deleted', false)
        .eq('is_bot', false)
        .order('display_name')
        .limit(20);

      if (fetchError) throw fetchError;

      setUsers(slackUsers || []);
      return slackUsers || [];
    } catch (err) {
      console.error('Error syncing Slack users:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to sync users';
      setError(errorMessage);
      
      if (showToast) {
        toast.error(`Sync failed: ${errorMessage}`);
      }
      throw err;
    }
  };

  const syncSlackUsers = async () => {
    if (!productId || !user) return;

    try {
      setIsLoading(true);
      setError(null);
      await ensureRLSContext(user.id);

      const { data: integration } = await supabase
        .from('integrations')
        .select('id')
        .eq('product_id', productId)
        .eq('integration_type', 'slack')
        .single();

      if (!integration) {
        throw new Error('No Slack integration found for this product');
      }

      await syncUsers(integration.id, true);
    } catch (err) {
      console.error('Error syncing Slack users:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to sync users';
      setError(errorMessage);
      toast.error(`Sync failed: ${errorMessage}`);
    } finally {
      setIsLoading(false);
    }
  };

  return {
    users,
    isLoading,
    error,
    syncSlackUsers,
    needsReauth
  };
}
