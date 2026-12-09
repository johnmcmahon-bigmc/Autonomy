export type TaskPhase =
  | 'routing' | 'collecting' | 'authenticating' | 'reviewing' | 'executing'
  | 'waiting_for_input' | 'waiting_for_external_event' | 'awaiting_human'
  | 'completed' | 'failed' | 'cancelled';

export async function getOrCreateTask(
  admin: any,
  input: {
    sessionId: string;
    organizationId: string;
    procedureKey: string;
    title: string;
  },
) {
  const { data: existing, error: existingError } = await admin
    .from('conversation_tasks')
    .select('*')
    .eq('session_id', input.sessionId)
    .eq('procedure_key', input.procedureKey)
    .not('phase', 'in', '(completed,failed,cancelled)')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existingError) throw existingError;
  if (existing) return existing;

  const { data, error } = await admin
    .from('conversation_tasks')
    .insert({
      session_id: input.sessionId,
      organization_id: input.organizationId,
      procedure_key: input.procedureKey,
      title: input.title,
      phase: 'collecting',
    })
    .select('*')
    .single();
  if (error) throw error;

  await admin.from('conversation_sessions').update({ active_task_id: data.id }).eq('id', input.sessionId);
  return data;
}

export async function appendConversationEvent(
  admin: any,
  input: { sessionId: string; taskId?: string; type: string; payload?: unknown; idempotencyKey?: string },
) {
  const { error } = await admin.from('conversation_events').insert({
    session_id: input.sessionId,
    task_id: input.taskId ?? null,
    event_type: input.type,
    payload: input.payload ?? {},
    idempotency_key: input.idempotencyKey ?? null,
  });
  if (error && error.code !== '23505') throw error;
}

export async function setTaskPhase(admin: any, taskId: string, phase: TaskPhase, patch: Record<string, unknown> = {}) {
  const { error } = await admin.from('conversation_tasks').update({ phase, ...patch }).eq('id', taskId);
  if (error) throw error;
}
