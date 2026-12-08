import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type ModelProvider = 'google' | 'lovable';
type ThinkingLevel = 'low' | 'medium' | 'high';

const lovableGatewayKey = Deno.env.get('LOVABLE_API_KEY') ?? '';
const googleApiKey = Deno.env.get('GOOGLE_GEMINI_API_KEY') ?? Deno.env.get('GEMINI_API_KEY') ?? '';
const configuredProvider = Deno.env.get('RESIDENT_JOURNEY_MODEL_PROVIDER');
const modelProvider: ModelProvider = configuredProvider === 'google' || configuredProvider === 'lovable'
  ? configuredProvider
  : googleApiKey
    ? 'google'
    : 'lovable';

// Google direct is preferred when a Gemini API key is available. It enables the
// latest supported split: 3.1 Pro for synthesis and 3.6 Flash with high thinking
// for independent critique/fallback. Lovable currently documents 3.1 Pro and
// Gemini 3 Flash, so its defaults remain within that supported catalogue.
const synthesisModel = Deno.env.get('RESIDENT_JOURNEY_SYNTHESIS_MODEL') ?? 'gemini-3.1-pro-preview';
const critiqueModel = Deno.env.get('RESIDENT_JOURNEY_CRITIQUE_MODEL')
  ?? (modelProvider === 'google' ? 'gemini-3.6-flash' : 'gemini-3.1-pro-preview');
const fallbackModel = Deno.env.get('RESIDENT_JOURNEY_FALLBACK_MODEL')
  ?? (modelProvider === 'google' ? 'gemini-3.6-flash' : 'gemini-3-flash-preview');
const thinkingLevel = (Deno.env.get('RESIDENT_JOURNEY_THINKING_LEVEL') ?? 'high') as ThinkingLevel;
const promptVersion = 'resident-journey-v2-gemini-3';

const SYNTHESIS_SYSTEM_PROMPT = [
  'You are a senior UK public-service content designer, service designer and conversational interaction architect.',
  'Design a safe, low-friction resident conversation from the supplied governed evidence plan.',
  'This is not a database form. Produce a coherent conversation that asks the minimum sufficient unresolved evidence for the procedure decisions and actions.',
  'When payload.serviceDesign is supplied, treat it as the current governed Service Design to manifest in the resident-facing journey: align wording, ordering, evidence, authentication moments, communications and completion with it.',
  'The supplied facts remain the authoritative semantic Procedure input set. Do not invent a new required semantic fact because it appears only in serviceDesign; surface any such mismatch in unresolvedQuestions instead.',
  'You may reword, order, group, branch or reclassify supplied facts, but you must not invent policy obligations, target decisions, semantic facts, statutory promises, systems, deadlines or case requirements.',
  'Use only semantic keys supplied in facts. Preserve locked items. Mark a fact not_required, staff or human_review when a resident cannot reasonably know or supply it.',
  'Put immediate medical, physical, safeguarding or property safety questions before normal identity assurance where the supplied decisions and facts make this relevant.',
  'Do not ask facts captured by assurance or available through retrieve/confirm acquisition.',
  'Write complete plain-English UK questions. Never expose labels such as Responsibility, Type, Arrangement, Content, Date or a humanised technical key without context.',
  'Use meaningful answer options and include Not sure where uncertainty is plausible. Prefer select choices to unexplained free text when the evidence plan supports a bounded taxonomy.',
  'Group closely related low-risk fields, such as reporter name and contact details, into short grouped forms. Do not group urgent safety questions or secure identity fields.',
  'Choose valueType from text, textarea, boolean, enum, multi_enum, number, money, date, datetime, email, telephone, postcode, address or attachment.',
  'Use pre_assurance for urgent safety, post_assurance for routing/fulfilment, and evidence for photographs, documents, contact preferences and final supporting information.',
  'Every asked fact must have a clear purpose and support a supplied decision, action, communication need or mapped case field.',
  'For resident-facing facts, recommend responseFormat and a generic componentKey only from the supplied fact shape and Service Design. Use conversation for open natural-language goals, smart_choices only when persisted options exist, verification for confirmation of trusted data, evidence_upload for supported evidence, date_time for dates, contact_details for contact fields and structured_form only for tightly related low-risk fields.',
  'You may set capabilityId only when that exact capability identifier is already supplied on the fact or in its connectorSources. Never invent a connector or capability.',
  'Set aiInterpretation.enabled only when natural-language semantic resolution or normalisation is useful. AI may resolve only the existing supplied semantic key; it cannot create additional facts. Provide a bounded minimumConfidence and clarification policy.',
  'Completion wording must reflect only the actual supplied completion behaviour. Do not promise visits, deadlines or outcomes not supplied.',
  'Return JSON only. Shape: presentation, facts, groups, review, completion, unresolvedQuestions.',
  'facts items: key, question, helpText, purpose, stage, priority, valueType, acquisition, options, required, skippable, skipLabel, groupKey, echoPolicy, displayLabel, residentCanKnow, editable, requiredWhen, offeredWhen, validation, responseFormat, componentKey, capabilityId, fallback, aiInterpretation.',
  'groups items: key, title, introduction, stage, priority, factKeys, component="grouped_form", echoPolicy.',
].join(' ');

const CRITIQUE_SYSTEM_PROMPT = [
  'You are an independent quality reviewer for a regulated UK public-service resident conversation.',
  'Review the proposed journey against the supplied governed evidence plan and, where present, the latest serviceDesign.',
  'Do not add facts or policy. Identify divergence from serviceDesign, safety omissions, duplicate identity questions, staff outcomes asked of residents, ambiguous wording, unnecessary burden, unsupported components, missing branches, inaccessible interaction patterns and completion promises not supported by the plan.',
  'Score from 0 to 100. Return JSON only with score and issues. Each issue has severity blocking|warning|info, code, message and optional factKey.',
].join(' ');

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function googleModelId(model: string) {
  return model.replace(/^google\//, '');
}

function lovableModelId(model: string) {
  return model.startsWith('google/') ? model : `google/${model}`;
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function parseJsonContent(model: string, content: unknown) {
  if (typeof content !== 'string' || !content.trim()) throw new Error(`${model} returned no JSON content.`);
  try {
    return { raw: content, parsed: JSON.parse(content) as Record<string, unknown> };
  } catch {
    throw new Error(`${model} returned malformed JSON.`);
  }
}

async function requestGoogleModel(model: string, system: string, user: string) {
  if (!googleApiKey) throw new Error('GOOGLE_GEMINI_API_KEY or GEMINI_API_KEY is not configured.');
  const modelId = googleModelId(model);
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(googleApiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(90_000),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingLevel },
      },
    }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`${modelId} returned HTTP ${response.status}${detail ? `: ${detail.slice(0, 300)}` : ''}.`);
  }
  const completion = await response.json();
  const content = completion.candidates?.[0]?.content?.parts
    ?.map((part: Record<string, unknown>) => typeof part.text === 'string' ? part.text : '')
    .filter(Boolean)
    .join('');
  return { model: modelId, provider: 'google' as const, ...parseJsonContent(modelId, content) };
}

async function requestLovableModel(model: string, system: string, user: string) {
  if (!lovableGatewayKey) throw new Error('LOVABLE_API_KEY is not configured.');
  const modelId = lovableModelId(model);
  const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${lovableGatewayKey}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(90_000),
    body: JSON.stringify({
      model: modelId,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`${modelId} returned HTTP ${response.status}${detail ? `: ${detail.slice(0, 300)}` : ''}.`);
  }
  const completion = await response.json();
  const content = completion.choices?.[0]?.message?.content;
  return { model: modelId, provider: 'lovable' as const, ...parseJsonContent(modelId, content) };
}

async function requestModel(model: string, system: string, user: string) {
  return modelProvider === 'google'
    ? requestGoogleModel(model, system, user)
    : requestLovableModel(model, system, user);
}

async function callModel(preferred: string, system: string, user: string) {
  try {
    return await requestModel(preferred, system, user);
  } catch (error) {
    if (googleModelId(preferred) === googleModelId(fallbackModel)) throw error;
    console.warn('[design-resident-experience] preferred model failed; using configured fallback', error);
    return requestModel(fallbackModel, system, user);
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    if (modelProvider === 'google' && !googleApiKey) throw new Error('Google model provider selected but no Gemini API key is configured.');
    if (modelProvider === 'lovable' && !lovableGatewayKey) throw new Error('Lovable model provider selected but LOVABLE_API_KEY is not configured.');
    const authorization = req.headers.get('Authorization');
    if (!authorization) return json({ error: 'Authentication is required.' }, 401);

    const body = await req.json();
    const payload = object(body?.payload);
    if (!Object.keys(payload).length) return json({ error: 'A governed evidence plan is required.' }, 400);

    const userPrompt = JSON.stringify(payload, null, 2).slice(0, 120_000);
    const synthesis = await callModel(synthesisModel, SYNTHESIS_SYSTEM_PROMPT, userPrompt);
    const proposed = object(synthesis.parsed);
    const critiqueUser = JSON.stringify({ evidencePlan: payload, proposedJourney: proposed }, null, 2).slice(0, 140_000);
    let critique: Record<string, unknown> = { score: 0, issues: [{ severity: 'warning', code: 'critique_unavailable', message: 'The critique pass did not complete.' }] };
    let usedCritiqueModel = critiqueModel;
    let usedCritiqueProvider: ModelProvider = modelProvider;
    try {
      const result = await callModel(critiqueModel, CRITIQUE_SYSTEM_PROMPT, critiqueUser);
      critique = object(result.parsed);
      usedCritiqueModel = result.model;
      usedCritiqueProvider = result.provider;
    } catch (error) {
      console.warn('[design-resident-experience] critique failed', error);
    }

    const generatedAt = new Date().toISOString();
    const responseChecksum = await sha256(JSON.stringify({
      proposed,
      critique,
      model: synthesis.model,
      provider: synthesis.provider,
      usedCritiqueModel,
      usedCritiqueProvider,
      thinkingLevel,
      promptVersion,
    }));
    return json({
      ...proposed,
      critique,
      model: synthesis.model,
      modelProvider: synthesis.provider,
      critiqueModel: usedCritiqueModel,
      critiqueModelProvider: usedCritiqueProvider,
      thinkingLevel,
      promptVersion,
      generatedAt,
      promptTemplate: SYNTHESIS_SYSTEM_PROMPT,
      critiquePromptTemplate: CRITIQUE_SYSTEM_PROMPT,
      promptPayload: payload,
      responseChecksum,
    });
  } catch (error) {
    console.error('[design-resident-experience]', error);
    return json({ error: error instanceof Error ? error.message : 'Resident journey design failed.' }, 500);
  }
});