import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { scoreAgents } from '@/lib/agentSearch';
import type { StarLibraryAgent } from '@/components/discover/AgentLibraryCard';

/**
 * Shared hook for agent search.
 * Fetches all agents from star_library on mount, applies semantic scoring
 * when a query is present, otherwise returns agents by value_score.
 */
export function useAgentSearch() {
  const [query, setQuery] = useState('');
  const [agents, setAgents] = useState<StarLibraryAgent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from('star_library')
      .select('*')
      .order('value_score', { ascending: false })
      .then(({ data }) => {
        setAgents((data as StarLibraryAgent[]) ?? []);
        setLoading(false);
      });
  }, []);

  const results = useMemo(() => {
    const q = query.trim();
    if (!q) return agents;
    return scoreAgents(agents, q);
  }, [agents, query]);

  return {
    /** All agents (unfiltered, sorted by value_score) */
    agents,
    /** Scored/filtered results based on current query */
    results,
    /** Current search query */
    query,
    /** Update search query */
    setQuery,
    /** True while initial data is loading */
    loading,
    /** Total number of agents in the library */
    totalCount: agents.length,
  };
}
