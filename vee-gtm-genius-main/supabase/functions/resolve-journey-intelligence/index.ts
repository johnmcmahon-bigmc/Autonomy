import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type ModelProvider = 'google' | 'lovable';

const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const lovableGatewayKey = Deno.env.get('LOVABLE_API_KEY') ?? '';
const googleApiKey = Deno.env.get('GOOGLE_GEMINI_API_KEY') ?? Deno.env.get('GEMINI_API_KEY') ?? '';
const configuredProvider = Deno.env.get('RESIDENT_JOURNEY_MODEL_PROVIDER');
const modelProvider: ModelProvider = configuredProvider === 'google' || configuredProvider === 'lovable'
  ? configuredProvider
  : googleApiKey
    ? 'google'
    : 'lovable';
const runtimeModel = Deno.env.get('RESIDENT_JOURNEY_RUNTIME_MODEL')
  ?? (modelProvider === 'google' ? 'gemini-3.6-flash' : 'gemini-3-flash-preview');
const promptVersion = 'journey-intelligence-runtime-v1';

const SYSTEM_PROMPT = [
  'You are Journey Intelligence for a governed UK public-service resident experience.',
  'Interpret one resident utterance only inside the supplied approved semantic-fact envelope.',
  'You may map the utterance to one or more supplied fact keys and normalise values into their supplied value types or persisted option values.',
  'Never create a semantic key, policy rule, connector record, capability, deadline, outcome or external fact.',
  'Do not claim that a connector lookup happened. Connector-backed values can only be supplied by the runtime after a real connector call.',
  'Use only information explicit in the resident utterance. Do not fill gaps from stereotypes, service-domain assumptions or likely values.',
  'If a consequential value is ambiguous, return it as a candidate below the acceptance threshold and request bounded clarification for the relevant approved fact keys.',
  'Return JSON only: { candidates: [{ key, value, confidence, status, reasonCode }], clarification?: { factKeys, prompt } }.',
  'status is resolved or candidate. confidence is 0..1. reasonCode is a short categorical code, not chain-of-thought.',
].join(' ');

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function object(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, any>
    : {};
}

function array(value: unknown): any[] {
  return Array.isArray(value) ? value : [];
}

function parseJson(model: string, value: unknown) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${model} returned no JSON content.`);
  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    throw new Error(`${model} returned malformed JSON.`);
  }
}

async function requestGoogle(user: string) {
  if (!googleApiKey) throw new Error('GOOGLE_GEMINI_API_KEY or GEMINI_API_KEY is not configured.');
  const model = runtimeModel.replace(/^google\//, '');
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(googleApiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: 'medium' },
        },
      }),
    },
  );
  if (!response.ok) throw new Error(`${model} returned HTTP ${response.status}.`);
  const completion = await response.json();
  const content = completion.candidates?.[0]?.content?.parts
    ?.map((part: Record<string, unknown>) => typeof part.text === 'string' ? part.text : '')
    .filter(Boolean)
    .join('');
  return { model, parsed: parseJson(model, content) };
}

async function requestLovable(user: string) {
  if (!lovableGatewayKey) throw new Error('LOVABLE_API_KEY is not configured.');
  const model = runtimeModel.startsWith('google/') ? runtimeModel : `google/${runtimeModel}`;
  const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${lovableGatewayKey}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: user },
      ],
    }),
  });
  if (!response.ok) throw new Error(`${model} returned HTTP ${response.status}.`);
  const completion = await response.json();
  return { model, parsed: parseJson(model, completion.choices?.[0]?.message?.content) };
}

function optionValues(fact: Record<string, any>) {
  return new Set(
    array(fact.options)
      .map((option) => String(object(option).value ?? ''))
      .filter(Boolean),
  );
}

function normaliseCandidateValue(fact: Record<string, any>, raw: unknown): unknown {
  const type = String(fact.valueType ?? 'text');
  const options = optionValues(fact);

  if (type === 'boolean') {
    const value = String(raw ?? '').toLowerCase();
    if (['true', 'yes', '1'].includes(value)) return options.has('yes') ? 'yes' : true;
    if (['false', 'no', '0'].includes(value)) return options.has('no') ? 'no' : false;
    return undefined;
  }

  if (type === 'multi_enum') {
    if (!Array.isArray(raw)) return undefined;
    const values = raw.map(String);
    return values.every((value) => options.has(value)) ? values : undefined;
  }

  if (type === 'enum') {
    const value = String(raw ?? '');
    return options.has(value) ? value : undefined;
  }

  if (['integer', 'decimal', 'number', 'money'].includes(type)) {
    const value = Number(raw);
    return Number.isFinite(value) ? value : undefined;
  }

  if (
    type === 'date'
    || type === 'datetime'
    || type === 'email'
    || type === 'telephone'
    || type === 'phone'
    || type === 'mobile'
    || type === 'postcode'
    || type === 'address'
    || type === 'text'
    || type === 'textarea'
    || type === 'long_text'
  ) {
    const value = String(raw ?? '').trim();
    return value || undefined;
  }

  return undefined;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const authorization = req.headers.get('Authorization');
    if (!serviceRoleKey || authorization !== `Bearer ${serviceRoleKey}`) {
      return json({ error: 'Internal runtime authentication is required.' }, 401);
    }

    const body = await req.json();
    const payload = object(body?.payload);
    const utterance = String(payload.utterance ?? '').trim();
    const eligibleFacts = array(payload.eligibleFacts)
      .map(object)
      .filter((fact) => typeof fact.key === 'string' && fact.key);

    if (!utterance || eligibleFacts.length === 0) {
      return json({ candidates: [], promptVersion });
    }

    const safeFacts = eligibleFacts.map((fact) => ({
      key: String(fact.key),
      label: String(fact.label ?? fact.key),
      purpose: String(fact.purpose ?? ''),
      valueType: String(fact.valueType ?? 'text'),
      options: array(fact.options)
        .map((option) => ({
          value: String(object(option).value ?? ''),
          label: String(object(option).label ?? ''),
        }))
        .filter((option) => option.value && option.label),
      required: fact.required !== false,
    }));

    const user = JSON.stringify({ utterance, approvedFacts: safeFacts }, null, 2).slice(0, 30_000);
    const result = modelProvider === 'google'
      ? await requestGoogle(user)
      : await requestLovable(user);
    const allowed = new Map(safeFacts.map((fact) => [fact.key, fact]));

    const candidates = array(result.parsed.candidates)
      .map(object)
      .flatMap((candidate) => {
        const key = String(candidate.key ?? '');
        const fact = allowed.get(key);
        if (!fact) return [];
        const value = normaliseCandidateValue(fact, candidate.value);
        if (value === undefined) return [];
        const confidence = Math.max(0, Math.min(1, Number(candidate.confidence ?? 0)));
        return [{
          key,
          value,
          confidence,
          status: candidate.status === 'resolved' ? 'resolved' : 'candidate',
          reasonCode: String(candidate.reasonCode ?? 'semantic_match').slice(0, 80),
        }];
      });

    const requestedClarification = object(result.parsed.clarification);
    const factKeys = array(requestedClarification.factKeys)
      .map(String)
      .filter((key) => allowed.has(key));
    const prompt = String(requestedClarification.prompt ?? '').trim().slice(0, 500);
    const clarification = factKeys.length && prompt ? { factKeys, prompt } : undefined;

    return json({
      candidates,
      clarification,
      model: result.model,
      modelProvider,
      promptVersion,
    });
  } catch (error) {
    console.error('[resolve-journey-intelligence]', error);
    return json({ error: error instanceof Error ? error.message : 'Journey Intelligence failed.' }, 500);
  }
});