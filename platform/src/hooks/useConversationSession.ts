import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@clerk/clerk-react';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import type { ConversationEvent } from '@/lib/conversation/runtimeEvents';
import type { ConversationUiAction, ResidentCompletionPayload } from '@/lib/conversation/uiActions';
import { extractRuntimeError } from '@/lib/conversationRuntimeErrors';

export interface ConversationMessage {
  id: string;
  direction: 'inbound' | 'outbound';
  channel: string;
  content: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

interface RuntimeResponse {
  session_id: string;
  task_id?: string;
  star_execution_id?: string | null;
  messages: ConversationMessage[];
  ui_actions?: ConversationUiAction[];
  completion?: ResidentCompletionPayload;
  state?: { phase?: string; procedure_key?: string; contract_version?: number };
  assurance?: Record<string, unknown>;
  error?: string;
}

function completionFromMessages(messages: ConversationMessage[]): ResidentCompletionPayload | null {
  for (const message of [...messages].reverse()) {
    const completion = message.metadata?.resident_completion;
    if (completion && typeof completion === 'object') return completion as ResidentCompletionPayload;
  }
  return null;
}

function runtimeV3Unavailable(message: string) {
  const value = message.toLowerCase();
  return value.includes('failed to send a request to the edge function')
    || value.includes('function not found')
    || value.includes('requested function was not found')
    || value.includes('404');
}

/**
 * v3 adds connector-aware resident interactions, but a missing v3 deployment
 * must not make every resident Service unusable. Only deployment/transport
 * absence falls back to v2; an application error returned by v3 is preserved.
 */
async function invokeConversationRuntime(body: Record<string, unknown>): Promise<RuntimeResponse> {
  const v3 = await supabase.functions.invoke('conversation-runtime-v3', { body });
  if (!v3.error) return v3.data as RuntimeResponse;

  const v3Message = await extractRuntimeError(v3.error);
  if (!runtimeV3Unavailable(v3Message)) throw new Error(v3Message);

  console.warn('[useConversationSession] conversation-runtime-v3 unavailable; falling back to v2');
  const v2 = await supabase.functions.invoke('conversation-runtime-v2', { body });
  if (v2.error) throw new Error(await extractRuntimeError(v2.error));
  return v2.data as RuntimeResponse;
}

export function useConversationSession(organizationId: string | undefined, serviceAreaSlug: string | undefined) {
  const { userId } = useAuth();
  const citizenIdentifier = useRef(`preview-${crypto.randomUUID()}`).current;
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [uiActions, setUiActions] = useState<ConversationUiAction[]>([]);
  const [status, setStatus] = useState<string>('active');
  const [matchedProcedureKey, setMatchedProcedureKey] = useState<string | null>(null);
  const [contractVersion, setContractVersion] = useState<number | null>(null);
  const [starExecutionId, setStarExecutionId] = useState<string | null>(null);
  const [executionStatus, setExecutionStatus] = useState<string | null>(null);
  const [completion, setCompletion] = useState<ResidentCompletionPayload | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendEvent = useCallback(async (event: ConversationEvent) => {
    if (!organizationId || !serviceAreaSlug) return;
    setSending(true);
    setError(null);
    try {
      const result = await invokeConversationRuntime({
        organization_id: organizationId,
        service_area_slug: serviceAreaSlug,
        channel: 'web',
        citizen_identifier: citizenIdentifier,
        session_id: sessionId ?? undefined,
        event: { ...event, taskId: 'taskId' in event ? event.taskId : taskId ?? undefined },
      });
      if (result.error) throw new Error(result.error);

      const nextMessages = result.messages ?? [];
      setSessionId(result.session_id);
      setTaskId(result.task_id ?? taskId);
      setMessages(nextMessages);
      setUiActions(result.ui_actions ?? []);
      setStatus(result.state?.phase ?? 'active');
      setMatchedProcedureKey(result.state?.procedure_key ?? null);
      setContractVersion(result.state?.contract_version ?? contractVersion);
      setStarExecutionId(result.star_execution_id ?? null);
      setCompletion(result.completion ?? completionFromMessages(nextMessages));
    } catch (cause) {
      console.error('[useConversationSession] sendEvent failed:', cause);
      setError(await extractRuntimeError(cause));
    } finally {
      setSending(false);
    }
  }, [organizationId, serviceAreaSlug, citizenIdentifier, sessionId, taskId, contractVersion]);

  const sendMessage = useCallback((text: string) => sendEvent({ type: 'message', text }), [sendEvent]);
  const startCapability = useCallback((procedureKey: string, residentLabel: string) => sendEvent({ type: 'start_capability', procedureKey, residentLabel }), [sendEvent]);
  const submitAction = useCallback((actionId: string, value: unknown) => sendEvent({ type: 'submit_action', actionId, value }), [sendEvent]);
  const uploadEvidence = useCallback(async (actionId: string, file: File) => {
    if (!userId) throw new Error('You must be signed in to upload evidence in preview mode.');
    await ensureRLSContext(userId);
    const path = `${organizationId}/${sessionId ?? 'new'}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const { error: uploadError } = await supabase.storage.from('resident-evidence').upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) throw uploadError;
    await sendEvent({ type: 'attach_evidence', actionId, attachmentId: path, fileName: file.name, mimeType: file.type || 'application/octet-stream' });
  }, [userId, organizationId, sessionId, sendEvent]);

  const pollQuery = useQuery({
    queryKey: ['conversation-session-v2-poll', sessionId],
    enabled: !!sessionId && !!userId,
    refetchInterval: 5_000,
    staleTime: 0,
    queryFn: async () => {
      await ensureRLSContext(userId!);
      const { data: sessionRow, error: sessionError } = await (supabase as any)
        .from('conversation_sessions')
        .select('status, current_procedure_key, star_execution_id, active_task_id')
        .eq('id', sessionId!).maybeSingle();
      if (sessionError) throw sessionError;
      const { data: messageRows, error: messagesError } = await supabase
        .from('conversation_messages' as any)
        .select('id, direction, channel, content, metadata, created_at')
        .eq('session_id', sessionId!).order('created_at', { ascending: true });
      if (messagesError) throw messagesError;
      let execStatus: string | null = null;
      if (sessionRow?.star_execution_id) {
        const { data: execRow } = await (supabase as any).from('star_executions').select('status').eq('id', sessionRow.star_execution_id).maybeSingle();
        execStatus = execRow?.status ?? null;
      }
      return { session: sessionRow, messages: messageRows ?? [], executionStatus: execStatus };
    },
  });

  useEffect(() => {
    if (!pollQuery.data) return;
    const { session, messages: polledMessages, executionStatus: polledStatus } = pollQuery.data;
    if (session) {
      setStatus(session.status ?? status);
      setMatchedProcedureKey(session.current_procedure_key ?? matchedProcedureKey);
      setStarExecutionId(session.star_execution_id ?? starExecutionId);
      setTaskId(session.active_task_id ?? taskId);
    }
    const typedMessages = polledMessages as unknown as ConversationMessage[];
    setMessages(typedMessages);
    setCompletion(completionFromMessages(typedMessages));
    setExecutionStatus(polledStatus);
  }, [pollQuery.data]);

  const reset = useCallback(() => {
    setSessionId(null); setTaskId(null); setMessages([]); setUiActions([]);
    setStatus('active'); setMatchedProcedureKey(null); setContractVersion(null); setStarExecutionId(null);
    setExecutionStatus(null); setCompletion(null); setError(null);
  }, []);

  return {
    messages, uiActions, status, matchedProcedureKey, contractVersion, starExecutionId,
    executionStatus, completion, sending, error, sendMessage, startCapability,
    submitAction, uploadEvidence, reset,
  };
}
