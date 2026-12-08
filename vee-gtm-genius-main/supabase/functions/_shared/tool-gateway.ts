import { assuranceSatisfies, type AssuranceSnapshot } from './assurance.ts';

export interface ToolInvocationContext {
  organizationId: string;
  sessionId?: string;
  taskId?: string;
  assurance: AssuranceSnapshot;
  idempotencyKey?: string;
}

export interface ToolAdapter {
  invoke(input: Record<string, unknown>, signal: AbortSignal): Promise<Record<string, unknown>>;
}

export async function invokeRuntimeTool(
  admin: any,
  adapters: Record<string, ToolAdapter>,
  toolKey: string,
  input: Record<string, unknown>,
  context: ToolInvocationContext,
) {
  const { data: tool, error } = await admin
    .from('runtime_tools')
    .select('*')
    .eq('organization_id', context.organizationId)
    .eq('tool_key', toolKey)
    .eq('enabled', true)
    .maybeSingle();
  if (error) throw error;
  if (!tool) throw new Error(`Runtime tool '${toolKey}' is not available.`);

  if (!assuranceSatisfies(context.assurance, tool.required_assurance, tool.required_scopes ?? [])) {
    return { status: 'assurance_required' as const, requiredLevel: tool.required_assurance, requiredScopes: tool.required_scopes ?? [] };
  }

  const adapter = adapters[tool.connector_key];
  if (!adapter) throw new Error(`No adapter is configured for connector '${tool.connector_key}'.`);

  const { data: invocation, error: invocationError } = await admin
    .from('runtime_tool_invocations')
    .insert({
      organization_id: context.organizationId,
      session_id: context.sessionId ?? null,
      task_id: context.taskId ?? null,
      tool_id: tool.id,
      idempotency_key: context.idempotencyKey ?? null,
      request_payload: input,
      status: 'started',
    })
    .select('id, response_payload, status')
    .single();

  if (invocationError?.code === '23505' && context.idempotencyKey) {
    const { data: existing } = await admin
      .from('runtime_tool_invocations')
      .select('status, response_payload, error_code')
      .eq('tool_id', tool.id)
      .eq('idempotency_key', context.idempotencyKey)
      .single();
    return { status: existing.status, output: existing.response_payload, replayed: true };
  }
  if (invocationError) throw invocationError;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), tool.timeout_ms ?? 5000);
  const started = performance.now();
  try {
    const output = await adapter.invoke(input, controller.signal);
    await admin.from('runtime_tool_invocations').update({
      status: 'succeeded', response_payload: output,
      duration_ms: Math.round(performance.now() - started), completed_at: new Date().toISOString(),
    }).eq('id', invocation.id);
    return { status: 'succeeded' as const, output };
  } catch (error) {
    const timedOut = controller.signal.aborted;
    await admin.from('runtime_tool_invocations').update({
      status: timedOut ? 'timed_out' : 'failed',
      error_code: error instanceof Error ? error.name : 'UNKNOWN',
      duration_ms: Math.round(performance.now() - started), completed_at: new Date().toISOString(),
    }).eq('id', invocation.id);
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
