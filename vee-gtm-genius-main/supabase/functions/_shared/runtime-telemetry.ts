export interface RuntimeSpanInput {
  organizationId: string;
  sessionId?: string;
  taskId?: string;
  traceId: string;
  parentSpanId?: string;
  spanType: 'route' | 'extract' | 'decision' | 'evidence_plan' | 'assurance' | 'tool' | 'workflow' | 'render' | 'handoff';
  name: string;
  inputSummary?: Record<string, unknown>;
  modelName?: string;
}

export async function withRuntimeSpan<T>(
  admin: any,
  input: RuntimeSpanInput,
  fn: () => Promise<T>,
): Promise<T> {
  const started = performance.now();
  const { data: span, error } = await admin.from('conversation_runtime_spans').insert({
    organization_id: input.organizationId,
    session_id: input.sessionId ?? null,
    task_id: input.taskId ?? null,
    trace_id: input.traceId,
    parent_span_id: input.parentSpanId ?? null,
    span_type: input.spanType,
    name: input.name,
    status: 'started',
    input_summary: input.inputSummary ?? {},
    model_name: input.modelName ?? null,
  }).select('id').single();
  if (error) console.error('[runtime-telemetry] span insert failed', error);

  try {
    const result = await fn();
    if (span?.id) {
      await admin.from('conversation_runtime_spans').update({
        status: 'succeeded',
        duration_ms: Math.round(performance.now() - started),
        completed_at: new Date().toISOString(),
      }).eq('id', span.id);
    }
    return result;
  } catch (cause) {
    if (span?.id) {
      await admin.from('conversation_runtime_spans').update({
        status: 'failed',
        error_code: cause instanceof Error ? cause.name : 'UNKNOWN',
        duration_ms: Math.round(performance.now() - started),
        completed_at: new Date().toISOString(),
      }).eq('id', span.id);
    }
    throw cause;
  }
}

export async function recordEvaluation(
  admin: any,
  input: {
    organizationId: string;
    sessionId?: string;
    taskId?: string;
    key: string;
    score?: number;
    passed?: boolean;
    details?: Record<string, unknown>;
    evaluator: string;
  },
) {
  const { error } = await admin.from('conversation_evaluations').insert({
    organization_id: input.organizationId,
    session_id: input.sessionId ?? null,
    task_id: input.taskId ?? null,
    evaluation_key: input.key,
    score: input.score ?? null,
    passed: input.passed ?? null,
    details: input.details ?? {},
    evaluator: input.evaluator,
  });
  if (error) console.error('[runtime-telemetry] evaluation insert failed', error);
}
