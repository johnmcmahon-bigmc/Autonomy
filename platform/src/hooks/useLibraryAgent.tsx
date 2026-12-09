import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { withRLSContext } from '@/lib/supabaseRLS';

export interface LibraryAgent {
  id: string;
  agent_id: string;
  name: string;
  description: string | null;
  category: string;
  direction: string;
  trigger_type: string;
}

export type AgentRunStatus = 'idle' | 'running' | 'succeeded' | 'failed' | 'awaiting_review';

interface UseLibraryAgentResult {
  loading: boolean;
  libraryAgent: LibraryAgent | null;
  workspaceStarId: string | null;
  isImported: boolean;
  status: AgentRunStatus;
  errorMessage: string | null;
  run: () => Promise<void>;
  refetch: () => Promise<void>;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? 'https://yehjduqagfajkpawevta.supabase.co';

export function useLibraryAgent(libraryAgentId: string | null): UseLibraryAgentResult {
  const { userId, getToken } = useAuth();
  const { workspace } = useAppBootstrap();
  const orgId = workspace?.organization_id ?? null;

  const [libraryAgent, setLibraryAgent] = useState<LibraryAgent | null>(null);
  const [workspaceStarId, setWorkspaceStarId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<AgentRunStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadAgent = useCallback(async () => {
    if (!libraryAgentId || !orgId || !userId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const { data: libRow, error: libErr } = await supabase
        .from('star_library')
        .select('id, agent_id, name, description, category, direction, trigger_type')
        .eq('agent_id', libraryAgentId)
        .single();

      if (libErr || !libRow) {
        setLibraryAgent(null);
        setWorkspaceStarId(null);
        return;
      }

      setLibraryAgent(libRow as LibraryAgent);

      await withRLSContext(userId, async () => {
        const { data: defRow } = await supabase
          .from('star_definitions')
          .select('id')
          .eq('organization_id', orgId)
          .eq('from_library_id', libRow.id)
          .maybeSingle();

        setWorkspaceStarId((defRow as any)?.id ?? null);
      });
    } catch (err: any) {
      console.error('Error loading library agent:', err);
      setErrorMessage(err.message || 'Failed to load agent');
    } finally {
      setLoading(false);
    }
  }, [libraryAgentId, orgId, userId]);

  useEffect(() => {
    loadAgent();
  }, [loadAgent]);

  const run = useCallback(async () => {
    if (!workspaceStarId || !userId) {
      setErrorMessage('This agent needs to be imported into your workspace from Discover before it can run.');
      return;
    }

    setStatus('running');
    setErrorMessage(null);

    try {
      const token = await getToken();
      const response = await fetch(`${SUPABASE_URL}/functions/v1/star-executor`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token ?? ''}`,
        },
        body: JSON.stringify({ star_id: workspaceStarId, user_id: userId }),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`star-executor failed (${response.status}): ${errText}`);
      }

      const result = await response.json();
      if (result?.status === 'awaiting_review') {
        setStatus('awaiting_review');
      } else {
        setStatus('succeeded');
      }
    } catch (err: any) {
      console.error('Error running library agent:', err);
      setErrorMessage(err.message || 'Failed to run agent');
      setStatus('failed');
    }
  }, [workspaceStarId, userId, getToken]);

  return {
    loading,
    libraryAgent,
    workspaceStarId,
    isImported: workspaceStarId !== null,
    status,
    errorMessage,
    run,
    refetch: loadAgent,
  };
}
