/**
 * Lightfield Write — runtime handler for the System Update node.
 *
 * POST  {
 *   integration_id: string,
 *   object_type:    string,   // 'opportunity' | 'account' | 'contact' | 'meeting' | 'task' | 'note' | 'workflow' | 'knowledge_file'
 *   object_id?:     string,   // Lightfield ID of the target (omit for create)
 *   logical_action: string,   // see SYSTEM_CONFIGS.lightfield in systemUpdateNode.ts
 *   payload:        Record<string, unknown>,
 *   dry_run?:       boolean,
 *   idempotency_key?: string,
 * }
 *
 * Returns { success, result } on completion. dry_run returns the plan
 * without calling Lightfield.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  getLightfieldKey,
  lightfieldFetch,
  generateIdempotencyKey,
} from '../_shared/lightfield.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

type Plan = {
  method: 'GET' | 'POST' | 'PATCH';
  path:   string;
  body?:  Record<string, unknown>;
};

const PLURAL: Record<string, string> = {
  opportunity:    'opportunities',
  account:        'accounts',
  contact:        'contacts',
  meeting:        'meetings',
  task:           'tasks',
  note:           'notes',
  workflow:       'workflows',
  knowledge_file: 'files',
};

function plan(
  objectType: string,
  objectId: string | undefined,
  logicalAction: string,
  payload: Record<string, unknown>,
): Plan {
  const plural = PLURAL[objectType];
  if (!plural) {
    throw new Error(`Unsupported object_type: ${objectType}`);
  }

  switch (logicalAction) {
    case 'append_note': {
      // PRD §3 — Append AI summaries, battlecards, executive briefings.
      // Lightfield's notes API accepts { record_id, record_type, body }
      // — we POST a new note linked to the target record.
      if (!objectId) throw new Error('append_note requires object_id');
      return {
        method: 'POST',
        path:   '/notes',
        body: {
          record_id:   objectId,
          record_type: objectType,
          body:        String(payload.body ?? payload.brief ?? ''),
          note_type:   payload.note_type ?? 'ai_summary',
        },
      };
    }

    case 'update_property': {
      if (!objectId) throw new Error('update_property requires object_id');
      return {
        method: 'POST',
        path:   `/${plural}/${objectId}`,
        body:   (payload.properties as Record<string, unknown>) ?? payload,
      };
    }

    case 'update_stage': {
      // Maps to a property update with stage + risk_flags. Lightfield
      // doesn't expose a dedicated stage endpoint in the public spec —
      // POST /opportunities/{id} with the new field values.
      if (!objectId) throw new Error('update_stage requires object_id');
      const body: Record<string, unknown> = {};
      if (payload.stage)        body.stage        = payload.stage;
      if (payload.risk_flags)   body.risk_flags   = payload.risk_flags;
      if (payload.justification) body.notes       = payload.justification;
      return { method: 'POST', path: `/${plural}/${objectId}`, body };
    }

    case 'create_task': {
      return {
        method: 'POST',
        path:   '/tasks',
        body: {
          title:        String(payload.title ?? payload.brief ?? 'Follow-up'),
          description:  payload.description,
          task_type:    payload.task_type ?? 'follow_up',
          due_date:     payload.due_date,
          owner_email:  payload.owner_email,
          record_id:    objectId,
          record_type:  objectType,
        },
      };
    }

    case 'trigger_workflow': {
      if (!objectId) throw new Error('trigger_workflow requires object_id (workflow ID)');
      return {
        method: 'POST',
        path:   `/workflows/${objectId}/run`,
        body:   (payload.input as Record<string, unknown>) ?? payload,
      };
    }

    case 'upload_knowledge': {
      // Lightfield uses a two-step file upload (POST /files to create a
      // session, then PUT the blob). For the write-from-Vee path we only
      // expose the create-session call; the actual blob is streamed by a
      // downstream handler. Caller must pass { filename, mime_type,
      // knowledge_area_id, content_base64? }.
      return {
        method: 'POST',
        path:   '/files',
        body: {
          filename:          payload.filename,
          mime_type:         payload.mime_type,
          knowledge_area_id: payload.knowledge_area_id,
          content_base64:    payload.content_base64,
          source_record_id:  objectId,
          source_record_type: objectType,
        },
      };
    }

    case 'associate_records': {
      if (!objectId) throw new Error('associate_records requires object_id');
      return {
        method: 'POST',
        path:   `/${plural}/${objectId}/associations`,
        body: {
          target_id:   payload.target_id,
          target_type: payload.target_type,
        },
      };
    }

    default:
      throw new Error(`Unsupported logical_action: ${logicalAction}`);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  try {
    const {
      integration_id,
      object_type,
      object_id,
      logical_action,
      payload,
      dry_run,
      idempotency_key,
    } = await req.json();

    if (!integration_id || !object_type || !logical_action) {
      return json({ error: 'integration_id, object_type and logical_action are required' }, 400);
    }

    const action = plan(object_type, object_id, logical_action, payload ?? {});

    if (dry_run) {
      return json({ success: true, dry_run: true, plan: action });
    }

    const apiKey = await getLightfieldKey(supabase, integration_id);
    const key    = idempotency_key ?? generateIdempotencyKey();

    const res = await lightfieldFetch(apiKey, action.path, {
      method:         action.method,
      body:           action.body,
      idempotencyKey: action.method === 'POST' ? key : undefined,
    });

    if (!res.ok) {
      return json({
        success: false,
        status:  res.status,
        error:   res.errorText ?? `HTTP ${res.status}`,
      }, 502);
    }

    return json({
      success:         true,
      idempotency_key: action.method === 'POST' ? key : null,
      result:          res.data,
    });
  } catch (err) {
    console.error('[lightfield-write] unexpected error', err);
    return json({ error: (err as Error).message ?? 'Unexpected error' }, 500);
  }
});
