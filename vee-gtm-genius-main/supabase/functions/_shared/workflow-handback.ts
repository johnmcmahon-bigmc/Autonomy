export type WorkflowHandbackType =
  | 'resident_input' | 'resident_evidence' | 'resident_choice'
  | 'authentication' | 'external_event' | 'human_approval';

export async function createWorkflowWait(
  admin: any,
  input: {
    executionId: string;
    taskId?: string;
    type: WorkflowHandbackType;
    correlationKey: string;
    requestPayload: Record<string, unknown>;
    expiresAt?: string;
  },
) {
  const { data, error } = await admin.from('workflow_waits').upsert({
    star_execution_id: input.executionId,
    conversation_task_id: input.taskId ?? null,
    wait_type: input.type,
    correlation_key: input.correlationKey,
    request_payload: input.requestPayload,
    status: 'waiting',
    expires_at: input.expiresAt ?? null,
  }, { onConflict: 'star_execution_id,correlation_key' }).select('*').single();
  if (error) throw error;

  await admin.from('star_executions').update({ status: 'waiting_for_input' }).eq('id', input.executionId);
  if (input.taskId) {
    const phase = input.type === 'human_approval' ? 'awaiting_human'
      : input.type === 'external_event' ? 'waiting_for_external_event'
      : input.type === 'authentication' ? 'authenticating'
      : 'waiting_for_input';
    await admin.from('conversation_tasks').update({ phase }).eq('id', input.taskId);
  }
  return data;
}

export async function resumeWorkflowWait(
  admin: any,
  input: { waitId: string; responsePayload: Record<string, unknown> },
) {
  const { data: wait, error } = await admin
    .from('workflow_waits')
    .update({
      response_payload: input.responsePayload,
      status: 'resumed',
      resumed_at: new Date().toISOString(),
    })
    .eq('id', input.waitId)
    .eq('status', 'waiting')
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!wait) return { resumed: false };

  await admin.from('star_executions').update({ status: 'running' }).eq('id', wait.star_execution_id);
  if (wait.conversation_task_id) {
    await admin.from('conversation_tasks').update({ phase: 'executing' }).eq('id', wait.conversation_task_id);
  }
  return { resumed: true, wait };
}
