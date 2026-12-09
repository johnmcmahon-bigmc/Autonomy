import { NoObjectGeneratedError, Output, generateText } from 'npm:ai';
import { createOpenAICompatible } from 'npm:@ai-sdk/openai-compatible';
import { z } from 'npm:zod';
import {
  MANDATORY_CORPUS_WARNING,
  MAXIMUM_REPORTING_JOBS,
  REPORTING_CORPUS_OPERATION,
  isReportingCorpusRequest,
  reportingIncludeFromRequest,
  reportingPeriodFromRequest,
} from '../_shared/mri-reporting-corpus.ts';


const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

type Context = 'rent_tenancy' | 'repairs_jobs' | 'appointments_scheduling' | 'properties_notes_evidence';

type Variable = { token?: string; label?: string; group?: string; schema_type?: string };

type AiFilter = {
  field: string;
  fieldLabel: string;
  operator: string;
  value: string;
  valueLabel: string;
};

type AiResult = {
  suggestedLabel: string;
  primaryObject: string;
  primaryObjectLabel: string;
  intent: 'find' | 'get' | 'count' | 'latest';
  filters: AiFilter[];
  includeKeys: string[];
  sortField: string;
  sortFieldLabel: string;
  sortDirection: 'ascending' | 'descending';
  limit: number;
  explanation: string;
  warnings: string[];
};

const CONTEXTS = {
  rent_tenancy: {
    label: 'Rent and Tenancy',
    objects: ['resident', 'household', 'tenancy', 'rent_account', 'rent_transaction'],
    fields: [
      'resident.full_name', 'resident.surname', 'resident.household_members',
      'tenancy.reference', 'tenancy.status', 'tenancy.start_date', 'tenancy.end_date',
      'property.address', 'property.postcode', 'property.uprn', 'property.asset_id',
      'rent.account_reference', 'rent.balance', 'rent.arrangement',
      'rent.transaction_date', 'rent.transaction_amount', 'rent.transaction_description',
    ],
    outputs: {
      'resident': ['Resident', 'object', true],
      'tenancy': ['Tenancy', 'object', true],
      'property.address': ['Property address', 'text', false],
      'property.uprn': ['Property UPRN', 'text', false],
      'rent.account': ['Rent account', 'object', true],
      'rent.balance': ['Current balance', 'number', true],
      'rent.transactions': ['Rent transactions', 'list', true],
      'rent.arrangement': ['Payment arrangement', 'object', true],
    } as Record<string, [string, string, boolean]>,
  },
  repairs_jobs: {
    label: 'Repairs and jobs',
    objects: ['repair_job', 'appointment', 'contractor'],
    fields: [
      'property.asset_id', 'property.uprn', 'property.address',
      'repair.job_number', 'repair.status', 'repair.priority', 'repair.description',
      'repair.contract', 'repair.trade', 'repair.category', 'repair.reported_at',
      'repair.completed_at', 'repair.appointment_date', 'repair.appointments',
    ],
    outputs: {
      'repair.jobs': ['Repair jobs', 'list', false],
      'repair.job_count': ['Job count', 'number', false],
      'repair.job_number': ['Job number', 'text', false],
      'repair.description': ['Description', 'text', false],
      'repair.status': ['Status', 'text', false],
      'repair.priority': ['Priority', 'text', false],
      'repair.reported_at': ['Date reported', 'datetime', false],
      'repair.appointments': ['Appointments', 'list', false],
      'repair.notes': ['Notes', 'list', true],
      'repair.documents': ['Evidence', 'list', true],
      'property.asset_id': ['Property asset ID', 'text', false],
    } as Record<string, [string, string, boolean]>,
  },
  appointments_scheduling: {
    label: 'Appointments and scheduling',
    objects: ['appointment', 'visit', 'operative', 'slot'],
    fields: [
      'property.asset_id', 'property.uprn', 'property.address',
      'repair.job_number', 'repair.status', 'repair.priority', 'repair.description',
      'repair.reported_at',
      'appointment.id', 'appointment.status', 'appointment.slot', 'appointment.date',
      'appointment.action_required', 'appointment.classification',
      'appointment.trade', 'appointment.operative', 'appointment.problem_detail',
      'appointment.availability_state', 'appointment.is_future', 'appointment.unallocated',
    ],
    outputs: {
      'repair.appointments': ['Appointments', 'list', false],
      'appointment.count': ['Appointment count', 'number', false],
      'appointment.id': ['Appointment reference (JEK)', 'text', false],
      'appointment.status': ['Appointment status', 'text', false],
      'appointment.slot': ['Slot', 'text', false],
      'appointment.date': ['Appointment date', 'datetime', false],
      'appointment.action_required': ['Action required', 'text', false],
      'appointment.classification': ['Investigation or follow-on work', 'text', false],
      'appointment.availability_state': ['Availability (attended, open_scheduled, open_unallocated)', 'text', false],
      'appointment.is_future': ['Is future dated', 'boolean', false],
      'appointment.unallocated': ['Slot not yet allocated', 'boolean', false],
      'appointment.trade': ['Trade', 'text', false],
      'appointment.operative': ['Operative', 'text', true],
      'appointment.problem_detail': ['Problem detail', 'text', true],
      'repair.job_number': ['Job number', 'text', false],
      'property.asset_id': ['Property asset ID', 'text', false],
    } as Record<string, [string, string, boolean]>,
  },
  properties_notes_evidence: {
    label: 'Properties, Notes and Evidence',
    objects: ['property', 'asset', 'component', 'note', 'document', 'evidence'],
    fields: [
      'property.asset_id', 'property.uprn', 'property.address', 'property.type',
      'asset.component_type', 'asset.component_status', 'asset.installation_date',
      'repair.job_number', 'repair.note_text', 'repair.note_date',
      'evidence.document_type', 'evidence.created_at', 'evidence.description',
    ],
    outputs: {
      'property': ['Property', 'object', false],
      'asset': ['Asset and component context', 'object', false],
      'repair.notes': ['Notes', 'list', true],
      'repair.documents': ['Documents and photographs', 'list', true],
      'repair': ['Complete repair context', 'object', true],
    } as Record<string, [string, string, boolean]>,
  },
} as const;

const OPERATORS = [
  'equals', 'not_equals', 'contains', 'contains_any', 'in', 'not_in',
  'before', 'after', 'between', 'within_previous', 'is_known', 'is_unknown',
  'greater_than', 'less_than',
];

const RESPONSE_SCHEMA = z.object({
  suggestedLabel: z.string(),
  primaryObject: z.string(),
  primaryObjectLabel: z.string(),
  intent: z.string(),
  filters: z.array(z.object({
    field: z.string(),
    fieldLabel: z.string(),
    operator: z.string(),
    value: z.string(),
    valueLabel: z.string(),
  })),
  includeKeys: z.array(z.string()),
  sortField: z.string(),
  sortFieldLabel: z.string(),
  sortDirection: z.string(),
  limit: z.number(),
  explanation: z.string(),
  warnings: z.array(z.string()),
});

function normaliseAiResult(value: unknown, context: Context, request: string): unknown {
  if (!value || typeof value !== 'object') return value;
  const envelope = value as Record<string, unknown>;
  const raw = envelope.query && typeof envelope.query === 'object'
    ? envelope.query as Record<string, unknown>
    : envelope;
  const rawFilters = Array.isArray(raw.filters) ? raw.filters : [];
  const rawInclude = raw.includeKeys ?? raw.include_keys ?? raw.include;
  const includeKeys = Array.isArray(rawInclude)
    ? rawInclude.map((item) => item && typeof item === 'object' ? (item as Record<string, unknown>).key : item).filter((item) => typeof item === 'string')
    : [];
  const rawSort = Array.isArray(raw.sort) && raw.sort[0] && typeof raw.sort[0] === 'object'
    ? raw.sort[0] as Record<string, unknown>
    : {};
  const defaultObject = CONTEXTS[context].objects[0];
  return {
    suggestedLabel: raw.suggestedLabel ?? raw.suggested_label ?? envelope.suggested_label ?? request.slice(0, 80),
    primaryObject: raw.primaryObject ?? raw.primary_object ?? raw.object ?? defaultObject,
    primaryObjectLabel: raw.primaryObjectLabel ?? raw.primary_object_label ?? raw.object_label ?? defaultObject.replaceAll('_', ' '),
    intent: raw.intent ?? 'find',
    filters: rawFilters.map((item) => {
      const filter = item && typeof item === 'object' ? item as Record<string, unknown> : {};
      return {
        field: filter.field,
        fieldLabel: filter.fieldLabel ?? filter.field_label ?? filter.field,
        operator: filter.operator,
        value: filter.value,
        valueLabel: filter.valueLabel ?? filter.value_label ?? filter.value,
      };
    }),
    includeKeys,
    sortField: raw.sortField ?? raw.sort_field ?? rawSort.field ?? '',
    sortFieldLabel: raw.sortFieldLabel ?? raw.sort_field_label ?? rawSort.fieldLabel ?? rawSort.field_label ?? rawSort.field ?? '',
    sortDirection: raw.sortDirection ?? raw.sort_direction ?? rawSort.direction ?? 'descending',
    limit: raw.limit ?? 100,
    explanation: raw.explanation ?? `Retrieve ${CONTEXTS[context].label.toLowerCase()} matching the request.`,
    warnings: Array.isArray(raw.warnings) ? raw.warnings : [],
  };
}

function variableTokens(variables: Variable[]) {
  return variables.map((item) => item.token).filter((value): value is string => Boolean(value));
}

function validateFilter(field: string, context: Context, variables: Variable[]) {
  if (CONTEXTS[context].fields.includes(field as never)) return field;
  const variable = variables.find((item) => item.token === field);
  if (variable?.token) return variable.token;
  return null;
}

function normaliseFilter(filter: AiFilter, context: Context, variables: Variable[], index: number) {
  const field = validateFilter(filter.field, context, variables);
  if (!field) return null;
  let value: unknown = filter.value;
  const relative = filter.value.trim().match(/^(?:last|previous)\s+(\d+)\s+(day|days|week|weeks|month|months|year|years)$/i);
  if (filter.operator === 'within_previous' && relative) {
    value = { amount: Number(relative[1]), unit: relative[2].toLowerCase() };
  } else if (['in', 'not_in', 'contains_any'].includes(filter.operator)) {
    value = filter.value.split(',').map((item) => item.trim()).filter(Boolean);
  }
  return {
    id: `filter-${index + 1}`,
    field,
    fieldLabel: filter.fieldLabel || field,
    operator: filter.operator,
    value,
    valueLabel: filter.valueLabel || undefined,
    source: 'request',
  };
}

function buildPlan(context: Context, request: string, filters: Array<Record<string, unknown>>, includeKeys: string[], limit: number) {
  const lower = request.toLowerCase();
  if (context === 'repairs_jobs') {
    const mappings: Record<string, { mode: 'variable' | 'literal' | 'query'; value: unknown }> = {
      'repair.limit': { mode: 'literal', value: limit },
      'repair.include': { mode: 'literal', value: includeKeys },
      'repair.query_filters': { mode: 'query', value: filters },
    };
    const propertyToken = request.match(/\{\{[^}]*?(?:property|uprn|asset)[^}]*\}\}/i)?.[0];
    if (propertyToken) mappings['property.asset_id'] = { mode: 'variable', value: propertyToken };
    return [{
      capabilityId: 'mri.repairs.search_jobs',
      operation: 'repairs.search_jobs',
      label: 'Search repair jobs',
      inputMappings: mappings,
      outputKeys: includeKeys,
      profileStatus: 'live',
    }];
  }

  if (context === 'appointments_scheduling') {
    const mappings: Record<string, { mode: 'variable' | 'literal' | 'query'; value: unknown }> = {
      'appointment.limit': { mode: 'literal', value: limit },
      'appointment.include': { mode: 'literal', value: includeKeys },
      'appointment.query_filters': { mode: 'query', value: filters },
    };
    const propertyToken = request.match(/\{\{[^}]*?(?:property|uprn|asset)[^}]*\}\}/i)?.[0];
    if (propertyToken) mappings['property.asset_id'] = { mode: 'variable', value: propertyToken };
    const jobToken = request.match(/\{\{[^}]*?(?:job|repair)[^}]*\}\}/i)?.[0];
    if (jobToken) mappings['repair.job_number'] = { mode: 'variable', value: jobToken };
    return [{
      capabilityId: 'mri.repairs.search_appointments',
      operation: 'repairs.search_appointments',
      label: 'Search repair appointments',
      inputMappings: mappings,
      outputKeys: includeKeys,
      profileStatus: 'live',
    }];
  }

  if (context === 'rent_tenancy') {
    const wantsTransactions = /transaction|payment history|statement/i.test(lower);
    const wantsBalance = /balance|arrears|rent account|arrangement/i.test(lower);
    const operation = wantsTransactions ? 'rent.read_transactions' : wantsBalance ? 'rent.read_account' : 'resident_tenancy.find';
    return [{
      capabilityId: `mri.${operation}`,
      operation,
      label: wantsTransactions ? 'Read rent transactions' : wantsBalance ? 'Read rent account' : 'Find resident and tenancy',
      inputMappings: { 'query.filters': { mode: 'query', value: filters } },
      outputKeys: includeKeys,
      profileStatus: 'profile_required',
    }];
  }

  const hasRepairReference = /job|repair|appointment/i.test(lower);
  const operation = hasRepairReference ? 'repairs.get_complete_context' : 'property.read';
  return [{
    capabilityId: `mri.${operation}`,
    operation,
    label: hasRepairReference ? 'Load repair notes and evidence' : 'Read property and asset context',
    inputMappings: { 'query.filters': { mode: 'query', value: filters } },
    outputKeys: includeKeys,
    profileStatus: hasRepairReference ? 'live' : 'profile_required',
  }];
}

function buildReportingCorpusQuery(context: Context, request: string) {
  const period = reportingPeriodFromRequest(request, new Date().toISOString().slice(0, 10));
  const include = reportingIncludeFromRequest(request);
  const allowFallback = /\b(fallback|historic|historical|most recent available|if there is no data|latest available)\b/i.test(request);
  const maximumMatch = request.match(/\b(?:up to|maximum of|max|first|top)\s+(\d{1,3})\s+(?:jobs|repairs|records)\b/i);
  const maximumJobs = Math.max(1, Math.min(Number(maximumMatch?.[1] ?? 50) || 50, MAXIMUM_REPORTING_JOBS));

  const filters = [
    { id: 'filter-1', field: 'repair.reported_at', fieldLabel: 'Date reported', operator: 'between', value: [period.from, period.to], valueLabel: `${period.from} to ${period.to}`, source: 'request' },
  ];

  return {
    schemaVersion: 1,
    context: context === 'repairs_jobs' ? context : 'repairs_jobs',
    primaryObject: 'repairs_reporting_corpus',
    primaryObjectLabel: 'Repairs reporting corpus',
    intent: 'find',
    filters,
    include: [
      { key: 'corpus.jobs', label: 'Redacted repair jobs', type: 'list', sensitive: false },
      { key: 'summary', label: 'Deterministic summary', type: 'object', sensitive: false },
      { key: 'retrieval_quality', label: 'Retrieval quality', type: 'object', sensitive: false },
      { key: 'field_completeness', label: 'Field completeness', type: 'list', sensitive: false },
      { key: 'data_quality_warnings', label: 'Data-quality warnings', type: 'list', sensitive: false },
    ],
    sort: [{ field: 'repair.reported_at', fieldLabel: 'Most recent first', direction: 'descending' }],
    limit: maximumJobs,
    explanation: `Autonomy will load repair jobs from MRI Housing, apply the reporting period ${period.from} to ${period.to} locally (MRI ignores collection filters), enrich up to ${maximumJobs} jobs with ${include.join(', ')}, redact all personal data, and return an analysis-ready corpus with a deterministic summary and data-quality report.`,
    executionPlan: [{
      capabilityId: 'mri.repairs.build_reporting_corpus',
      operation: REPORTING_CORPUS_OPERATION,
      label: 'Build repairs reporting corpus',
      inputMappings: {
        'reporting.from': { mode: 'literal', value: period.from },
        'reporting.to': { mode: 'literal', value: period.to },
        'reporting.allow_historical_fallback': { mode: 'literal', value: allowFallback },
        'reporting.redact_for_analysis': { mode: 'literal', value: true },
        'reporting.include': { mode: 'literal', value: include },
        'repair.maximum_jobs': { mode: 'literal', value: maximumJobs },
      },
      outputKeys: ['corpus.jobs', 'summary', 'retrieval_quality', 'field_completeness', 'data_quality_warnings'],
      profileStatus: 'live',
    }],
    warnings: [MANDATORY_CORPUS_WARNING],
    confidence: 1,
    compilerStatus: 'deterministic',
  };
}

function fallback(context: Context, request: string, variables: Variable[]): AiResult {

  const lower = request.toLowerCase();
  const token = variableTokens(variables).find((value) => request.includes(value));
  const filters: AiFilter[] = [];
  if (token) filters.push({ field: token, fieldLabel: 'Information from an earlier step', operator: 'equals', value: token, valueLabel: token });
  const period = lower.match(/(?:last|previous)\s+(\d+)\s+(day|days|week|weeks|month|months|year|years)/);
  if (period) {
    const dateField = context === 'repairs_jobs' ? 'repair.reported_at' : context === 'appointments_scheduling' ? 'appointment.date' : 'rent.transaction_date';
    const dateLabel = context === 'repairs_jobs' ? 'Date reported' : context === 'appointments_scheduling' ? 'Appointment date' : 'Transaction date';
    filters.push({ field: dateField, fieldLabel: dateLabel, operator: 'within_previous', value: `last ${period[1]} ${period[2]}`, valueLabel: `Last ${period[1]} ${period[2]}` });
  }
  if (/open|outstanding|active/.test(lower) && context === 'repairs_jobs') filters.push({ field: 'repair.status', fieldLabel: 'Status', operator: 'not_in', value: 'Completed, Cancelled', valueLabel: 'Completed, Cancelled' });
  if (/damp|mould|condensation|ventilation/.test(lower) && context === 'repairs_jobs') filters.push({ field: 'repair.description', fieldLabel: 'Description or category', operator: 'contains_any', value: ['damp', 'mould', 'condensation', 'ventilation'].filter((word) => lower.includes(word)).join(', '), valueLabel: '' });
  if (context === 'appointments_scheduling') {
    if (/available|free|bookable|open slot|slots|upcoming|future|next week|unallocated|not yet booked/.test(lower)) {
      filters.push({ field: 'appointment.status', fieldLabel: 'Appointment status', operator: 'equals', value: 'Open', valueLabel: 'Open' });
    }
    if (/upcoming|future|next week|next \d+ days|forthcoming/.test(lower)) {
      filters.push({ field: 'appointment.is_future', fieldLabel: 'Is future dated', operator: 'equals', value: 'true', valueLabel: 'Future dated only' });
    }
    if (/unallocated|not yet booked|pending|no operative|awaiting/.test(lower)) {
      filters.push({ field: 'appointment.availability_state', fieldLabel: 'Availability', operator: 'equals', value: 'open_unallocated', valueLabel: 'Open and unallocated' });
    }
  }
  const defaults = context === 'repairs_jobs'
    ? ['repair.jobs', 'repair.job_count', 'repair.job_number', 'repair.description', 'repair.status', 'repair.reported_at']
    : context === 'appointments_scheduling'
      ? ['repair.appointments', 'appointment.count', 'appointment.id', 'appointment.status', 'appointment.date', 'appointment.classification']
      : context === 'rent_tenancy'
        ? (/transaction/.test(lower) ? ['rent.transactions'] : /balance|account|arrears/.test(lower) ? ['rent.account', 'rent.balance', 'rent.arrangement'] : ['resident', 'tenancy', 'property.address'])
        : (/note|photo|evidence|document/.test(lower) ? ['repair.notes', 'repair.documents'] : ['property', 'asset']);
  return {
    suggestedLabel: context === 'repairs_jobs' ? 'Retrieve relevant repairs' : context === 'appointments_scheduling' ? 'Retrieve repair appointments' : context === 'rent_tenancy' ? 'Retrieve rent and tenancy context' : 'Retrieve property evidence',
    primaryObject: context === 'repairs_jobs' ? 'repair_job' : context === 'appointments_scheduling' ? 'appointment' : context === 'rent_tenancy' ? 'tenancy' : 'property',
    primaryObjectLabel: context === 'repairs_jobs' ? 'Repair jobs' : context === 'appointments_scheduling' ? 'Appointments' : context === 'rent_tenancy' ? 'Rent and tenancy records' : 'Properties, notes and evidence',
    intent: 'find', filters, includeKeys: defaults,
    sortField: context === 'repairs_jobs' ? 'repair.reported_at' : context === 'appointments_scheduling' ? 'appointment.date' : context === 'rent_tenancy' ? 'tenancy.start_date' : 'evidence.created_at',
    sortFieldLabel: 'Most recent first', sortDirection: 'descending', limit: 100,
    explanation: `Autonomy will use the connected MRI Housing profile to retrieve the ${CONTEXTS[context].label.toLowerCase()} information described in the request and return canonical outputs for downstream nodes.`,
    warnings: ['The AI compiler was unavailable, so Autonomy created a conservative query from supported housing terms. Review the generated logic before saving.'],
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);

  try {
    const body = await req.json().catch(() => ({}));
    const context = body.context as Context;
    const request = String(body.request ?? '').trim();
    const variables = Array.isArray(body.available_variables) ? body.available_variables as Variable[] : [];
    if (!Object.prototype.hasOwnProperty.call(CONTEXTS, context)) return json({ error: 'A valid MRI Housing context is required.' }, 400);
    if (!request) return json({ error: 'Describe the information the Procedure needs.' }, 400);

    // Management-reporting requests are routed deterministically, without AI,
    // to the redacted reporting corpus rather than the job search.
    if (isReportingCorpusRequest(request)) {
      return json({
        suggested_label: 'Build redacted repairs reporting corpus',
        query: buildReportingCorpusQuery(context, request),
      });
    }


    const apiKey = Deno.env.get('LOVABLE_API_KEY');
    if (!apiKey) return json({ error: 'The AI compiler is not configured.' }, 503);

    const catalogue = CONTEXTS[context];
    const prompt = `You compile plain-English housing data requests into an inspectable, vendor-independent logical query.\n\nSelected context: ${catalogue.label}\nAllowed objects: ${catalogue.objects.join(', ')}\nAllowed fields: ${catalogue.fields.join(', ')}\nAllowed operators: ${OPERATORS.join(', ')}\nAllowed intents: find, get, count, latest\nAllowed sort directions: ascending, descending\nAllowed outputs: ${Object.keys(catalogue.outputs).join(', ')}\nAvailable dynamic variables: ${JSON.stringify(variables)}\n\nRules:\n- Preserve every material restriction in the request.\n- Use only allowed fields, operators, intents, sort directions and outputs, or an exact available variable token.\n- Use variable tokens exactly as supplied when the request refers to information from an earlier step.\n- Translate phrases such as current, open, previous 12 months, most recent and this property into explicit filters.\n- Do not invent MRI API names or endpoints.\n- Keep the result limit between 1 and 200.\n- Explain the query in service language.\n- Return warnings only where the request cannot be represented safely.\n\nRequest: ${request}`;
    const gateway = createOpenAICompatible({
      name: 'lovable',
      baseURL: 'https://ai.gateway.lovable.dev/v1',
      headers: {
        'Lovable-API-Key': apiKey,
        'X-Lovable-AIG-SDK': 'vercel-ai-sdk',
      },
    });

    let compiled: AiResult;
    try {
      const result = await generateText({
        model: gateway('google/gemini-3.6-flash'),
        system: 'You are the deterministic query-authoring assistant for Made Tech Autonomy.',
        prompt,
        output: Output.object({ schema: RESPONSE_SCHEMA }),
      });
      const parsed = RESPONSE_SCHEMA.safeParse(normaliseAiResult(result.output, context, request));
      if (!parsed.success) {
        console.error('[compile-mri-housing-query] Invalid structured output', parsed.error.flatten());
        return json({ error: 'The AI compiler returned an incomplete query. Please revise the request and try again.' }, 502);
      }
      compiled = parsed.data as AiResult;
    } catch (error) {
      if (NoObjectGeneratedError.isInstance(error)) {
        try {
          const candidate = RESPONSE_SCHEMA.safeParse(normaliseAiResult(JSON.parse(error.text), context, request));
          if (!candidate.success) {
            console.error('[compile-mri-housing-query] Invalid fallback output', candidate.error.flatten());
            return json({ error: 'The AI compiler returned an incomplete query. Please revise the request and try again.' }, 502);
          }
          compiled = candidate.data as AiResult;
        } catch {
          console.error('[compile-mri-housing-query] Invalid structured output', error.text);
          return json({ error: 'The AI compiler returned an invalid query. Please revise the request and try again.' }, 502);
        }
      } else {
        const message = error instanceof Error ? error.message : String(error);
        console.error('[compile-mri-housing-query] Gateway error', message);
        if (message.includes('429')) return json({ error: 'The AI compiler is busy. Please try again shortly.' }, 429);
        if (message.includes('402')) return json({ error: 'AI credits are exhausted. Add credits in Settings → Plans & credits.' }, 402);
        return json({ error: 'The AI compiler is temporarily unavailable. Please try again.' }, 502);
      }
    }

    const filters = compiled.filters
      .map((filter, index) => normaliseFilter(filter, context, variables, index))
      .filter(Boolean) as Array<Record<string, unknown>>;
    const outputCatalogue = CONTEXTS[context].outputs;
    const includeKeys = compiled.includeKeys.filter((key) => outputCatalogue[key]);
    const safeInclude = includeKeys.length ? includeKeys : Object.keys(outputCatalogue).slice(0, 3);
    const include = safeInclude.map((key) => ({
      key,
      label: outputCatalogue[key][0],
      type: outputCatalogue[key][1],
      sensitive: outputCatalogue[key][2],
    }));
    const limit = Math.max(1, Math.min(200, Number(compiled.limit) || 100));
    const executionPlan = buildPlan(context, request, filters, safeInclude, limit);
    const profileWarnings = executionPlan.some((step) => step.profileStatus === 'profile_required')
      ? ['The connected organisation must enable the required MRI API profile before this query can be previewed or published.']
      : [];

    return json({
      suggested_label: compiled.suggestedLabel,
      query: {
        schemaVersion: 1,
        context,
        primaryObject: compiled.primaryObject,
        primaryObjectLabel: compiled.primaryObjectLabel,
        intent: compiled.intent,
        filters,
        include,
        sort: compiled.sortField ? [{ field: compiled.sortField, fieldLabel: compiled.sortFieldLabel, direction: compiled.sortDirection }] : [],
        limit,
        explanation: compiled.explanation,
        executionPlan,
        warnings: [...compiled.warnings, ...profileWarnings],
        confidence: 0.9,
        compilerStatus: 'available',
      },
    });
  } catch (error) {
    console.error('[compile-mri-housing-query]', error);
    return json({ error: error instanceof Error ? error.message : 'The MRI Housing request could not be compiled.' }, 500);
  }
});
