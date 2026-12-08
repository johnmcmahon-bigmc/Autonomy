import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import { z } from 'https://esm.sh/zod@3.22.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-autonomy-internal-key',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const internalKey = Deno.env.get('AUTONOMY_INTERNAL_KEY') ?? '';
const admin = createClient(supabaseUrl, serviceRoleKey);

const Base = z.object({
  action: z.string().min(1),
  organization_id: z.string().uuid(),
  execution_id: z.string().uuid().nullable().optional(),
  node_id: z.string().nullable().optional(),
  actor_type: z.enum(['agent', 'system', 'migration']).default('agent'),
  actor_id: z.string().nullable().optional(),
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function authorised(req: Request): boolean {
  const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const suppliedInternal = req.headers.get('x-autonomy-internal-key') ?? '';
  return bearer === serviceRoleKey || (internalKey.length > 0 && suppliedInternal === internalKey);
}

async function callRpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await admin.rpc(name, args);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
  if (!authorised(req)) return json({ error: 'Internal connector authentication failed' }, 401);

  try {
    const raw = await req.json();
    const base = Base.parse(raw);
    const common = {
      executionId: base.execution_id ?? null,
      nodeId: base.node_id ?? null,
      actorType: base.actor_type,
      actorId: base.actor_id ?? 'autonomy-cases-connector',
    };

    switch (base.action) {
      case 'CreateCase': {
        const input = z.object({
          service_area_id: z.string().uuid(),
          case_type_id: z.string().uuid(),
          title: z.string().default(''),
          summary: z.string().default(''),
          properties: z.record(z.unknown()).default({}),
          source_channel: z.string().default('agent'),
          idempotency_key: z.string().min(1),
          initial_status: z.string().nullable().optional(),
          priority: z.string().default('normal'),
          primary_party_id: z.string().nullable().optional(),
          primary_location_id: z.string().nullable().optional(),
          reference: z.string().nullable().optional(),
        }).parse(raw);
        const result = await callRpc('create_service_case', {
          p_organization_id: base.organization_id,
          p_service_area_id: input.service_area_id,
          p_case_type_id: input.case_type_id,
          p_title: input.title,
          p_summary: input.summary,
          p_properties: input.properties,
          p_source_channel: input.source_channel,
          p_actor_type: common.actorType,
          p_actor_id: common.actorId,
          p_idempotency_key: input.idempotency_key,
          p_initial_status: input.initial_status ?? null,
          p_priority: input.priority,
          p_primary_party_id: input.primary_party_id ?? null,
          p_primary_location_id: input.primary_location_id ?? null,
          p_execution_id: common.executionId,
          p_node_id: common.nodeId,
          p_reference: input.reference ?? null,
        });
        return json({ success: true, action: base.action, case: result });
      }

      case 'GetCase': {
        const input = z.object({ case_id: z.string().uuid() }).parse(raw);
        const { data: row, error } = await admin
          .from('service_cases')
          .select('*, case_types(*), case_type_versions(*)')
          .eq('id', input.case_id)
          .eq('organization_id', base.organization_id)
          .maybeSingle();
        if (error) throw error;
        if (!row) return json({ error: 'Case not found' }, 404);
        const { data: notes } = await admin.from('case_notes').select('*').eq('case_id', input.case_id).order('created_at', { ascending: false });
        const { data: tasks } = await admin.from('case_tasks').select('*').eq('case_id', input.case_id).order('created_at', { ascending: false });
        const { data: deadlines } = await admin.from('case_deadlines').select('*').eq('case_id', input.case_id).order('due_at');
        const { data: executions } = await admin.from('case_execution_links').select('*').eq('case_id', input.case_id).order('created_at', { ascending: false });
        return json({ success: true, action: base.action, case: row, notes: notes ?? [], tasks: tasks ?? [], deadlines: deadlines ?? [], executions: executions ?? [] });
      }

      case 'SearchCases': {
        const input = z.object({
          service_area_id: z.string().uuid().optional(),
          case_type_id: z.string().uuid().optional(),
          status_keys: z.array(z.string()).optional(),
          assigned_user_id: z.string().optional(),
          reference: z.string().optional(),
          primary_party_id: z.string().optional(),
          primary_location_id: z.string().optional(),
          open_only: z.boolean().default(false),
          since_days: z.number().int().min(1).max(3650).optional(),
          limit: z.number().int().min(1).max(100).default(25),
        }).parse(raw);
        let query = admin.from('service_cases').select('*').eq('organization_id', base.organization_id);
        if (input.service_area_id) query = query.eq('service_area_id', input.service_area_id);
        if (input.case_type_id) query = query.eq('case_type_id', input.case_type_id);
        if (input.status_keys?.length) query = query.in('status_key', input.status_keys);
        if (input.assigned_user_id) query = query.eq('assigned_user_id', input.assigned_user_id);
        if (input.reference) query = query.eq('reference', input.reference);
        if (input.primary_party_id) query = query.eq('primary_party_id', input.primary_party_id);
        if (input.primary_location_id) query = query.eq('primary_location_id', input.primary_location_id);
        if (input.open_only) query = query.is('closed_at', null);
        if (input.since_days) {
          const since = new Date(Date.now() - input.since_days * 86400000).toISOString();
          query = query.gte('created_at', since);
        }
        const { data, error } = await query.order('updated_at', { ascending: false }).limit(input.limit);
        if (error) throw error;
        return json({ success: true, action: base.action, cases: data ?? [], case_count: (data ?? []).length });
      }

      case 'ReadCaseActivity': {
        const input = z.object({ case_id: z.string().uuid() }).parse(raw);
        const { data: owner, error: ownerError } = await admin
          .from('service_cases')
          .select('id')
          .eq('id', input.case_id)
          .eq('organization_id', base.organization_id)
          .maybeSingle();
        if (ownerError) throw ownerError;
        if (!owner) return json({ error: 'Case not found' }, 404);

        const [notes, tasks, deadlines, events] = await Promise.all([
          admin.from('case_notes').select('*').eq('case_id', input.case_id).order('created_at', { ascending: false }),
          admin.from('case_tasks').select('*').eq('case_id', input.case_id).order('created_at', { ascending: false }),
          admin.from('case_deadlines').select('*').eq('case_id', input.case_id).order('due_at'),
          admin.from('case_events').select('*').eq('case_id', input.case_id).order('created_at', { ascending: false }).limit(200),
        ]);

        const now = Date.now();
        const overdue = (deadlines.data ?? []).filter((row: Record<string, unknown>) => {
          const dueAt = row.due_at ? Date.parse(String(row.due_at)) : NaN;
          const met = Boolean(row.completed_at);
          return !met && Number.isFinite(dueAt) && dueAt < now;
        }).length;

        return json({
          success: true,
          action: base.action,
          notes: notes.data ?? [],
          tasks: tasks.data ?? [],
          deadlines: deadlines.data ?? [],
          events: events.data ?? [],
          overdue_deadline_count: overdue,
        });
      }

      case 'SummariseCases': {
        const input = z.object({
          service_area_id: z.string().uuid().optional(),
          case_type_id: z.string().uuid().optional(),
          since_days: z.number().int().min(1).max(3650).optional(),
        }).parse(raw);

        const sinceIso = input.since_days
          ? new Date(Date.now() - input.since_days * 86400000).toISOString()
          : null;

        let query = admin
          .from('service_cases')
          .select('id, case_type_id, status_key, priority, opened_at, closed_at, created_at')
          .eq('organization_id', base.organization_id);
        if (input.service_area_id) query = query.eq('service_area_id', input.service_area_id);
        if (input.case_type_id) query = query.eq('case_type_id', input.case_type_id);
        const { data: rows, error } = await query.limit(5000);
        if (error) throw error;

        const cases = rows ?? [];
        const inPeriod = (value: unknown) => {
          if (!sinceIso) return true;
          return typeof value === 'string' && value >= sinceIso;
        };

        const byStatus: Record<string, number> = {};
        const byCaseType: Record<string, number> = {};
        const byPriority: Record<string, number> = {};
        let openCases = 0;
        let openedInPeriod = 0;
        let closedInPeriod = 0;
        let closureDaysTotal = 0;
        let closureCount = 0;

        for (const row of cases as Array<Record<string, any>>) {
          byStatus[row.status_key ?? 'unknown'] = (byStatus[row.status_key ?? 'unknown'] ?? 0) + 1;
          byCaseType[row.case_type_id ?? 'unknown'] = (byCaseType[row.case_type_id ?? 'unknown'] ?? 0) + 1;
          byPriority[row.priority ?? 'unset'] = (byPriority[row.priority ?? 'unset'] ?? 0) + 1;
          if (!row.closed_at) openCases += 1;
          if (inPeriod(row.opened_at ?? row.created_at)) openedInPeriod += 1;
          if (row.closed_at && inPeriod(row.closed_at)) {
            closedInPeriod += 1;
            const opened = Date.parse(String(row.opened_at ?? row.created_at));
            const closed = Date.parse(String(row.closed_at));
            if (Number.isFinite(opened) && Number.isFinite(closed) && closed >= opened) {
              closureDaysTotal += (closed - opened) / 86400000;
              closureCount += 1;
            }
          }
        }

        const caseIds = (cases as Array<Record<string, any>>).map((row) => row.id);
        let overdueDeadlines = 0;
        if (caseIds.length > 0) {
          const { data: deadlines } = await admin
            .from('case_deadlines')
            .select('due_at, completed_at, case_id')
            .in('case_id', caseIds.slice(0, 1000));
          const now = new Date().toISOString();
          overdueDeadlines = (deadlines ?? []).filter((row: Record<string, any>) => !row.completed_at && row.due_at && String(row.due_at) < now).length;
        }

        return json({
          success: true,
          action: base.action,
          summary: {
            total_cases: cases.length,
            open_cases: openCases,
            opened_in_period: openedInPeriod,
            closed_in_period: closedInPeriod,
            by_status: byStatus,
            by_case_type: byCaseType,
            by_priority: byPriority,
            average_days_to_close: closureCount > 0 ? Number((closureDaysTotal / closureCount).toFixed(1)) : 0,
            overdue_deadlines: overdueDeadlines,
          },
        });
      }

      case 'UpdateCaseProperties': {
        const input = z.object({
          case_id: z.string().uuid(),
          patch: z.record(z.unknown()),
          expected_version: z.number().int().positive(),
          reason: z.string().nullable().optional(),
        }).parse(raw);
        const result = await callRpc('update_service_case_properties', {
          p_case_id: input.case_id,
          p_patch: input.patch,
          p_expected_version: input.expected_version,
          p_actor_type: common.actorType,
          p_actor_id: common.actorId,
          p_reason: input.reason ?? null,
          p_execution_id: common.executionId,
          p_node_id: common.nodeId,
        });
        return json({ success: true, action: base.action, case: result });
      }

      case 'TransitionCase': {
        const input = z.object({
          case_id: z.string().uuid(),
          transition_key: z.string().min(1),
          expected_version: z.number().int().positive(),
          reason: z.string().nullable().optional(),
        }).parse(raw);
        const result = await callRpc('transition_service_case', {
          p_case_id: input.case_id,
          p_transition_key: input.transition_key,
          p_expected_version: input.expected_version,
          p_actor_type: common.actorType,
          p_actor_id: common.actorId,
          p_reason: input.reason ?? null,
          p_execution_id: common.executionId,
          p_node_id: common.nodeId,
        });
        return json({ success: true, action: base.action, case: result });
      }

      case 'AssignCase': {
        const input = z.object({
          case_id: z.string().uuid(),
          assigned_team_id: z.string().uuid().nullable().optional(),
          assigned_user_id: z.string().nullable().optional(),
          expected_version: z.number().int().positive(),
          reason: z.string().nullable().optional(),
        }).parse(raw);
        const result = await callRpc('assign_service_case', {
          p_case_id: input.case_id,
          p_assigned_team_id: input.assigned_team_id ?? null,
          p_assigned_user_id: input.assigned_user_id ?? null,
          p_expected_version: input.expected_version,
          p_actor_type: common.actorType,
          p_actor_id: common.actorId,
          p_reason: input.reason ?? null,
          p_execution_id: common.executionId,
          p_node_id: common.nodeId,
        });
        return json({ success: true, action: base.action, case: result });
      }

      case 'AddCaseNote': {
        const input = z.object({
          case_id: z.string().uuid(),
          note_kind: z.enum(['internal', 'citizen_visible', 'system', 'confidential', 'decision_rationale']).default('system'),
          body: z.string().min(1),
        }).parse(raw);
        const result = await callRpc('add_service_case_note', {
          p_case_id: input.case_id,
          p_note_kind: input.note_kind,
          p_body: input.body,
          p_actor_type: common.actorType,
          p_actor_id: common.actorId,
          p_execution_id: common.executionId,
          p_node_id: common.nodeId,
        });
        return json({ success: true, action: base.action, note: result });
      }

      case 'AttachEvidence': {
        const input = z.object({
          case_id: z.string().uuid(),
          evidence_id: z.string().min(1),
          evidence_kind: z.string().min(1),
          source: z.string().default('procedure'),
          classification: z.string().default('operational'),
          purpose: z.string().nullable().optional(),
        }).parse(raw);
        const result = await callRpc('attach_service_case_evidence', {
          p_case_id: input.case_id,
          p_evidence_id: input.evidence_id,
          p_evidence_kind: input.evidence_kind,
          p_source: input.source,
          p_classification: input.classification,
          p_purpose: input.purpose ?? null,
          p_actor_type: common.actorType,
          p_actor_id: common.actorId,
          p_execution_id: common.executionId,
          p_node_id: common.nodeId,
        });
        return json({ success: true, action: base.action, evidenceLink: result });
      }

      case 'LinkExecution': {
        const input = z.object({
          case_id: z.string().uuid(),
          linked_execution_id: z.string().uuid(),
          relationship: z.enum(['created', 'primary', 'related', 'follow_up', 'replay']).default('related'),
        }).parse(raw);
        const result = await callRpc('link_service_case_execution', {
          p_case_id: input.case_id,
          p_execution_id: input.linked_execution_id,
          p_relationship: input.relationship,
        });
        return json({ success: true, action: base.action, executionLink: result });
      }

      case 'CreateHumanTask': {
        const input = z.object({
          case_id: z.string().uuid().nullable().optional(),
          node_execution_id: z.string().uuid().nullable().optional(),
          title: z.string().min(1),
          description: z.string().default(''),
          decision_contract: z.record(z.unknown()),
          evidence_context: z.array(z.unknown()).default([]),
          policy_context: z.array(z.unknown()).default([]),
          assigned_team_id: z.string().uuid().nullable().optional(),
          assigned_user_id: z.string().nullable().optional(),
          due_at: z.string().datetime().nullable().optional(),
          escalation_at: z.string().datetime().nullable().optional(),
        }).parse(raw);
        if (!common.executionId) return json({ error: 'CreateHumanTask requires execution_id' }, 400);
        const result = await callRpc('create_case_human_task', {
          p_organization_id: base.organization_id,
          p_case_id: input.case_id ?? null,
          p_execution_id: common.executionId,
          p_node_execution_id: input.node_execution_id ?? null,
          p_node_id: common.nodeId,
          p_title: input.title,
          p_description: input.description,
          p_decision_contract: input.decision_contract,
          p_evidence_context: input.evidence_context,
          p_policy_context: input.policy_context,
          p_assigned_team_id: input.assigned_team_id ?? null,
          p_assigned_user_id: input.assigned_user_id ?? null,
          p_due_at: input.due_at ?? null,
          p_escalation_at: input.escalation_at ?? null,
          p_actor_type: common.actorType,
          p_actor_id: common.actorId,
        });
        return json({ success: true, action: base.action, task: result });
      }

      default:
        return json({ error: `Unsupported Autonomy Cases action: ${base.action}` }, 400);
    }
  } catch (error) {
    console.error('[autonomy-cases]', error);
    if (error instanceof z.ZodError) return json({ error: 'Invalid connector request', details: error.issues }, 400);
    return json({ error: error instanceof Error ? error.message : String(error) }, 500);
  }
});
