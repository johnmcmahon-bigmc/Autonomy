// ─────────────────────────────────────────────────────────────────────────
// procedure-orchestrator
//
// Autonomy platform Phase 5 — the citizen-facing conversation entry point.
// Owns the seven conversation-lane node types that don't fit star-executor's
// single-pass, per-node execution model (conversationTriggerNode,
// intentRouterNode, captureClarifyNode, procedureInvocationNode,
// conversationEscalationNode, conversationHandbackNode, policyGateNode —
// see the Autonomy backend build-out plan, Recommendation 2).
//
// Pipeline:
//   safety pre-check (deterministic keywords, prioritises recall)
//   -> if a procedure is already matched on this session: capture/clarify
//      (Phase 5c)
//   -> else: candidate procedure retrieval + LLM-backed intent match
//      (Phase 5b), which on a match falls straight into capture/clarify
//      for its first turn.
//   -> once capture decides enough is known (`ready`), invoke the matched
//      star_definitions row as a real star-executor execution (Phase 5e) —
//      the operational lane (dataSourceNode/thinkNode/policyGateNode/
//      systemUpdateNode/deliveryNode) runs there, not here. A failed
//      handoff never blocks the citizen's reply; it just leaves
//      star_execution_id null for staff to notice and retry.
//   -> if no procedure confidently matches, try to answer the question from
//      real ingested guidance (Phase 7 — internal_knowledge_chunks scoped
//      to this service area) before falling back to a clarifying prompt.
//
// Public endpoint (verify_jwt = false, same posture as contact-sales and
// twilio-webhook): a citizen texting or web-chatting in carries no Clerk
// session, so this function is itself the trust boundary — it uses the
// service-role client for every write. conversation_sessions/
// conversation_messages RLS gives anon (Clerk-authenticated staff) SELECT
// only, never INSERT, for exactly this reason (see the migration).
//
// Body:
//   {
//     organization_id: string,       // UUID — resolved by the caller today
//                                     // (e.g. the internal Phase 6 chat
//                                     // surface via useAppBootstrap()); a
//                                     // real inbound-SMS webhook will
//                                     // resolve this from the receiving
//                                     // number in a later phase.
//     service_area_slug: string,     // e.g. 'housing', 'victim-support'
//     channel: 'web' | 'sms' | 'whatsapp' | 'phone',
//     citizen_identifier: string,    // phone number, browser session token, etc.
//     message: string,
//     session_id?: string,           // continue an existing session
//   }
//
// Returns:
//   { session_id, status, matched_procedure_key, captured_fields, star_execution_id, messages: ConversationMessage[] }
// ─────────────────────────────────────────────────────────────────────────
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
const admin = createClient(supabaseUrl, supabaseServiceRoleKey);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const CHANNELS = new Set(['web', 'sms', 'whatsapp', 'phone']);

// ── Stage 1: safety pre-check ────────────────────────────────────────────
// Deterministic keyword shortcut, not an ML classifier — PRD-04 is explicit
// that this stage must prioritise recall over precision. False positives
// here just mean a routine message gets an escalation-flavoured reply and a
// human looks at it sooner than needed; false negatives mean a genuine
// emergency gets routed like a normal query, which is the failure mode that
// actually matters. Keep this list conservative-but-broad and revisit it
// with real conversation data once there is any.
const SAFETY_KEYWORDS = [
  'gas leak', 'smell gas', 'fire', 'flooding', 'flood', 'exposed wire', 'electric shock',
  'no heating', 'no hot water', 'carbon monoxide',
  'suicide', 'kill myself', 'self harm', 'self-harm', 'want to die',
  'domestic abuse', 'being abused', 'not safe at home', 'don’t feel safe', 'dont feel safe',
  'in danger', 'immediate danger', 'someone is hurting me', 'threatening me',
];

function safetyTriggered(message: string): boolean {
  const lower = message.toLowerCase();
  return SAFETY_KEYWORDS.some((kw) => lower.includes(kw));
}

interface CandidateProcedure {
  procedure_key: string;
  star_definition_id: string;
  name: string;
  description: string | null;
  intent: string;
}

interface RoutingDecision {
  matched_procedure_key: string | null;
  confidence: number;
  reasoning: string;
}

const CONFIDENCE_THRESHOLD = 0.75;

type ProcedureStarRow = { name: string; description: string | null } | { name: string; description: string | null }[] | null;

function normaliseCandidate(p: {
  procedure_key: string;
  intent: string;
  star_definition_id: string;
  star_definitions: ProcedureStarRow;
}): CandidateProcedure {
  const star = Array.isArray(p.star_definitions) ? p.star_definitions[0] : p.star_definitions;
  return {
    procedure_key: p.procedure_key,
    star_definition_id: p.star_definition_id,
    name: star?.name ?? p.procedure_key,
    description: star?.description ?? null,
    intent: p.intent,
  };
}

async function getLiveCandidates(serviceAreaId: string): Promise<CandidateProcedure[]> {
  const { data, error } = await admin
    .from('service_area_procedures')
    .select('procedure_key, intent, star_definition_id, star_definitions(name, description)')
    .eq('service_area_id', serviceAreaId)
    .eq('status', 'live');
  if (error) throw error;
  return (data ?? []).map(normaliseCandidate);
}

// ── Procedure invocation (Phase 5e) ──────────────────────────────────────
// Once capture decides enough is known, hand off to star-executor as a real
// execution — the point where a matched procedure actually starts running
// rather than just being acknowledged. Server-to-server call using the
// service-role key, same pattern documented in config.toml for
// hubspot-nl-query/embed-text/etc: star-executor has verify_jwt = false, so
// this goes straight to its handler, which re-derives its own org/product
// scoping from the star_definitions row rather than trusting a bearer JWT.
//
// Never throws — a failed handoff must not stop the citizen getting a
// reply; it surfaces as a missing star_execution_id for staff to notice and
// retry from the internal app instead.
async function invokeProcedure(
  procedure: CandidateProcedure,
  capturedFields: Record<string, string>,
  sessionId: string,
  citizenIdentifier: string,
): Promise<string | null> {
  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/star-executor`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${supabaseServiceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        star_id: procedure.star_definition_id,
        trigger_payload: {
          ...capturedFields,
          citizen_identifier: citizenIdentifier,
          conversation_session_id: sessionId,
        },
      }),
    });

    if (!response.ok) {
      console.error('[procedure-orchestrator] star-executor invocation failed:', response.status, await response.text());
      return null;
    }

    const result = await response.json();
    return typeof result.execution_id === 'string' ? result.execution_id : null;
  } catch (err) {
    console.error('[procedure-orchestrator] invokeProcedure failed:', err);
    return null;
  }
}

// ── Answer / retrieve-explain (Phase 7) ──────────────────────────────────
// When nothing in this service area's live procedures matches, try to
// answer the question from real ingested guidance before falling back to a
// clarifying prompt or a generic "someone will follow up" reply — the
// "answer"/"retrieve-explain" outcome types from the PRD-05 outcome
// taxonomy, reusing the existing GTM-side RAG store (internal_knowledge_
// chunks + match_internal_knowledge) exactly as-is per Recommendation 1,
// scoped to this service area via the Phase 7 migration's additive
// service_area_id column/param.
const ANSWER_SIMILARITY_THRESHOLD = 0.72;
const ANSWER_MATCH_COUNT = 3;

interface KnowledgeChunk {
  title: string;
  source: string | null;
  content: string;
  similarity: number;
}

interface AnswerResult {
  answered: boolean;
  answer: string | null;
  sources: { title: string; source: string | null }[];
}

async function embedQuery(text: string): Promise<number[] | null> {
  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/embed-text`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${supabaseServiceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text }),
    });
    if (!response.ok) {
      console.error('[procedure-orchestrator] embed-text failed:', response.status, await response.text());
      return null;
    }
    const result = await response.json();
    const embedding = result.embeddings?.[0];
    return Array.isArray(embedding) ? embedding : null;
  } catch (err) {
    console.error('[procedure-orchestrator] embedQuery failed:', err);
    return null;
  }
}

async function answerFromKnowledge(
  organizationId: string,
  serviceAreaId: string,
  message: string,
): Promise<AnswerResult> {
  const notAnswered: AnswerResult = { answered: false, answer: null, sources: [] };
  if (!lovableApiKey) return notAnswered;

  const queryEmbedding = await embedQuery(message);
  if (!queryEmbedding) return notAnswered;

  const { data, error } = await admin.rpc('match_internal_knowledge', {
    p_organization_id: organizationId,
    p_query_embedding: queryEmbedding,
    p_match_count: ANSWER_MATCH_COUNT,
    p_service_area_id: serviceAreaId,
  });
  if (error) {
    console.error('[procedure-orchestrator] match_internal_knowledge failed:', error);
    return notAnswered;
  }

  const chunks = (data ?? []) as KnowledgeChunk[];
  const top = chunks[0];
  if (!top || top.similarity < ANSWER_SIMILARITY_THRESHOLD) return notAnswered;

  const context = chunks
    .filter((c) => c.similarity >= ANSWER_SIMILARITY_THRESHOLD)
    .map((c) => `Source: "${c.title}"\n${c.content}`)
    .join('\n\n---\n\n');

  const systemPrompt =
    'You answer a citizen\'s question using ONLY the provided guidance excerpts — never invent information not ' +
    'present in them. Keep the answer short, plain-English, and at a reading age of around 9. If the excerpts ' +
    'do not actually answer the question, say so plainly rather than guessing. Respond with ONLY a JSON object: ' +
    '{ "answer": string, "sufficient": boolean }.';
  const userMessage = `Guidance excerpts:\n${context}\n\nCitizen's question: "${message}"`;

  try {
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        temperature: 0.1,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) return notAnswered;

    const completion = await response.json();
    const content = completion.choices?.[0]?.message?.content ?? '';
    const parsed = JSON.parse(content) as { answer?: string; sufficient?: boolean };

    if (!parsed.sufficient || typeof parsed.answer !== 'string' || !parsed.answer.trim()) return notAnswered;

    return {
      answered: true,
      answer: parsed.answer,
      sources: chunks
        .filter((c) => c.similarity >= ANSWER_SIMILARITY_THRESHOLD)
        .map((c) => ({ title: c.title, source: c.source })),
    };
  } catch (err) {
    console.error('[procedure-orchestrator] answerFromKnowledge synthesis failed:', err);
    return notAnswered;
  }
}

/** Stage 2-4: LLM-backed match against this service area's live procedures. */
async function routeIntent(message: string, candidates: CandidateProcedure[]): Promise<RoutingDecision> {
  if (!lovableApiKey) {
    console.warn('[procedure-orchestrator] LOVABLE_API_KEY not configured — skipping intent routing');
    return { matched_procedure_key: null, confidence: 0, reasoning: 'Routing unavailable (no API key configured).' };
  }
  if (candidates.length === 0) {
    return { matched_procedure_key: null, confidence: 0, reasoning: 'No live procedures for this service area.' };
  }

  const candidateList = candidates
    .map((c) => `- ${c.procedure_key}: "${c.name}" — ${c.intent}${c.description ? ` (${c.description})` : ''}`)
    .join('\n');

  const systemPrompt =
    'You are an intent router for a public-service conversation platform. Given a citizen\'s message and a list ' +
    'of candidate procedures for the service area they are contacting, decide which procedure (if any) their ' +
    'message is about. Only match if the message is clearly asking to start or continue that specific procedure ' +
    '— a general question that does not match any candidate should not be forced into one. ' +
    'Respond with ONLY a JSON object: { "matched_procedure_key": string | null, "confidence": number (0-1), ' +
    '"reasoning": string (one short sentence) }.';

  const userMessage = `Candidate procedures:\n${candidateList}\n\nCitizen message: "${message}"`;

  try {
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        temperature: 0.1,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      console.error('[procedure-orchestrator] Lovable AI Gateway error:', response.status, errBody);
      return { matched_procedure_key: null, confidence: 0, reasoning: 'Routing service temporarily unavailable.' };
    }

    const completion = await response.json();
    const content = completion.choices?.[0]?.message?.content ?? '';

    const parsed = JSON.parse(content) as Partial<RoutingDecision>;
    const matchedKey = typeof parsed.matched_procedure_key === 'string' ? parsed.matched_procedure_key : null;
    const isValidCandidate = matchedKey !== null && candidates.some((c) => c.procedure_key === matchedKey);

    return {
      matched_procedure_key: isValidCandidate ? matchedKey : null,
      confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0,
      reasoning: typeof parsed.reasoning === 'string' ? parsed.reasoning : '',
    };
  } catch (err) {
    // Never let a routing failure crash the whole request — a citizen
    // message must always get *some* reply, even if it's a safe fallback.
    console.error('[procedure-orchestrator] routeIntent failed:', err);
    return { matched_procedure_key: null, confidence: 0, reasoning: 'Routing failed unexpectedly.' };
  }
}

// ── Capture/clarify (Phase 5c) ───────────────────────────────────────────
// No fixed field schema exists for a procedure yet (the seeded canvas's
// captureClarifyNode.data.fields is a placeholder count array, not real
// field definitions — that's follow-up work once a Procedure editor
// exists). In the meantime this asks the model to extract whatever's
// findable from the conversation so far and decide what's still missing,
// which is also closer to PRD-07's actual "extract from the message before
// asking a rigid question" design than a fixed form would be.
interface CaptureDecision {
  captured_fields: Record<string, string>;
  ready: boolean;
  next_question: string | null;
  reasoning: string;
}

async function runCapture(
  procedure: CandidateProcedure,
  message: string,
  capturedSoFar: Record<string, string>,
): Promise<CaptureDecision> {
  if (!lovableApiKey) {
    return {
      captured_fields: capturedSoFar,
      ready: false,
      next_question: 'Could you tell me more about what you need?',
      reasoning: 'Capture unavailable (no API key configured).',
    };
  }

  const systemPrompt =
    'You are helping capture the information needed for a public-service procedure, one conversational turn at a ' +
    'time. Given the procedure, what has already been captured, and the citizen\'s latest message, extract any ' +
    'new field values mentioned in the message (merge them with what was already captured — never drop existing ' +
    'fields), then decide if enough is known to proceed or what to ask next. Ask only one short, plain-English ' +
    'question at a time. Keep questions to a reading age of around 9. ' +
    'Respond with ONLY a JSON object: { "captured_fields": object (string keys and values), "ready": boolean, ' +
    '"next_question": string | null (null only when ready is true), "reasoning": string (one short sentence) }.';

  const userMessage =
    `Procedure: "${procedure.name}" — ${procedure.intent}${procedure.description ? ` (${procedure.description})` : ''}\n` +
    `Already captured: ${JSON.stringify(capturedSoFar)}\n` +
    `Citizen's latest message: "${message}"`;

  try {
    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${lovableApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        temperature: 0.2,
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      console.error('[procedure-orchestrator] capture gateway error:', response.status, errBody);
      return {
        captured_fields: capturedSoFar,
        ready: false,
        next_question: 'Sorry, could you say that again?',
        reasoning: 'Capture service temporarily unavailable.',
      };
    }

    const completion = await response.json();
    const content = completion.choices?.[0]?.message?.content ?? '';
    const parsed = JSON.parse(content) as Partial<CaptureDecision>;

    const mergedFields =
      parsed.captured_fields && typeof parsed.captured_fields === 'object'
        ? { ...capturedSoFar, ...parsed.captured_fields }
        : capturedSoFar;

    return {
      captured_fields: mergedFields,
      ready: parsed.ready === true,
      next_question: typeof parsed.next_question === 'string' ? parsed.next_question : null,
      reasoning: typeof parsed.reasoning === 'string' ? parsed.reasoning : '',
    };
  } catch (err) {
    console.error('[procedure-orchestrator] runCapture failed:', err);
    return {
      captured_fields: capturedSoFar,
      ready: false,
      next_question: 'Sorry, could you tell me a bit more?',
      reasoning: 'Capture failed unexpectedly.',
    };
  }
}

interface OrchestratorRequest {
  organization_id?: string;
  service_area_slug?: string;
  channel?: string;
  citizen_identifier?: string;
  message?: string;
  session_id?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  let body: OrchestratorRequest;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const { organization_id, service_area_slug, channel, citizen_identifier, message, session_id } = body;

  if (!message || typeof message !== 'string' || !message.trim()) {
    return json({ error: 'message is required' }, 400);
  }
  if (!channel || !CHANNELS.has(channel)) {
    return json({ error: `channel must be one of ${[...CHANNELS].join(', ')}` }, 400);
  }
  if (!citizen_identifier || typeof citizen_identifier !== 'string') {
    return json({ error: 'citizen_identifier is required' }, 400);
  }

  try {
    // ── Resolve or continue the session ──────────────────────────────────
    let session: {
      id: string; service_area_id: string; organization_id: string;
      status: string; current_procedure_key: string | null; captured_fields: Record<string, string>;
      star_execution_id: string | null;
    } | null = null;

    const sessionColumns =
      'id, service_area_id, organization_id, status, current_procedure_key, captured_fields, star_execution_id';

    if (session_id) {
      const { data, error } = await admin
        .from('conversation_sessions')
        .select(sessionColumns)
        .eq('id', session_id)
        .maybeSingle();
      if (error) throw error;
      session = data;
    }

    if (!session) {
      if (!organization_id || !service_area_slug) {
        return json({ error: 'organization_id and service_area_slug are required to start a new session' }, 400);
      }

      const { data: area, error: areaError } = await admin
        .from('service_areas')
        .select('id, name, organization_id')
        .eq('organization_id', organization_id)
        .eq('slug', service_area_slug)
        .maybeSingle();
      if (areaError) throw areaError;
      if (!area) return json({ error: `No service area '${service_area_slug}' for this organisation` }, 404);

      // Resume the most recent non-closed session for this citizen on this
      // channel + service area, if one already exists, rather than
      // fragmenting their conversation across rows every message.
      const { data: existing, error: existingError } = await admin
        .from('conversation_sessions')
        .select(sessionColumns)
        .eq('service_area_id', area.id)
        .eq('channel', channel)
        .eq('citizen_identifier', citizen_identifier)
        .neq('status', 'closed')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (existingError) throw existingError;

      if (existing) {
        session = existing;
      } else {
        const { data: created, error: createError } = await admin
          .from('conversation_sessions')
          .insert({
            organization_id: area.organization_id,
            service_area_id: area.id,
            channel,
            citizen_identifier,
            status: 'active',
          })
          .select(sessionColumns)
          .single();
        if (createError) throw createError;
        session = created;
      }
    }

    if (!session) throw new Error('Failed to resolve conversation session');

    // ── Persist the inbound message ──────────────────────────────────────
    const { error: inboundError } = await admin.from('conversation_messages').insert({
      session_id: session.id,
      direction: 'inbound',
      channel,
      content: message,
    });
    if (inboundError) throw inboundError;

    const { data: area } = await admin
      .from('service_areas')
      .select('name')
      .eq('id', session.service_area_id)
      .maybeSingle();

    let reply: string;
    let newStatus = session.status;
    let matchedProcedureKey: string | null = session.current_procedure_key;
    let capturedFields = session.captured_fields ?? {};
    let starExecutionId: string | null = session.star_execution_id;
    const outboundMetadata: Record<string, unknown> = {};

    // ── Stage 1: safety pre-check ─────────────────────────────────────────
    if (safetyTriggered(message)) {
      reply =
        'I want to make sure you get help quickly. If you or someone else is in immediate danger, please call ' +
        '999 now. I’ve flagged this conversation for a member of the team to contact you as soon as possible.';
      newStatus = 'waiting';
      outboundMetadata.safety_triggered = true;
    } else if (matchedProcedureKey) {
      // ── Already matched — continue capture/clarify (Phase 5c) ─────────
      const candidates = await getLiveCandidates(session.service_area_id);
      const procedure = candidates.find((c) => c.procedure_key === matchedProcedureKey);

      if (!procedure) {
        // Procedure was unpublished/removed mid-conversation — fall back to
        // re-routing rather than capturing against something that no
        // longer exists.
        matchedProcedureKey = null;
        capturedFields = {};
        reply = `Sorry, that procedure isn't available any more. Could you tell me again what you need help with?`;
      } else {
        const capture = await runCapture(procedure, message, capturedFields);
        capturedFields = capture.captured_fields;
        outboundMetadata.capture = capture;

        if (capture.ready) {
          const summary = Object.entries(capturedFields)
            .map(([k, v]) => `${k}: ${v}`)
            .join(', ');
          starExecutionId = await invokeProcedure(procedure, capturedFields, session.id, citizen_identifier);
          outboundMetadata.star_execution_id = starExecutionId;
          reply = starExecutionId
            ? `Thanks — I've got what I need for "${procedure.name}"${summary ? ` (${summary})` : ''}. ` +
              `This is now being actioned, and a caseworker at ${area?.name ?? 'the team'} will follow up if needed.`
            : `Thanks — I've got what I need for "${procedure.name}"${summary ? ` (${summary})` : ''}. ` +
              `A caseworker at ${area?.name ?? 'the team'} now has everything they need to help you.`;
          newStatus = 'waiting';
        } else {
          reply = capture.next_question ?? 'Could you tell me a bit more?';
        }
      }
    } else {
      // ── Stage 2-4: candidate retrieval + LLM-backed routing ────────────
      const candidates = await getLiveCandidates(session.service_area_id);
      const decision = await routeIntent(message, candidates);
      outboundMetadata.routing = decision;

      if (decision.matched_procedure_key && decision.confidence >= CONFIDENCE_THRESHOLD) {
        matchedProcedureKey = decision.matched_procedure_key;
        const matched = candidates.find((c) => c.procedure_key === matchedProcedureKey)!;
        // First capture turn — nothing extracted from the routing message
        // itself yet; the citizen's next reply starts filling it in. We
        // still ask the model for an opening question so it's specific to
        // the matched procedure rather than a generic prompt.
        const capture = await runCapture(matched, message, {});
        capturedFields = capture.captured_fields;
        outboundMetadata.capture = capture;
        if (capture.ready) {
          starExecutionId = await invokeProcedure(matched, capturedFields, session.id, citizen_identifier);
          outboundMetadata.star_execution_id = starExecutionId;
          reply = starExecutionId
            ? `Thanks — I've got what I need for "${matched.name}". This is now being actioned, and a caseworker ` +
              `at ${area?.name ?? 'the team'} will follow up if needed.`
            : `Thanks — I've got what I need for "${matched.name}". A caseworker at ${area?.name ?? 'the team'} ` +
              `now has everything they need to help you.`;
          newStatus = 'waiting';
        } else {
          reply = `It sounds like this is about "${matched.name}". ${capture.next_question ?? 'Could you tell me more?'}`;
        }
      } else {
        // ── Stage 5: answer / retrieve-explain (Phase 7) ────────────────
        // No procedure confidently matched — before falling back to a
        // clarifying prompt or a generic "someone will follow up" reply,
        // see if this is really just a question real ingested guidance can
        // answer. A citizen asking "what counts as an emergency repair?"
        // shouldn't be routed into a procedure or told to wait for a human.
        const knowledgeAnswer = await answerFromKnowledge(session.organization_id, session.service_area_id, message);
        outboundMetadata.answer = knowledgeAnswer;

        if (knowledgeAnswer.answered && knowledgeAnswer.answer) {
          const sourceNote = knowledgeAnswer.sources.length > 0
            ? `\n\n(Source: ${knowledgeAnswer.sources.map((s) => s.title).join(', ')})`
            : '';
          reply = `${knowledgeAnswer.answer}${sourceNote}`;
        } else if (candidates.length > 0) {
          const options = candidates.slice(0, 3).map((c) => `• ${c.name}`).join('\n');
          reply =
            `Thanks for getting in touch with ${area?.name ?? 'us'}. I want to make sure I get this right — ` +
            `could you tell me a little more, or is one of these closer to what you need?\n${options}`;
        } else {
          reply =
            `Thanks for getting in touch with ${area?.name ?? 'us'}. I've logged your message and a member of ` +
            `the team will follow up shortly.`;
        }
      }
    }

    if (
      matchedProcedureKey !== session.current_procedure_key ||
      newStatus !== session.status ||
      starExecutionId !== session.star_execution_id ||
      JSON.stringify(capturedFields) !== JSON.stringify(session.captured_fields ?? {})
    ) {
      const { error: updateError } = await admin
        .from('conversation_sessions')
        .update({
          current_procedure_key: matchedProcedureKey,
          status: newStatus,
          captured_fields: capturedFields,
          star_execution_id: starExecutionId,
        })
        .eq('id', session.id);
      if (updateError) throw updateError;
    }

    const { error: outboundError } = await admin.from('conversation_messages').insert({
      session_id: session.id,
      direction: 'outbound',
      channel,
      content: reply,
      metadata: outboundMetadata,
    });
    if (outboundError) throw outboundError;

    const { data: messages, error: messagesError } = await admin
      .from('conversation_messages')
      .select('id, direction, channel, content, metadata, created_at')
      .eq('session_id', session.id)
      .order('created_at', { ascending: true });
    if (messagesError) throw messagesError;

    return json({
      session_id: session.id,
      status: newStatus,
      matched_procedure_key: matchedProcedureKey,
      captured_fields: capturedFields,
      star_execution_id: starExecutionId,
      messages: messages ?? [],
    });
  } catch (err) {
    console.error('[procedure-orchestrator] error:', err);
    return json({ error: err instanceof Error ? err.message : 'Unknown error' }, 500);
  }
});
