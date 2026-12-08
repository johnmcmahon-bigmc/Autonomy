import { useUser } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { useEffect } from 'react';

export function useClerkSupabaseIntegration() {
  const { user } = useUser();

  useEffect(() => {
    if (user) {
      syncUserToSupabase();
    }
  }, [user]);

  const syncUserToSupabase = async () => {
    if (!user) return;

    try {
      // Use SECURITY DEFINER RPC: sets RLS context + upserts in the SAME DB transaction,
      // avoiding the transaction-boundary problem that makes setRLSContext + direct write unreliable.
      const { error } = await supabase.rpc('upsert_profile_for_user' as any, {
        p_user_id: user.id,
        p_email: user.primaryEmailAddress?.emailAddress ?? null,
        p_full_name: user.fullName ?? null,
        p_avatar_url: user.imageUrl ?? null,
      });

      if (error) {
        console.error('Error syncing user to Supabase:', error);
      }
    } catch (error) {
      console.error('Error syncing user to Supabase:', error);
    }
  };

  return {
    syncUserToSupabase
  };
}