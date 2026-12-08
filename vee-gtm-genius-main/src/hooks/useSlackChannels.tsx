import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useSlackTokenValidation } from './useSlackTokenValidation';

interface SlackChannel {
  id: string;
  name: string;
}

export function useSlackChannels(productId?: string) {
  const [channels, setChannels] = useState<SlackChannel[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user } = useUser();
  const { hasValidToken, needsReauth } = useSlackTokenValidation(productId);

  useEffect(() => {
    if (!productId || !user || !hasValidToken) return;

    const fetchChannels = async () => {
      try {
        setIsLoading(true);
        await ensureRLSContext(user.id);

        // Check if Slack integration exists
        const { data: integration } = await supabase
          .from('integrations')
          .select('id')
          .eq('product_id', productId)
          .eq('integration_type', 'slack')
          .single();

        if (!integration) {
          setChannels([]);
          return;
        }

        // Call slack-messaging edge function to list channels
        const { data, error } = await supabase.functions.invoke('slack-messaging', {
          body: {
            operation: 'list_channels',
            integration_id: integration.id
          }
        });

        if (error) {
          if (error.message?.includes('invalid_auth') || error.message?.includes('needs_reauth')) {
            setError('Slack integration needs to be reconnected. Please check your integration settings.');
          } else {
            throw error;
          }
          return;
        }

        setChannels(data?.channels || []);
      } catch (err) {
        console.error('Error fetching Slack channels:', err);
        setError(err instanceof Error ? err.message : 'Failed to fetch channels');
        setChannels([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchChannels();
  }, [productId, user, hasValidToken]);

  return {
    channels,
    isLoading,
    error,
    needsReauth
  };
}