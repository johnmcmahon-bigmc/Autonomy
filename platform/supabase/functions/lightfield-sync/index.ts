/**
 * Lightfield Sync — pulls records into the lightfield_* tables.
 *
 * POST  { integration_id, sync_types[], sync_source? }
 *   -> One sync log row per sync_type
 *   -> Pages through Lightfield endpoints with cursor pagination
 *   -> Upserts into the corresponding table keyed by (integration_id,
 *      lightfield_id)
 *   -> Updates integrations.last_synced_at on completion
 *
 * Supported sync_types:
 *   accounts | contacts | opportunities | meetings | transcripts | notes | tasks
 *
 * Transcripts piggyback on the meetings sync — each meeting row also pulls
 * its transcript if not already present. This avoids a second listing call
 * since /v1/transcripts is not a standalone endpoint in the spec we have.
 */
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { getLightfieldKey, lightfieldPaginate, lightfieldFetch } from '../_shared/lightfield.ts';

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

type SyncType = 'accounts' | 'contacts' | 'opportunities' | 'meetings' | 'transcripts' | 'notes' | 'tasks';

// ── Per-object mappers (Lightfield API row → DB row) ───────────────────────
//
// Lightfield's actual API shape (confirmed against /v1/opportunities):
//
//   {
//     id: "opp_xxx",
//     fields: {
//       "$name":      { value: "Vozo - Vee Max",  valueType: "TEXT" },
//       "$stage":     { value: "opt_0be7baba-…",  valueType: "SINGLE_SELECT" },
//       "$amount":    { value: 4101,              valueType: "CURRENCY" },
//       "$closeDate": { value: "2026-05-26T…",    valueType: "DATETIME" },
//       …
//     },
//     relationships: {
//       "$account":  { values: ["acc_xxx"],  objectType: "$account",  cardinality: "HAS_ONE" },
//       "$owner":    { values: [],           objectType: "$member",   cardinality: "HAS_ONE" },
//       "$champion": { values: ["con_xxx"],  objectType: "$contact",  cardinality: "HAS_MANY" },
//       …
//     },
//     createdAt: "…", updatedAt: "…", externalId: null, httpLink: "…"
//   }
//
// Everything we care about is either `r.fields.$<key>.value` or
// `r.relationships.$<rel>.values[]`. SINGLE_SELECT values are option IDs
// (`opt_<uuid>`), not labels — we pre-fetch /v1/<object>/definitions at the
// start of each sync to resolve them to human strings like "Demo".
//
// Mappers stay defensive: if the value is missing, the typed column gets
// null and the full payload is preserved in the `raw` jsonb column.

interface LightfieldField  { value?: unknown; valueType?: string; }
interface LightfieldRel    { values?: string[]; objectType?: string; cardinality?: string; }
interface LightfieldRecord {
  id: string;
  fields?:        Record<string, LightfieldField>;
  relationships?: Record<string, LightfieldRel>;
  createdAt?:     string;
  updatedAt?:     string;
  externalId?:    string | null;
  httpLink?:      string;
}

/** Read a field by trying each candidate key (with or without $ prefix) and
 *  falling back to legacy flat-top-level shape so existing partial rows in
 *  the DB still hydrate if Lightfield ever ships a flatter API. */
function f<T = unknown>(r: LightfieldRecord, ...keys: string[]): T | undefined {
  if (r?.fields && typeof r.fields === 'object') {
    for (const k of keys) {
      const dollarKey = k.startsWith('$') ? k : `$${k}`;
      const fv = r.fields[dollarKey];
      if (fv && fv.value !== undefined && fv.value !== null && fv.value !== '') return fv.value as T;
    }
  }
  // Legacy fallback for any older shape
  for (const k of keys) {
    const v = (r as unknown as Record<string, unknown>)?.[k.replace(/^\$/, '')];
    if (v !== undefined && v !== null && v !== '') return v as T;
  }
  return undefined;
}

function relOne(r: LightfieldRecord, key: string): string | undefined {
  const dollarKey = key.startsWith('$') ? key : `$${key}`;
  return r.relationships?.[dollarKey]?.values?.[0];
}

function relMany(r: LightfieldRecord, key: string): string[] {
  const dollarKey = key.startsWith('$') ? key : `$${key}`;
  return r.relationships?.[dollarKey]?.values ?? [];
}

/** Map a SINGLE_SELECT option ID to its human label using the cached
 *  definitions. Falls through to the raw option ID if no mapping is known —
 *  better to surface the ID than to drop the value entirely. */
type OptionLabels = Record<string /* objectType */, Record<string /* fieldKey */, Record<string /* optionId */, string /* label */>>>;

function resolveOption(
  optionLabels: OptionLabels,
  objectType: string,
  fieldKey: string,
  rawValue: unknown,
): string | undefined {
  if (typeof rawValue !== 'string') return undefined;
  const labelMap = optionLabels[objectType]?.[fieldKey];
  return labelMap?.[rawValue] ?? rawValue;
}

/** Strip the time component off a Lightfield DATETIME so it fits a `date`
 *  column. Returns null on falsy input. */
function isoDate(v?: unknown): string | null {
  if (typeof v !== 'string' || v.length < 10) return null;
  return v.slice(0, 10);
}

/** A handful of Lightfield TEXT fields ($competitors etc.) come as a
 *  comma-or-semicolon-separated single string. Parse to a string array for
 *  the typed columns that expect text[]. */
function splitList(v?: unknown): string[] {
  if (Array.isArray(v)) return v.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim());
  if (typeof v !== 'string' || !v.trim()) return [];
  return v.split(/[,;]\s*/).map(x => x.trim()).filter(Boolean);
}

// ── Per-object mappers ─────────────────────────────────────────────────────

function mapAccount(r: LightfieldRecord, integrationId: string, opts: OptionLabels, members: Members) {
  const ownerId = relOne(r, '$owner');
  const owner   = resolveMember(members, ownerId);
  return {
    integration_id:  integrationId,
    lightfield_id:   String(r.id),
    name:            f<string>(r, '$name') ?? null,
    domain:          f<string>(r, '$domain', '$website') ?? null,
    industry:        resolveOption(opts, '$account', '$industry',       f(r, '$industry')) ?? null,
    employees:       Number(f<number>(r, '$employees', '$headcount')) || null,
    arr:             Number(f<number>(r, '$arr', '$annualRevenue'))    || null,
    lifecycle_stage: resolveOption(opts, '$account', '$lifecycleStage', f(r, '$lifecycleStage', '$stage')) ?? null,
    health:          resolveOption(opts, '$account', '$health',         f(r, '$health', '$healthStatus')) ?? null,
    risk_score:      Number(f<number>(r, '$riskScore')) || null,
    owner_email:     owner.email,
    owner_name:      owner.name,
    owner_member_id: ownerId ?? null,
    tags:            splitList(f(r, '$tags')),
    properties:      r.fields ?? {},
    raw:             r,
    updated_at:      new Date().toISOString(),
    external_url:    r.httpLink ?? null,
    external_id:     r.externalId ?? null,
    ai_summary:      f<string>(r, '$accountStatus', '$summary', '$aiSummary') ?? null,
    contact_lightfield_ids:     relMany(r, '$it').length > 0 ? relMany(r, '$it') : relMany(r, '$contact'),
    opportunity_lightfield_ids: relMany(r, '$opportunity'),
    meeting_lightfield_ids:     relMany(r, '$meeting'),
  };
}

function mapContact(r: LightfieldRecord, integrationId: string, opts: OptionLabels, _members: Members) {
  return {
    integration_id:             integrationId,
    lightfield_id:              String(r.id),
    email:                      f<string>(r, '$email') ?? null,
    first_name:                 f<string>(r, '$firstName') ?? null,
    last_name:                  f<string>(r, '$lastName') ?? null,
    role:                       f<string>(r, '$role', '$jobTitle', '$title') ?? null,
    seniority:                  resolveOption(opts, '$contact', '$seniority', f(r, '$seniority')) ?? null,
    buying_committee_role:      resolveOption(opts, '$contact', '$buyingCommitteeRole', f(r, '$buyingCommitteeRole')) ?? null,
    account_lightfield_id:      relOne(r, '$account') ?? null,
    last_meeting_at:            (f<string>(r, '$lastMeetingAt', '$lastInteractionAt')) ?? null,
    last_transcript_mention_at: f<string>(r, '$lastTranscriptMentionAt') ?? null,
    engagement_score:           Number(f<number>(r, '$engagementScore')) || null,
    persona_classification:     resolveOption(opts, '$contact', '$personaClassification', f(r, '$personaClassification')) ?? null,
    properties:                 r.fields ?? {},
    raw:                        r,
    updated_at:                 new Date().toISOString(),
    external_url:               r.httpLink   ?? null,
    external_id:                r.externalId ?? null,
    linkedin_url:               f<string>(r, '$linkedinUrl', '$linkedIn', '$linkedin') ?? null,
    phone:                      f<string>(r, '$phone', '$phoneNumber') ?? null,
    opportunity_lightfield_ids: relMany(r, '$opportunity'),
    meeting_lightfield_ids:     relMany(r, '$meeting'),
  };
}

function mapOpportunity(r: LightfieldRecord, integrationId: string, opts: OptionLabels, members: Members) {
  const ownerId   = relOne(r, '$owner');
  const owner     = resolveMember(members, ownerId);
  const creatorId = relOne(r, '$createdBy');
  return {
    integration_id:         integrationId,
    lightfield_id:          String(r.id),
    name:                   f<string>(r, '$name') ?? null,
    stage:                  resolveOption(opts, '$opportunity', '$stage',            f(r, '$stage')) ?? null,
    forecast_category:      resolveOption(opts, '$opportunity', '$forecastCategory', f(r, '$forecastCategory')) ?? null,
    value:                  Number(f<number>(r, '$amount', '$value')) || null,
    win_probability:        Number(f<number>(r, '$winProbability', '$probability')) || null,
    risk_flags:             splitList(f(r, '$riskFlags', '$risks')),
    account_lightfield_id:  relOne(r, '$account') ?? null,
    owner_email:            owner.email,
    owner_name:             owner.name,
    close_date:             isoDate(f(r, '$closeDate', '$expectedCloseDate')),
    competitors_mentioned:  splitList(f(r, '$competitors')),
    last_meeting_at:        f<string>(r, '$lastInteractionAt', '$lastMeetingAt') ?? null,
    sentiment_trajectory:   Number(f<number>(r, '$sentimentTrajectory')) || null,
    days_in_stage:          Number(f<number>(r, '$daysInStage')) || null,
    properties:             r.fields ?? {},
    raw:                    r,
    updated_at:             new Date().toISOString(),
    // Added in migration 20260522000005:
    next_step:              f<string>(r, '$nextStep') ?? null,
    close_reason:           f<string>(r, '$closeReason') ?? null,
    ai_summary:             f<string>(r, '$opportunityStatus', '$aiSummary', '$summary') ?? null,
    external_url:           r.httpLink   ?? null,
    external_id:            r.externalId ?? null,
    owner_member_id:        ownerId   ?? null,
    created_by_member_id:   creatorId ?? null,
    contact_lightfield_ids: relMany(r, '$it').length > 0 ? relMany(r, '$it') : relMany(r, '$contact'),
    meeting_lightfield_ids: relMany(r, '$meeting'),
    note_lightfield_ids:    relMany(r, '$note'),
    task_lightfield_ids:    relMany(r, '$task'),
    buying_committee:       extractBuyingCommittee(r),
  };
}

function mapMeeting(r: LightfieldRecord, integrationId: string, _opts: OptionLabels, _members: Members) {
  const participants = relMany(r, '$participant');
  const ownerId      = relOne(r, '$owner');
  return {
    integration_id:             integrationId,
    lightfield_id:              String(r.id),
    title:                      f<string>(r, '$title', '$name') ?? null,
    participants:               participants.length > 0
                                  ? participants
                                  : (f<unknown[]>(r, '$participants') ?? []),
    start_time:                 f<string>(r, '$startTime', '$scheduledAt', '$startedAt') ?? null,
    end_time:                   f<string>(r, '$endTime', '$endedAt') ?? null,
    recording_url:              f<string>(r, '$recordingUrl', '$recording') ?? null,
    summary:                    f<string>(r, '$summary') ?? null,
    topics:                     splitList(f(r, '$topics')),
    sentiment_score:            Number(f<number>(r, '$sentimentScore', '$sentiment')) || null,
    account_lightfield_id:      relOne(r, '$account')     ?? null,
    opportunity_lightfield_id:  relOne(r, '$opportunity') ?? null,
    raw:                        r,
    updated_at:                 new Date().toISOString(),
    external_url:               r.httpLink   ?? null,
    external_id:                r.externalId ?? null,
    owner_member_id:            ownerId      ?? null,
  };
}

function mapTranscript(r: LightfieldRecord, integrationId: string, meetingLightfieldId: string) {
  return {
    integration_id:          integrationId,
    lightfield_id:           String(r.id ?? `tx_${meetingLightfieldId}`),
    meeting_lightfield_id:   meetingLightfieldId,
    transcript:              f<string>(r, '$transcript', '$text', '$content') ?? null,
    summary:                 f<string>(r, '$summary') ?? null,
    topics:                  splitList(f(r, '$topics')),
    objections:              splitList(f(r, '$objections')),
    competitors_mentioned:   splitList(f(r, '$competitors', '$competitorsMentioned')),
    next_actions:            splitList(f(r, '$nextActions')),
    feature_requests:        splitList(f(r, '$featureRequests')),
    churn_signals:           splitList(f(r, '$churnSignals')),
    expansion_signals:       splitList(f(r, '$expansionSignals')),
    sentiment_score:         Number(f<number>(r, '$sentimentScore', '$sentiment')) || null,
    sentiment_trajectory:    (f<unknown[]>(r, '$sentimentTrajectory') ?? []),
    raw:                     r,
    updated_at:              new Date().toISOString(),
  };
}

function mapNote(r: LightfieldRecord, integrationId: string, opts: OptionLabels, members: Members) {
  const authorId = relOne(r, '$author') ?? relOne(r, '$createdBy');
  const author   = resolveMember(members, authorId);
  return {
    integration_id:        integrationId,
    lightfield_id:         String(r.id),
    body:                  f<string>(r, '$body', '$content') ?? null,
    note_type:             resolveOption(opts, '$note', '$noteType', f(r, '$noteType')) ?? null,
    timestamp:             f<string>(r, '$timestamp') ?? r.createdAt ?? null,
    author_email:          author.email,
    author_name:           author.name,
    record_lightfield_id:  relOne(r, '$account') ?? relOne(r, '$opportunity') ?? relOne(r, '$contact') ?? null,
    record_type:           relOne(r, '$account')      ? 'account'
                          : relOne(r, '$opportunity') ? 'opportunity'
                          : relOne(r, '$contact')     ? 'contact'
                          : null,
    raw:                   r,
    updated_at:            new Date().toISOString(),
    external_url:          r.httpLink   ?? null,
    external_id:           r.externalId ?? null,
    author_member_id:      authorId     ?? null,
  };
}

function mapTask(r: LightfieldRecord, integrationId: string, opts: OptionLabels, members: Members) {
  const ownerId = relOne(r, '$owner') ?? relOne(r, '$assignee');
  const owner   = resolveMember(members, ownerId);
  return {
    integration_id:        integrationId,
    lightfield_id:         String(r.id),
    title:                 f<string>(r, '$title', '$name') ?? null,
    description:           f<string>(r, '$description', '$body') ?? null,
    task_type:             resolveOption(opts, '$task', '$taskType', f(r, '$taskType')) ?? null,
    status:                resolveOption(opts, '$task', '$status',   f(r, '$status'))   ?? null,
    due_date:              isoDate(f(r, '$dueDate', '$dueAt')),
    owner_email:           owner.email,
    owner_name:            owner.name,
    record_lightfield_id:  relOne(r, '$opportunity') ?? relOne(r, '$account') ?? relOne(r, '$contact') ?? null,
    record_type:           relOne(r, '$opportunity') ? 'opportunity'
                          : relOne(r, '$account')    ? 'account'
                          : relOne(r, '$contact')    ? 'contact'
                          : null,
    raw:                   r,
    updated_at:            new Date().toISOString(),
    external_url:          r.httpLink   ?? null,
    external_id:           r.externalId ?? null,
    owner_member_id:       ownerId      ?? null,
  };
}

// ── Definitions pre-fetch ─────────────────────────────────────────────────
//
// Each /v1/<object>/definitions response describes the field schema for that
// object — including the SINGLE_SELECT options. We harvest those into a
// nested map so the mappers can resolve opt_<uuid> → "Demo".
//
// The exact response shape isn't documented in the API notes we have, so
// this is conservative: we recognise a handful of plausible nesting
// patterns. Unknown shapes log a one-line warning and the mappers continue
// with bare option IDs — the sync still completes, the data just shows the
// raw option ID instead of a human label until we patch the parser.

async function loadOptionLabels(
  apiKey: string,
  // Optional supabase client — when provided, the resolved label maps are
  // persisted to lightfield_field_definitions so backfill RPCs and
  // downstream tools can resolve option IDs after the sync completes.
  supabase?: any,                 // eslint-disable-line @typescript-eslint/no-explicit-any
  integrationId?: string,
): Promise<OptionLabels> {
  // Explicit path map. The previous auto-pluralisation (`opportunity` + 's'
  // = `opportunitys`) silently hit a 404 for the one endpoint we need most.
  const DEFINITIONS_PATHS: Record<string, string> = {
    '$account':     '/accounts/definitions',
    '$contact':     '/contacts/definitions',
    '$opportunity': '/opportunities/definitions',
    '$meeting':     '/meetings/definitions',
    '$note':        '/notes/definitions',
    '$task':        '/tasks/definitions',
  };
  const out: OptionLabels = {};

  for (const [obj, path] of Object.entries(DEFINITIONS_PATHS)) {
    try {
      const res = await lightfieldFetch<unknown>(apiKey, path);
      if (!res.ok) {
        console.warn(`[lightfield-sync] definitions for ${obj} returned HTTP ${res.status}`);
        continue;
      }

      // Best-effort parse — accept the most likely shapes.
      const defs = res.data;
      const items: Array<Record<string, unknown>> =
          Array.isArray((defs as { data?: unknown[] })?.data) ? (defs as { data: Array<Record<string, unknown>> }).data
        : Array.isArray((defs as { fields?: unknown[] })?.fields) ? (defs as { fields: Array<Record<string, unknown>> }).fields
        : Array.isArray(defs) ? (defs as Array<Record<string, unknown>>)
        : [];

      if (items.length === 0) {
        console.log(`[lightfield-sync] definitions for ${obj}: no recognisable items, raw=`, JSON.stringify(defs).slice(0, 400));
        continue;
      }

      const objMap: Record<string, Record<string, string>> = {};
      const persistRows: Array<{
        integration_id: string;
        object_type:    string;
        field_key:      string;
        field_label:    string | null;
        field_type:     string | null;
        is_custom:      boolean;
        raw:            unknown;
      }> = [];

      for (const item of items) {
        // Field key candidates
        const key = (item.key ?? item.name ?? item.fieldKey ?? item.field) as string | undefined;
        if (!key) continue;
        // Options candidates
        const opts: Array<Record<string, unknown>> | undefined =
            Array.isArray(item.options)        ? item.options as Array<Record<string, unknown>>
          : Array.isArray(item.values)         ? item.values as Array<Record<string, unknown>>
          : Array.isArray(item.allowedValues)  ? item.allowedValues as Array<Record<string, unknown>>
          : undefined;
        if (!opts || opts.length === 0) continue;

        const map: Record<string, string> = {};
        for (const o of opts) {
          const id    = (o.id ?? o.value ?? o.key) as string | undefined;
          const label = (o.label ?? o.name ?? o.title ?? id) as string | undefined;
          if (id && label) map[id] = label;
        }
        if (Object.keys(map).length > 0) objMap[key] = map;

        // Persist for the backfill RPC + UI hints
        if (supabase && integrationId) {
          persistRows.push({
            integration_id: integrationId,
            object_type:    obj,
            field_key:      key,
            field_label:    (item.label ?? item.displayName ?? null) as string | null,
            field_type:     (item.valueType ?? item.type ?? null) as string | null,
            is_custom:      !key.startsWith('$'),
            raw:            { ...item, options: map },
          });
        }
      }

      if (Object.keys(objMap).length > 0) out[obj] = objMap;

      // Upsert persisted definitions so the backfill RPC can resolve
      // option IDs without re-hitting the API.
      if (supabase && integrationId && persistRows.length > 0) {
        const { error } = await supabase
          .from('lightfield_field_definitions')
          .upsert(persistRows, { onConflict: 'integration_id,object_type,field_key' });
        if (error) {
          console.warn(`[lightfield-sync] failed to persist definitions for ${obj}:`, error.message);
        }
      }

      console.log(`[lightfield-sync] definitions ${obj}: resolved ${Object.keys(objMap).length} enum fields, persisted ${persistRows.length}`);
    } catch (err) {
      console.warn(`[lightfield-sync] definitions for ${obj} threw`, (err as Error).message);
    }
  }
  return out;
}

// ── Members lookup ─────────────────────────────────────────────────────────
//
// Opportunities, accounts, meetings, notes, tasks all expose their owner
// (and author / createdBy / etc.) as a Lightfield member ID like
// mem_<uuid>. To populate owner_email / owner_name columns we need a
// member_id → { email, name } map. /v1/members returns the workspace's
// members in the same fields/relationships envelope as every other object.

interface MemberInfo { email: string | null; name: string | null; }
type Members = Record<string, MemberInfo>;

async function loadMembers(apiKey: string): Promise<Members> {
  const out: Members = {};
  try {
    for await (const batch of lightfieldPaginate<LightfieldRecord>(apiKey, '/members')) {
      for (const m of batch) {
        if (!m?.id) continue;
        out[m.id] = {
          email: f<string>(m, '$email') ?? null,
          name:  f<string>(m, '$name', '$displayName', '$fullName') ?? null,
        };
      }
    }
    console.log(`[lightfield-sync] members: loaded ${Object.keys(out).length}`);
  } catch (err) {
    console.warn(`[lightfield-sync] members lookup failed`, (err as Error).message);
  }
  return out;
}

function resolveMember(members: Members, memberId?: string): MemberInfo {
  if (!memberId) return { email: null, name: null };
  return members[memberId] ?? { email: null, name: null };
}

// ── Buying committee ───────────────────────────────────────────────────────
//
// Lightfield models buying-committee membership as 8 distinct relationship
// keys on the opportunity record. We collapse them into one jsonb column
// so downstream queries / agents have a single canonical place to read:
//
//   buying_committee: {
//     champion:                ["con_xxx"],
//     evaluator:               ["con_yyy"],
//     procurement:             [],
//     budget_holder:           ["con_zzz"],
//     contract_signer:         [],
//     final_decision_maker:    ["con_zzz"],
//     implementation_partner:  [],
//     legal:                   []
//   }

const BUYING_COMMITTEE_RELATIONS: Record<string, string> = {
  '$champion':              'champion',
  '$evaluator':             'evaluator',
  '$procurement':           'procurement',
  '$budgetHolder':          'budget_holder',
  '$contractSigner':        'contract_signer',
  '$finalDecisionMaker':    'final_decision_maker',
  '$implementationPartner': 'implementation_partner',
  '$legal':                 'legal',
};

function extractBuyingCommittee(r: LightfieldRecord): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [relKey, canonical] of Object.entries(BUYING_COMMITTEE_RELATIONS)) {
    const ids = relMany(r, relKey);
    out[canonical] = ids;
  }
  return out;
}

// ── Sync runner ────────────────────────────────────────────────────────────
async function runSync(
  supabase: any,
  integrationId: string,
  apiKey: string,
  syncType: SyncType,
  syncSource: string,
  syncRunId: string,
  optionLabels: OptionLabels,
  members: Members,
): Promise<{ processed: number; created: number; updated: number }> {
  // Open log row
  const { data: logRow, error: logErr } = await supabase
    .from('lightfield_sync_logs')
    .insert({
      integration_id: integrationId,
      sync_type:      syncType,
      status:         'running',
      sync_source:    syncSource,
      sync_run_id:    syncRunId,
    })
    .select('id')
    .single();
  if (logErr) throw logErr;
  const logId = logRow.id;

  let processed = 0;
  let created   = 0;
  let updated   = 0;

  try {
    if (syncType === 'transcripts') {
      // Transcripts are fetched per-meeting in the meetings sync. Running
      // a transcripts-only sync re-walks the already-stored meetings table
      // and back-fills any missing transcripts.
      const { data: meetings } = await supabase
        .from('lightfield_meetings')
        .select('lightfield_id')
        .eq('integration_id', integrationId);
      for (const m of meetings ?? []) {
        const res = await lightfieldFetch<{ data?: any } | any>(
          apiKey,
          `/meetings/${m.lightfield_id}/transcript`,
        );
        // 404 is acceptable — meeting has no transcript yet
        if (!res.ok && res.status !== 404) {
          throw new Error(`transcripts: HTTP ${res.status} ${res.errorText ?? ''}`);
        }
        if (!res.ok) { processed += 1; continue; }
        const payload = (res.data as any)?.data ?? res.data;
        if (!payload) { processed += 1; continue; }
        const row = mapTranscript(payload, integrationId, m.lightfield_id);
        const { data: existing } = await supabase
          .from('lightfield_transcripts')
          .select('id')
          .eq('integration_id', integrationId)
          .eq('lightfield_id', row.lightfield_id)
          .maybeSingle();
        if (existing) updated += 1; else created += 1;
        await supabase.from('lightfield_transcripts').upsert(row, {
          onConflict: 'integration_id,lightfield_id',
        });
        processed += 1;
      }
    } else {
      const pathByType: Record<Exclude<SyncType, 'transcripts'>, string> = {
        accounts:      '/accounts',
        contacts:      '/contacts',
        opportunities: '/opportunities',
        meetings:      '/meetings',
        notes:         '/notes',
        tasks:         '/tasks',
      };
      const tableByType: Record<Exclude<SyncType, 'transcripts'>, string> = {
        accounts:      'lightfield_accounts',
        contacts:      'lightfield_contacts',
        opportunities: 'lightfield_opportunities',
        meetings:      'lightfield_meetings',
        notes:         'lightfield_notes',
        tasks:         'lightfield_tasks',
      };
      const mapperByType: Record<Exclude<SyncType, 'transcripts'>, (r: LightfieldRecord, id: string, opts: OptionLabels, m: Members) => Record<string, unknown>> = {
        accounts:      mapAccount,
        contacts:      mapContact,
        opportunities: mapOpportunity,
        meetings:      mapMeeting,
        notes:         mapNote,
        tasks:         mapTask,
      };

      const path   = pathByType[syncType];
      const table  = tableByType[syncType];
      const mapper = mapperByType[syncType];

      let loggedFirstRow = false;
      for await (const batch of lightfieldPaginate<LightfieldRecord>(apiKey, path)) {
        // Log the first raw row so future field-name mismatches are easy to
        // diagnose without re-running diagnostic SQL.
        if (!loggedFirstRow && batch.length > 0) {
          console.log(
            `[lightfield-sync] ${syncType} sample row:`,
            JSON.stringify(batch[0]).slice(0, 1200),
          );
          loggedFirstRow = true;
        }
        const rows = batch.map(r => mapper(r, integrationId, optionLabels, members));
        // For per-row created/updated counts we'd need to check existence
        // beforehand. To stay efficient we do a bulk SELECT of the ids
        // first, then upsert.
        const ids = rows.map(r => r.lightfield_id);
        const { data: existing } = await supabase
          .from(table)
          .select('lightfield_id')
          .eq('integration_id', integrationId)
          .in('lightfield_id', ids);
        const existingSet = new Set((existing ?? []).map((e: any) => e.lightfield_id));
        created += rows.filter(r => !existingSet.has(r.lightfield_id)).length;
        updated += rows.filter(r => existingSet.has(r.lightfield_id)).length;
        await supabase.from(table).upsert(rows, {
          onConflict: 'integration_id,lightfield_id',
        });
        processed += rows.length;

        // Update the running-log so the React poller can show live counts
        await supabase
          .from('lightfield_sync_logs')
          .update({ records_processed: processed, records_created: created, records_updated: updated })
          .eq('id', logId);
      }

      // Side-effect: fetch transcripts inline when syncing meetings, since
      // /meetings/{id}/transcript is a separate endpoint and transcripts
      // are the marquee Lightfield feature.
      if (syncType === 'meetings') {
        const { data: meetings } = await supabase
          .from('lightfield_meetings')
          .select('lightfield_id')
          .eq('integration_id', integrationId);
        for (const m of meetings ?? []) {
          const res = await lightfieldFetch<any>(apiKey, `/meetings/${m.lightfield_id}/transcript`);
          if (!res.ok) continue; // 404s are fine, transient errors logged in helper
          const payload = (res.data as any)?.data ?? res.data;
          if (!payload) continue;
          const row = mapTranscript(payload, integrationId, m.lightfield_id);
          await supabase.from('lightfield_transcripts').upsert(row, {
            onConflict: 'integration_id,lightfield_id',
          });
        }
      }
    }

    await supabase
      .from('lightfield_sync_logs')
      .update({
        status:            'completed',
        records_processed: processed,
        records_created:   created,
        records_updated:   updated,
        completed_at:      new Date().toISOString(),
      })
      .eq('id', logId);

    return { processed, created, updated };
  } catch (err) {
    await supabase
      .from('lightfield_sync_logs')
      .update({
        status:        'failed',
        error_message: (err as Error).message ?? String(err),
        completed_at:  new Date().toISOString(),
      })
      .eq('id', logId);
    throw err;
  }
}

// ── Entrypoint ─────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  try {
    const { integration_id, sync_types, sync_source } = await req.json();
    if (!integration_id) return json({ error: 'integration_id is required' }, 400);
    const types: SyncType[] = Array.isArray(sync_types) && sync_types.length > 0
      ? sync_types
      : ['accounts', 'contacts', 'opportunities', 'meetings', 'notes', 'tasks'];

    const apiKey = await getLightfieldKey(supabase, integration_id);

    // One run ID stamped on every log row this invocation writes. Lets the
    // UI group log rows by explicit run instead of by 5-minute proximity,
    // so a retry after a failed sync doesn't get merged with the new run.
    const syncRunId = crypto.randomUUID();

    // Pre-fetch SINGLE_SELECT option labels + member roster up-front. Two
    // round-trips total at sync start: option labels turn opt_<uuid> → "Demo"
    // and members turn mem_<uuid> → { email, name } for the owner / author /
    // createdBy columns. Definitions are persisted to
    // lightfield_field_definitions so the backfill RPC can resolve labels
    // for existing rows without re-hitting Lightfield.
    const [optionLabels, members] = await Promise.all([
      loadOptionLabels(apiKey, supabase, integration_id),
      loadMembers(apiKey),
    ]);

    const results: Record<string, unknown> = { sync_run_id: syncRunId };
    for (const t of types) {
      try {
        results[t] = await runSync(supabase, integration_id, apiKey, t, sync_source ?? 'manual', syncRunId, optionLabels, members);
      } catch (err) {
        results[t] = { error: (err as Error).message ?? String(err) };
      }
    }

    // Mark integration as recently synced (best-effort)
    await supabase
      .from('integrations')
      .update({ last_synced_at: new Date().toISOString() })
      .eq('id', integration_id);

    return json({ success: true, results });
  } catch (err) {
    console.error('[lightfield-sync] unexpected error', err);
    return json({ error: (err as Error).message ?? 'Unexpected error' }, 500);
  }
});
