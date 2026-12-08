import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useUser } from '@clerk/clerk-react';
import { ensureRLSContext } from '@/lib/supabaseRLS';

interface TokenValidationResult {
  hasValidToken: boolean;
  isLoading: boolean;
  error: string | null;
  needsReauth: boolean;
}

export function useSlackTokenValidation(productId?: string): TokenValidationResult {
  const [hasValidToken, setHasValidToken] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);
  const { user } = useUser();

  useEffect(() => {
    if (!productId || !user) return;

    const validateToken = async () => {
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
          setHasValidToken(false);
          setNeedsReauth(false);
          return;
        }

        // Check if integration has valid token
        const { data, error } = await supabase.functions.invoke('slack-messaging', {
          body: {
            operation: 'has_token',
            integration_id: integration.id
          }
        });

        if (error) {
          console.error('Token validation error:', error);
          setError(error.message);
          setHasValidToken(false);
          setNeedsReauth(true);
          return;
        }

        setHasValidToken(data?.has_token || false);
        setNeedsReauth(!data?.has_token);
        setError(null);

      } catch (err) {
        console.error('Error validating Slack token:', err);
        setError(err instanceof Error ? err.message : 'Failed to validate token');
        setHasValidToken(false);
        setNeedsReauth(true);
      } finally {
        setIsLoading(false);
      }
    };

    validateToken();
  }, [productId, user]);

  return {
    hasValidToken,
    isLoading,
    error,
    needsReauth
  };
}