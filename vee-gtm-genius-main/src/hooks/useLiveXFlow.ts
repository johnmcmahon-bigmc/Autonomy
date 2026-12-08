import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * Keep XFlow live while an execution progresses or is resumed after human
 * review. Realtime is primary; existing query polling remains the fallback.
 */
export function useLiveXFlow(executionId: string | null | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!executionId) return;
    const invalidate = () => {
      queryClient.invalidateQueries({ queryKey: ['flow-xflow', executionId] });
      queryClient.invalidateQueries({ queryKey: ['star-executions'] });
      queryClient.invalidateQueries({ queryKey: ['execution-observability', executionId] });
      queryClient.invalidateQueries({ queryKey: ['case-workspace'] });
    };

    const channel = supabase
      .channel(`xflow:${executionId}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'node_executions', filter: `execution_id=eq.${executionId}`,
      }, invalidate)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'star_executions', filter: `id=eq.${executionId}`,
      }, invalidate)
      .subscribe();

    return () => { void supabase.removeChannel(channel); };
  }, [executionId, queryClient]);
}
