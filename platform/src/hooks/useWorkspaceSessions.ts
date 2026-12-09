import { useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export interface WorkspaceSession {
  id: string;
  user_id: string;
  organization_id: string | null;
  title: string;
  star_id: string | null;
  workspace_mode: string;
  canvas_data: any;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
  // Added by migration 20260512 — denormalised for the My Chats redesign
  // so list rendering doesn't need a per-row join. Optional in TS so older
  // generated rows / tests without these fields still type-check.
  message_count?: number;
  latest_answer_preview?: string | null;
  // Added by migration 20260513 — list of integration display names this
  // thread has touched (extracted from message tool_calls). Powers the
  // app-icon badges on every chat card.
  apps_used?: string[];
  // Added by migration 20260518 — running total of credits consumed by
  // this thread (token-based pricing). Maintained by the edge function via
  // workspace_increment_session_credits(). Powers the "X credits used"
  // chip on every chat card.
  credits_used?: number;
}

/**
 * Single agent-opportunity row — sessions surfaced as candidates to turn
 * into an automated agent. Backed by `workspace_agent_opportunities` RPC
 * (added in migration 20260513).
 */
export interface AgentOpportunity {
  session_id: string;
  title: string;
  message_count: number;
  similar_session_count: number;
  preview: string | null;
  apps_used: string[];
  reason: string;
  confidence: 'high' | 'medium' | 'low';
  updated_at: string;
}

export interface WorkspaceChatStats {
  chats_total: number;
  pinned_count: number;
  chats_this_week: number;
  chats_last_week: number;
  messages_this_week: number;
  messages_last_week: number;
  most_active_session_id: string | null;
  most_active_session_msgs: number | null;
  hourly_messages_24h: number[];
}

interface WorkspaceMessage {
  id: string;
  session_id: string;
  role: string;
  content: string;
  tool_calls: any;
  parts: any;
  created_at: string;
}

export interface ChatSearchHit {
  id: string;
  title: string;
  workspace_mode: string;
  is_pinned: boolean;
  updated_at: string;
  snippet: string | null;
}

/**
 * Workspace chat history hook.
 *
 * IMPORTANT: All persistence goes through SECURITY-INVOKER RPCs that set
 * `app.current_user_id` *inside the same transaction* as the operation.
 * This is required because Supabase's PostgREST runs each request on a
 * pooled connection, so a previously-set `set_clerk_user_context` call from
 * a different connection wouldn't apply, and the RLS policies on
 * `workspace_sessions` / `workspace_messages` would silently filter
 * everything out (which is what was making "no chats" appear after sending
 * messages). See migration `workspace_*` RPCs.
 */
export function useWorkspaceSessions() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id;

  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ['workspace-sessions', userId],
    queryFn: async () => {
      if (!userId) return [];
      const { data, error } = await (supabase as any).rpc('workspace_list_sessions', {
        p_user_id: userId,
        p_limit: 50,
      });
      // Diagnostic logging — when My Chats reports "no chats yet" but we know
      // the user has been chatting, it's almost always one of: (a) the
      // SECURITY-DEFINER migration hasn't been pushed yet so the RPC
      // silent-RLS-filters to 0 rows; (b) the user_id passed differs from
      // the one stamped on the row (workspace switch / impersonation).
      // Logging both the user_id and the row count makes diagnosis a
      // single console glance instead of a Supabase dashboard hunt.
      console.info('[workspace-sessions] list', {
        userId,
        rowCount: Array.isArray(data) ? data.length : 0,
        error: error ? { code: error.code, message: error.message } : null,
      });
      if (error) throw error;
      return (data || []) as WorkspaceSession[];
    },
    enabled: !!userId,
  });

  const createSession = useMutation({
    mutationFn: async (params: { title?: string; workspaceMode?: string }) => {
      if (!userId) throw new Error('Not authenticated');
      // Default to 'agent' (not 'chat') — the workspace_mode column drives
      // which shell the workspace renders on resume; 'chat' is a stale
      // legacy value that resolves to neither 'agent' nor 'question'.
      const { data, error } = await (supabase as any).rpc('workspace_create_session', {
        p_user_id: userId,
        p_title: params.title || 'New Chat',
        p_workspace_mode: params.workspaceMode || 'agent',
      });
      if (error) {
        console.error('[useWorkspaceSessions] workspace_create_session failed:', error);
        throw error;
      }
      return data as WorkspaceSession;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['workspace-sessions'] }),
  });

  const saveMessage = useCallback(
    async (
      sessionId: string,
      role: string,
      content: string,
      toolCalls?: any,
      parts?: any,
    ) => {
      if (!userId) return;
      const { error } = await (supabase as any).rpc('workspace_save_message', {
        p_user_id: userId,
        p_session_id: sessionId,
        p_role: role,
        p_content: content,
        p_tool_calls: toolCalls ?? null,
        p_parts: parts ?? null,
      });
      if (error) {
        console.error('Failed to save message:', error);
      } else {
        // Bump the sessions list so the just-touched chat surfaces at the top.
        queryClient.invalidateQueries({ queryKey: ['workspace-sessions'] });
      }
    },
    [userId, queryClient],
  );

  const loadMessages = useCallback(
    async (sessionId: string): Promise<WorkspaceMessage[]> => {
      if (!userId) return [];
      const { data, error } = await (supabase as any).rpc('workspace_load_messages', {
        p_user_id: userId,
        p_session_id: sessionId,
      });
      if (error) throw error;
      return (data || []) as WorkspaceMessage[];
    },
    [userId],
  );

  const updateSessionTitle = useCallback(
    async (sessionId: string, title: string) => {
      if (!userId) return;
      const { error } = await (supabase as any).rpc('workspace_update_session_title', {
        p_user_id: userId,
        p_session_id: sessionId,
        p_title: title,
      });
      if (error) {
        console.error('Failed to update session title:', error);
        return;
      }
      queryClient.invalidateQueries({ queryKey: ['workspace-sessions'] });
    },
    [userId, queryClient],
  );

  const togglePin = useCallback(
    async (sessionId: string, pinned?: boolean): Promise<WorkspaceSession | null> => {
      if (!userId) return null;
      const { data, error } = await (supabase as any).rpc('workspace_toggle_session_pin', {
        p_user_id: userId,
        p_session_id: sessionId,
        p_pinned: pinned ?? null,
      });
      if (error) {
        console.error('Failed to toggle pin:', error);
        return null;
      }
      queryClient.invalidateQueries({ queryKey: ['workspace-sessions'] });
      return data as WorkspaceSession;
    },
    [userId, queryClient],
  );

  const deleteSession = useCallback(
    async (sessionId: string): Promise<boolean> => {
      if (!userId) return false;
      const { data, error } = await (supabase as any).rpc('workspace_delete_session', {
        p_user_id: userId,
        p_session_id: sessionId,
      });
      if (error) {
        console.error('Failed to delete session:', error);
        return false;
      }
      queryClient.invalidateQueries({ queryKey: ['workspace-sessions'] });
      return data as boolean;
    },
    [userId, queryClient],
  );

  const searchChats = useCallback(
    async (query: string, limit = 20): Promise<ChatSearchHit[]> => {
      if (!userId) return [];
      const trimmed = query.trim();
      if (!trimmed) return [];
      const { data, error } = await (supabase as any).rpc('workspace_search_chats', {
        p_user_id: userId,
        p_query: trimmed,
        p_limit: limit,
      });
      if (error) {
        console.error('Failed to search chats:', error);
        return [];
      }
      return (data || []) as ChatSearchHit[];
    },
    [userId],
  );

  return {
    sessions,
    isLoading,
    createSession,
    saveMessage,
    loadMessages,
    updateSessionTitle,
    togglePin,
    deleteSession,
    searchChats,
  };
}

/**
 * Aggregate stats for the My Chats Insights panel.
 *
 * Backed by the `workspace_chat_stats(p_user_id)` RPC introduced in migration
 * `20260512000001_workspace_chat_metrics.sql`. Returns a single row, so we
 * pick `[0]` and fall back to a zero-row when the user has no chats yet
 * (rather than letting consumers handle the empty array shape).
 */
export function useWorkspaceChatStats() {
  const { user } = useAuth();
  const userId = user?.id;

  const { data, isLoading } = useQuery({
    queryKey: ['workspace-chat-stats', userId],
    queryFn: async (): Promise<WorkspaceChatStats> => {
      if (!userId) {
        return {
          chats_total: 0,
          pinned_count: 0,
          chats_this_week: 0,
          chats_last_week: 0,
          messages_this_week: 0,
          messages_last_week: 0,
          most_active_session_id: null,
          most_active_session_msgs: null,
          hourly_messages_24h: Array(24).fill(0),
        };
      }
      const { data, error } = await (supabase as any).rpc('workspace_chat_stats', {
        p_user_id: userId,
      });
      if (error) {
        console.error('[useWorkspaceChatStats] RPC failed:', error);
        throw error;
      }
      const row = Array.isArray(data) && data.length > 0 ? data[0] : null;
      return {
        chats_total: row?.chats_total ?? 0,
        pinned_count: row?.pinned_count ?? 0,
        chats_this_week: row?.chats_this_week ?? 0,
        chats_last_week: row?.chats_last_week ?? 0,
        messages_this_week: row?.messages_this_week ?? 0,
        messages_last_week: row?.messages_last_week ?? 0,
        most_active_session_id: row?.most_active_session_id ?? null,
        most_active_session_msgs: row?.most_active_session_msgs ?? null,
        hourly_messages_24h: row?.hourly_messages_24h ?? Array(24).fill(0),
      };
    },
    enabled: !!userId,
    // The stats RPC scans every message — refresh on a slower cadence than
    // the sessions list to avoid hammering it on every pin/save invalidation.
    staleTime: 60_000,
  });

  return { stats: data, isLoading };
}

/**
 * Top agent opportunities — threads that look like they should be agents,
 * either because the user keeps asking the same question or because a
 * single thread has grown long enough to warrant scheduled re-runs.
 *
 * Backed by `workspace_agent_opportunities(p_user_id)` (migration 20260513).
 * The RPC returns up to 3 rows ranked by similar-thread count first,
 * message count second.
 */
export function useAgentOpportunities() {
  const { user } = useAuth();
  const userId = user?.id;

  const { data = [], isLoading } = useQuery({
    queryKey: ['workspace-agent-opportunities', userId],
    queryFn: async (): Promise<AgentOpportunity[]> => {
      if (!userId) return [];
      const { data, error } = await (supabase as any).rpc('workspace_agent_opportunities', {
        p_user_id: userId,
      });
      if (error) {
        console.error('[useAgentOpportunities] RPC failed:', error);
        return [];
      }
      return (data || []) as AgentOpportunity[];
    },
    enabled: !!userId,
    // Like the stats RPC, this scans every session — slower cadence is
    // fine since opportunities don't change between sends.
    staleTime: 60_000,
  });

  return { opportunities: data, isLoading };
}
