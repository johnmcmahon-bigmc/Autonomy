// ─────────────────────────────────────────────────────────────────────────────
// gtm-hq-writer — central write dispatcher for the Vee GTM HQ artefacts.
//
// Invoked by star-executor (and any future write client) with:
//   {
//     productId, organizationId,
//     executionId, nodeId, starId,
//     objectKey: VeeObjectKey,
//     recordSelector: SelectorSpec,
//     writeMode: 'suggest' | 'draft_version' | 'patch_active',
//     payload: { fieldPatches?, suggestionItems?, brief? },
//     intentContract: string,
//     validateBeforeCommit: boolean,
//     dryRun?: boolean
//   }
//
// Returns:
//   { ok, writeLogId, suggestionIds?, recordIds?, updatedPaths?, dryRunReport? }
//
// Idempotency: writes to vee_write_log keyed by hash(executionId + nodeId +
// objectKey + payload). On retry the row already exists and we short-circuit
// with the cached result.
// ─────────────────────────────────────────────────────────────────────────────

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.52.0";
import {
  VEE_OBJECTS,
  VeeObjectKey,
  SelectorSpec,
  WriteMode,
  isVeeObjectKey,
  canonicalObjectKey,
} from "../_shared/veeObjects.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// ── Request types ───────────────────────────────────────────────────────────

interface WriteRequest {
  productId: string;
  organizationId: string;
  executionId: string;
  nodeId: string;
  starId?: string;
  objectKey: VeeObjectKey;
  recordSelector: SelectorSpec;
  writeMode: WriteMode;
  payload: {
    fieldPatches?: Record<string, unknown>;
    suggestionItems?: Array<{
      targetPath: string;
      proposedValue: unknown;
      rationale?: string;
      sources?: unknown[];
      confidence?: number;
    }>;
    brief?: string;
  };
  intentContract?: string;
  validateBeforeCommit?: boolean;
  dryRun?: boolean;
}

interface WriteResponse {
  ok: boolean;
  writeLogId?: string;
  suggestionIds?: string[];
  recordIds?: string[];
  updatedPaths?: string[];
  dryRunReport?: unknown;
  cached?: boolean;
  error?: string;
  validationReport?: unknown;
}

// ── Idempotency hashing ─────────────────────────────────────────────────────

async function sha256Hex(input: string): Promise<string> {
  const buf = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(",")}}`;
}

async function buildIdempotencyKey(req: WriteRequest): Promise<string> {
  const payloadHash = await sha256Hex(stableStringify({
    objectKey: req.objectKey,
    recordSelector: req.recordSelector,
    writeMode: req.writeMode,
    payload: req.payload,
  }));
  return `${req.executionId}:${req.nodeId}:${req.objectKey}:${payloadHash}`;
}

// ── Schema validation ───────────────────────────────────────────────────────

function validateFieldPaths(
  objectKey: VeeObjectKey,
  fieldPatches: Record<string, unknown>,
): string[] {
  const spec = VEE_OBJECTS[objectKey];
  const allowed = spec.write.writableFields;
  // Allow wildcard matches like 'sections.*.content_md' against 'sections.123.content_md'
  return Object.keys(fieldPatches).filter((path) => {
    return !allowed.some((pattern) => matchesPattern(pattern, path));
  });
}

function matchesPattern(pattern: string, path: string): boolean {
  if (pattern === path) return true;
  if (!pattern.includes("*")) return false;
  const regex = new RegExp("^" + pattern.replace(/\./g, "\\.").replace(/\*/g, "[^.]+") + "$");
  return regex.test(path);
}

// ── Set a value at a dot-path inside an object ──────────────────────────────

function setAtPath(target: Record<string, unknown>, path: string, value: unknown): void {
  const keys = path.split(".");
  let cursor: Record<string, unknown> = target;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i];
    if (cursor[k] == null || typeof cursor[k] !== "object" || Array.isArray(cursor[k])) {
      cursor[k] = {};
    }
    cursor = cursor[k] as Record<string, unknown>;
  }
  cursor[keys[keys.length - 1]] = value;
}

function getAtPath(source: Record<string, unknown> | null | undefined, path: string): unknown {
  if (!source) return undefined;
  return path.split(".").reduce<unknown>((acc, k) => {
    if (acc == null || typeof acc !== "object") return undefined;
    return (acc as Record<string, unknown>)[k];
  }, source);
}

// ── Record lookup (resolves SelectorSpec → primary key) ────────────────────

async function resolveTargetRecord(
  supabase: SupabaseClient,
  productId: string,
  objectKey: VeeObjectKey,
  selector: SelectorSpec,
): Promise<{ id?: string; record?: Record<string, unknown> | null } | { error: string }> {
  const spec = VEE_OBJECTS[objectKey];
  const { table, primaryKey, cardinality, activeFilter } = spec.read;

  if (cardinality === "derived") {
    return { error: `Object ${objectKey} is read-only (derived); cannot write` };
  }

  let q = supabase.from(table).select("*").eq("product_id", productId);
  if (activeFilter) {
    for (const [k, v] of Object.entries(activeFilter)) {
      q = q.eq(k, v as never);
    }
  }

  if (selector.kind === "singleton") {
    const { data, error } = await q.maybeSingle();
    if (error && error.code !== "PGRST116") return { error: error.message };
    return { id: (data as Record<string, unknown> | null)?.[primaryKey] as string | undefined, record: data };
  }

  if (selector.kind === "by_id") {
    const { data, error } = await q.eq(primaryKey, selector.id).maybeSingle();
    if (error && error.code !== "PGRST116") return { error: error.message };
    return { id: selector.id, record: data };
  }

  if (selector.kind === "by_field") {
    const { data, error } = await q.eq(selector.field, selector.value).maybeSingle();
    if (error && error.code !== "PGRST116") return { error: error.message };
    return { id: (data as Record<string, unknown> | null)?.[primaryKey] as string | undefined, record: data };
  }

  return { error: `Unresolved selector kind: ${(selector as { kind: string }).kind}` };
}

// ─────────────────────────────────────────────────────────────────────────────
// HANDLERS — one per (objectKey, writeMode) pair
// ─────────────────────────────────────────────────────────────────────────────

interface HandlerCtx {
  supabase: SupabaseClient;
  req: WriteRequest;
}

type Handler = (ctx: HandlerCtx) => Promise<WriteResponse>;

// ── Generic suggestion handler (works for any flat-upsert / parent object) ──

const suggestGeneric: Handler = async ({ supabase, req }) => {
  const { productId, organizationId, executionId, nodeId, objectKey, recordSelector } = req;
  const items = req.payload.suggestionItems ?? deriveSuggestionItems(req);
  if (!items.length) {
    return { ok: false, error: "No suggestion items provided or derivable from brief" };
  }

  // Look up current values for diff visibility
  const lookup = await resolveTargetRecord(supabase, productId, objectKey, recordSelector);
  if ("error" in lookup) {
    // Allow suggesting on records that don't exist yet
    console.warn(`[gtm-hq-writer] resolveTargetRecord soft-failed:`, lookup.error);
  }

  if (req.dryRun) {
    return { ok: true, dryRunReport: { items, currentRecord: "record" in lookup ? lookup.record : null } };
  }

  const rows = items.map((it) => ({
    product_id: productId,
    organization_id: organizationId,
    object_key: objectKey,
    record_selector: recordSelector as unknown as Record<string, unknown>,
    target_path: it.targetPath,
    proposed_value: it.proposedValue ?? null,
    current_value: "record" in lookup ? getAtPath(lookup.record ?? null, it.targetPath) ?? null : null,
    rationale: it.rationale ?? null,
    sources: it.sources ?? [],
    confidence: it.confidence ?? null,
    created_by: `agent:${req.starId ?? "unknown"}`,
    execution_id: executionId,
    node_id: nodeId,
    brief_snapshot: req.payload.brief ?? null,
  }));

  const { data, error } = await supabase
    .from("vee_suggestions")
    .insert(rows)
    .select("id");

  if (error) return { ok: false, error: error.message };

  return {
    ok: true,
    suggestionIds: (data ?? []).map((r) => r.id as string),
  };
};

// ── Positioning suggestions → native positioning_suggestions table ──────────

const suggestPositioning: Handler = async ({ supabase, req }) => {
  const { productId, executionId, nodeId } = req;
  const items = req.payload.suggestionItems ?? deriveSuggestionItems(req);
  if (!items.length) {
    return { ok: false, error: "No suggestion items provided or derivable from brief" };
  }

  // Find active canvas to link suggestions to
  const { data: canvas } = await supabase
    .from("positioning_canvas_versions")
    .select("id")
    .eq("product_id", productId)
    .eq("status", "active")
    .maybeSingle();

  if (req.dryRun) {
    return { ok: true, dryRunReport: { items, canvasId: (canvas as { id?: string } | null)?.id ?? null } };
  }

  const rows = items.map((it) => ({
    product_id: productId,
    canvas_id: (canvas as { id?: string } | null)?.id ?? null,
    target_path: it.targetPath,
    proposed_value: it.proposedValue ?? null,
    rationale: it.rationale ?? null,
    sources: Array.isArray(it.sources)
      ? it.sources.map((s) => (typeof s === "string" ? s : JSON.stringify(s)))
      : [],
    status: "pending",
    created_by: `agent:${req.starId ?? executionId}`,
  }));

  const { data, error } = await supabase
    .from("positioning_suggestions")
    .insert(rows)
    .select("id");

  if (error) return { ok: false, error: error.message };
  return {
    ok: true,
    suggestionIds: (data ?? []).map((r) => r.id as string),
  };
};

// ── Messaging suggestions → native messaging_house_suggestions table ────────

const suggestMessaging: Handler = async ({ supabase, req }) => {
  const { productId, executionId, nodeId } = req;
  const items = req.payload.suggestionItems ?? deriveSuggestionItems(req);
  if (!items.length) {
    return { ok: false, error: "No suggestion items provided or derivable from brief" };
  }

  const { data: canvas } = await supabase
    .from("messaging_house_versions")
    .select("id")
    .eq("product_id", productId)
    .eq("status", "active")
    .maybeSingle();

  if (req.dryRun) {
    return { ok: true, dryRunReport: { items, canvasId: (canvas as { id?: string } | null)?.id ?? null } };
  }

  const rows = items.map((it) => ({
    product_id: productId,
    canvas_id: (canvas as { id?: string } | null)?.id ?? null,
    target_path: it.targetPath,
    proposed_value: it.proposedValue ?? null,
    rationale: it.rationale ?? null,
    sources: Array.isArray(it.sources)
      ? it.sources.map((s) => (typeof s === "string" ? s : JSON.stringify(s)))
      : [],
    status: "pending",
    created_by: `agent:${req.starId ?? executionId}`,
  }));

  const { data, error } = await supabase
    .from("messaging_house_suggestions")
    .insert(rows)
    .select("id");

  if (error) return { ok: false, error: error.message };
  return {
    ok: true,
    suggestionIds: (data ?? []).map((r) => r.id as string),
  };
};

// ── Flat upsert (ICP, value_proposition, personas) ──────────────────────────

const patchActiveFlat: Handler = async ({ supabase, req }) => {
  const { productId, objectKey, recordSelector } = req;
  const spec = VEE_OBJECTS[objectKey];
  const fieldPatches = req.payload.fieldPatches ?? deriveFieldPatches(req);
  if (!fieldPatches || Object.keys(fieldPatches).length === 0) {
    return { ok: false, error: "No fieldPatches provided" };
  }

  const invalid = validateFieldPaths(objectKey, fieldPatches);
  if (invalid.length > 0) {
    return { ok: false, error: `Disallowed fields: ${invalid.join(", ")}` };
  }

  // Find target record
  const lookup = await resolveTargetRecord(supabase, productId, objectKey, recordSelector);
  if ("error" in lookup) return { ok: false, error: lookup.error };

  // Build the update object (merge JSONB sub-objects, replace top-level scalars)
  const updates: Record<string, unknown> = {};
  for (const [path, value] of Object.entries(fieldPatches)) {
    const parts = path.split(".");
    if (parts.length === 1) {
      updates[parts[0]] = value;
    } else {
      // For nested JSONB, fetch current value, merge, set top-level
      const topKey = parts[0];
      const current = (lookup.record?.[topKey] ?? {}) as Record<string, unknown>;
      const merged = { ...current };
      setAtPath(merged, parts.slice(1).join("."), value);
      updates[topKey] = merged;
    }
  }

  if (req.dryRun) {
    return { ok: true, dryRunReport: { mode: "upsert", table: spec.read.table, recordId: lookup.id, updates } };
  }

  let recordIds: string[] = [];
  if (lookup.id) {
    const { data, error } = await supabase
      .from(spec.read.table)
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq(spec.read.primaryKey, lookup.id)
      .select(spec.read.primaryKey);
    if (error) return { ok: false, error: error.message };
    recordIds = (data ?? []).map((r) => (r as Record<string, unknown>)[spec.read.primaryKey] as string);
  } else {
    // Insert new record (singleton create or by_field upsert)
    const insertPayload: Record<string, unknown> = { ...updates, product_id: productId };
    // Pull selector fields into payload when by_field (e.g. role_title='CFO')
    if (recordSelector.kind === "by_field") {
      insertPayload[recordSelector.field] = recordSelector.value;
    }
    const { data, error } = await supabase
      .from(spec.read.table)
      .insert(insertPayload)
      .select(spec.read.primaryKey);
    if (error) return { ok: false, error: error.message };
    recordIds = (data ?? []).map((r) => (r as Record<string, unknown>)[spec.read.primaryKey] as string);
  }

  return {
    ok: true,
    recordIds,
    updatedPaths: Object.keys(fieldPatches),
  };
};

// ── Battlecards: parent (competitors) + children (comp_battlecards, sections)

const patchActiveBattlecards: Handler = async ({ supabase, req }) => {
  const { productId, recordSelector } = req;
  const fieldPatches = req.payload.fieldPatches ?? deriveFieldPatches(req);
  if (!fieldPatches || Object.keys(fieldPatches).length === 0) {
    return { ok: false, error: "No fieldPatches provided" };
  }

  const invalid = validateFieldPaths("battlecards", fieldPatches);
  if (invalid.length > 0) {
    return { ok: false, error: `Disallowed fields: ${invalid.join(", ")}` };
  }

  // Locate the competitor
  let competitorQ = supabase.from("competitors").select("id, name").eq("product_id", productId);
  if (recordSelector.kind === "by_id") competitorQ = competitorQ.eq("id", recordSelector.id);
  else if (recordSelector.kind === "by_field") competitorQ = competitorQ.eq(recordSelector.field, recordSelector.value);
  else return { ok: false, error: "Battlecards require a record selector (by_id or by_field, e.g. name)" };

  const { data: competitor, error: cErr } = await competitorQ.maybeSingle();
  if (cErr && cErr.code !== "PGRST116") return { ok: false, error: cErr.message };
  if (!competitor) return { ok: false, error: "Competitor not found" };

  const competitorId = (competitor as { id: string }).id;
  const competitorUpdates: Record<string, unknown> = {};
  const battlecardUpdates: Record<string, unknown> = {};
  const sectionUpdates = new Map<string, Record<string, unknown>>(); // section_key → updates

  for (const [path, value] of Object.entries(fieldPatches)) {
    if (path.startsWith("battlecard.")) {
      battlecardUpdates[path.slice("battlecard.".length)] = value;
    } else if (path.startsWith("sections.")) {
      // sections.<key>.<field>
      const parts = path.split(".");
      const sectionKey = parts[1];
      const sectionField = parts.slice(2).join(".");
      const current = sectionUpdates.get(sectionKey) ?? {};
      current[sectionField] = value;
      sectionUpdates.set(sectionKey, current);
    } else {
      competitorUpdates[path] = value;
    }
  }

  if (req.dryRun) {
    return {
      ok: true,
      dryRunReport: { competitorId, competitorUpdates, battlecardUpdates, sectionUpdates: Object.fromEntries(sectionUpdates) },
    };
  }

  const updatedPaths: string[] = [];

  // 1. Competitor row
  if (Object.keys(competitorUpdates).length > 0) {
    const { error } = await supabase
      .from("competitors")
      .update({ ...competitorUpdates, updated_at: new Date().toISOString() })
      .eq("id", competitorId);
    if (error) return { ok: false, error: `competitors update: ${error.message}` };
    updatedPaths.push(...Object.keys(competitorUpdates));
  }

  // 2. Battlecard row (upsert if missing)
  let battlecardId: string | undefined;
  if (Object.keys(battlecardUpdates).length > 0) {
    const { data: existing } = await supabase
      .from("comp_battlecards")
      .select("id, organization_id")
      .eq("competitor_id", competitorId)
      .maybeSingle();

    if (existing) {
      battlecardId = (existing as { id: string }).id;
      const { error } = await supabase
        .from("comp_battlecards")
        .update({ ...battlecardUpdates, last_refreshed_at: new Date().toISOString() })
        .eq("id", battlecardId);
      if (error) return { ok: false, error: `comp_battlecards update: ${error.message}` };
    } else {
      const { data, error } = await supabase
        .from("comp_battlecards")
        .insert({
          competitor_id: competitorId,
          organization_id: req.organizationId,
          ...battlecardUpdates,
          last_refreshed_at: new Date().toISOString(),
        })
        .select("id")
        .single();
      if (error) return { ok: false, error: `comp_battlecards insert: ${error.message}` };
      battlecardId = (data as { id: string }).id;
    }
    updatedPaths.push(...Object.keys(battlecardUpdates).map((k) => `battlecard.${k}`));
  }

  // 3. Sections (upsert each section_key)
  if (sectionUpdates.size > 0) {
    // Ensure we have a battlecard_id
    if (!battlecardId) {
      const { data: bc } = await supabase
        .from("comp_battlecards")
        .select("id")
        .eq("competitor_id", competitorId)
        .maybeSingle();
      battlecardId = (bc as { id?: string } | null)?.id;
      if (!battlecardId) {
        // Create empty battlecard parent
        const { data: created, error } = await supabase
          .from("comp_battlecards")
          .insert({ competitor_id: competitorId, organization_id: req.organizationId })
          .select("id")
          .single();
        if (error) return { ok: false, error: `comp_battlecards parent create: ${error.message}` };
        battlecardId = (created as { id: string }).id;
      }
    }

    for (const [sectionKey, fields] of sectionUpdates.entries()) {
      const { data: existing } = await supabase
        .from("comp_battlecard_sections")
        .select("id")
        .eq("battlecard_id", battlecardId)
        .eq("section_key", sectionKey)
        .maybeSingle();
      if (existing) {
        const { error } = await supabase
          .from("comp_battlecard_sections")
          .update({ ...fields, updated_at: new Date().toISOString() })
          .eq("id", (existing as { id: string }).id);
        if (error) return { ok: false, error: `sections update (${sectionKey}): ${error.message}` };
      } else {
        const { error } = await supabase
          .from("comp_battlecard_sections")
          .insert({
            battlecard_id: battlecardId,
            organization_id: req.organizationId,
            section_key: sectionKey,
            ...fields,
          });
        if (error) return { ok: false, error: `sections insert (${sectionKey}): ${error.message}` };
      }
      updatedPaths.push(`sections.${sectionKey}`);
    }
  }

  return { ok: true, recordIds: [competitorId], updatedPaths };
};

// ── Launches: parent + 3 child tables (tasks, messaging, risks) ────────────

const patchActiveLaunch: Handler = async ({ supabase, req }) => {
  const { productId, recordSelector } = req;
  const fieldPatches = req.payload.fieldPatches ?? deriveFieldPatches(req);
  if (!fieldPatches || Object.keys(fieldPatches).length === 0) {
    return { ok: false, error: "No fieldPatches provided" };
  }

  const invalid = validateFieldPaths("launch_plans", fieldPatches);
  if (invalid.length > 0) {
    return { ok: false, error: `Disallowed fields: ${invalid.join(", ")}` };
  }

  // Resolve target launch
  let launchQ = supabase.from("launches").select("id, name").eq("product_id", productId);
  if (recordSelector.kind === "by_id") launchQ = launchQ.eq("id", recordSelector.id);
  else if (recordSelector.kind === "by_field") launchQ = launchQ.eq(recordSelector.field, recordSelector.value);
  else if (recordSelector.kind !== "singleton") return { ok: false, error: "Launches require a record selector" };

  const { data: launch, error: lErr } = await launchQ.maybeSingle();
  if (lErr && lErr.code !== "PGRST116") return { ok: false, error: lErr.message };
  if (!launch) return { ok: false, error: "Launch not found" };

  const launchId = (launch as { id: string }).id;
  const launchUpdates: Record<string, unknown> = {};
  // Buckets for child-table ops
  const tasksCreate: Record<string, unknown>[] = [];
  const messagingCreate: Record<string, unknown>[] = [];
  const risksCreate: Record<string, unknown>[] = [];
  const tasksPatch = new Map<string, Record<string, unknown>>();
  const messagingPatch = new Map<string, Record<string, unknown>>();
  const risksPatch = new Map<string, Record<string, unknown>>();

  for (const [path, value] of Object.entries(fieldPatches)) {
    if (path === "tasks.create") {
      if (Array.isArray(value)) tasksCreate.push(...(value as Record<string, unknown>[]));
    } else if (path === "messaging.create") {
      if (Array.isArray(value)) messagingCreate.push(...(value as Record<string, unknown>[]));
    } else if (path === "risks.create") {
      if (Array.isArray(value)) risksCreate.push(...(value as Record<string, unknown>[]));
    } else if (path.startsWith("tasks.")) {
      const [, id, field] = path.split(".");
      if (!tasksPatch.has(id)) tasksPatch.set(id, {});
      tasksPatch.get(id)![field] = value;
    } else if (path.startsWith("messaging.")) {
      const [, id, field] = path.split(".");
      if (!messagingPatch.has(id)) messagingPatch.set(id, {});
      messagingPatch.get(id)![field] = value;
    } else if (path.startsWith("risks.")) {
      const [, id, field] = path.split(".");
      if (!risksPatch.has(id)) risksPatch.set(id, {});
      risksPatch.get(id)![field] = value;
    } else {
      launchUpdates[path] = value;
    }
  }

  if (req.dryRun) {
    return {
      ok: true,
      dryRunReport: {
        launchId,
        launchUpdates,
        tasksCreate,
        messagingCreate,
        risksCreate,
        tasksPatch: Object.fromEntries(tasksPatch),
        messagingPatch: Object.fromEntries(messagingPatch),
        risksPatch: Object.fromEntries(risksPatch),
      },
    };
  }

  const updatedPaths: string[] = [];

  if (Object.keys(launchUpdates).length > 0) {
    const { error } = await supabase
      .from("launches")
      .update({ ...launchUpdates, updated_at: new Date().toISOString() })
      .eq("id", launchId);
    if (error) return { ok: false, error: `launches update: ${error.message}` };
    updatedPaths.push(...Object.keys(launchUpdates));
  }

  // Helper to insert + patch one child table
  const childCreate = async (table: string, rows: Record<string, unknown>[], aliasLabel: string) => {
    if (rows.length === 0) return;
    const stamped = rows.map((r) => ({ ...r, launch_id: launchId }));
    const { error } = await supabase.from(table).insert(stamped);
    if (error) throw new Error(`${table} insert: ${error.message}`);
    updatedPaths.push(`${aliasLabel}.create:${rows.length}`);
  };
  const childPatch = async (table: string, patches: Map<string, Record<string, unknown>>, aliasLabel: string) => {
    for (const [id, fields] of patches.entries()) {
      const { error } = await supabase
        .from(table)
        .update({ ...fields, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw new Error(`${table} patch (${id}): ${error.message}`);
      updatedPaths.push(`${aliasLabel}.${id}`);
    }
  };

  try {
    await childCreate("launch_tasks", tasksCreate, "tasks");
    await childCreate("launch_messaging", messagingCreate, "messaging");
    await childCreate("launch_risks", risksCreate, "risks");
    await childPatch("launch_tasks", tasksPatch, "tasks");
    await childPatch("launch_messaging", messagingPatch, "messaging");
    await childPatch("launch_risks", risksPatch, "risks");
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }

  return { ok: true, recordIds: [launchId], updatedPaths };
};

// ── Versioned objects: patch_active (direct write to active version) ───────

const patchActiveVersioned: Handler = async ({ supabase, req }) => {
  const { productId, objectKey } = req;
  const spec = VEE_OBJECTS[objectKey];
  const fieldPatches = req.payload.fieldPatches ?? deriveFieldPatches(req);
  if (!fieldPatches || Object.keys(fieldPatches).length === 0) {
    return { ok: false, error: "No fieldPatches provided" };
  }

  const invalid = validateFieldPaths(objectKey, fieldPatches);
  if (invalid.length > 0) {
    return { ok: false, error: `Disallowed fields: ${invalid.join(", ")}` };
  }

  const { data: active, error: aErr } = await supabase
    .from(spec.read.table)
    .select("*")
    .eq("product_id", productId)
    .eq("status", "active")
    .maybeSingle();
  if (aErr && aErr.code !== "PGRST116") return { ok: false, error: aErr.message };
  if (!active) return { ok: false, error: `No active ${objectKey} version found` };

  const activeRecord = active as Record<string, unknown>;
  const newData = { ...((activeRecord.data as Record<string, unknown>) ?? {}) };

  for (const [path, value] of Object.entries(fieldPatches)) {
    const stripped = path.startsWith("data.") ? path.slice("data.".length) : path;
    setAtPath(newData, stripped, value);
  }

  if (req.dryRun) {
    return { ok: true, dryRunReport: { versionId: activeRecord.id, newData } };
  }

  const { error } = await supabase
    .from(spec.read.table)
    .update({
      data: newData,
      updated_at: new Date().toISOString(),
      updated_by: `agent:${req.starId ?? req.executionId}`,
    })
    .eq("id", activeRecord.id as string);
  if (error) return { ok: false, error: error.message };

  // Write to history (best-effort)
  if (spec.write.historyTable) {
    await supabase.from(spec.write.historyTable).insert({
      product_id: productId,
      canvas_id: activeRecord.id,
      version: activeRecord.version,
      user_id: `agent:${req.starId ?? req.executionId}`,
      action: "agent_patch",
      field_path: Object.keys(fieldPatches).join(", "),
      old_value: (activeRecord.data as Record<string, unknown>) ?? null,
      new_value: newData,
    });
  }

  return {
    ok: true,
    recordIds: [activeRecord.id as string],
    updatedPaths: Object.keys(fieldPatches),
  };
};

// ── Versioned objects: draft_version (creates a new draft row) ─────────────

const draftVersionVersioned: Handler = async ({ supabase, req }) => {
  const { productId, objectKey } = req;
  const spec = VEE_OBJECTS[objectKey];
  const fieldPatches = req.payload.fieldPatches ?? deriveFieldPatches(req);

  // Find current active version to clone from
  const { data: active } = await supabase
    .from(spec.read.table)
    .select("*")
    .eq("product_id", productId)
    .eq("status", "active")
    .maybeSingle();

  const activeRecord = active as Record<string, unknown> | null;
  const baseData = (activeRecord?.data as Record<string, unknown>) ?? {};
  const newData = { ...baseData };

  if (fieldPatches) {
    for (const [path, value] of Object.entries(fieldPatches)) {
      const stripped = path.startsWith("data.") ? path.slice("data.".length) : path;
      setAtPath(newData, stripped, value);
    }
  }

  // Determine next version number
  const { data: maxVer } = await supabase
    .from(spec.read.table)
    .select("version")
    .eq("product_id", productId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextVersion = (((maxVer as { version?: number } | null)?.version) ?? 0) + 1;

  if (req.dryRun) {
    return { ok: true, dryRunReport: { newVersion: nextVersion, newData } };
  }

  const { data, error } = await supabase
    .from(spec.read.table)
    .insert({
      product_id: productId,
      version: nextVersion,
      status: "draft",
      name: `Agent draft v${nextVersion}`,
      description: req.payload.brief ?? `Generated by agent ${req.starId ?? req.executionId}`,
      data: newData,
      created_by: `agent:${req.starId ?? req.executionId}`,
      updated_by: `agent:${req.starId ?? req.executionId}`,
    })
    .select("id")
    .single();
  if (error) return { ok: false, error: error.message };

  return {
    ok: true,
    recordIds: [(data as { id: string }).id],
    updatedPaths: Object.keys(fieldPatches ?? {}),
  };
};

// ── deriveSuggestionItems & deriveFieldPatches ──────────────────────────────
// When the agent has only a brief (no structured items), interpret the brief
// as JSON. Star-executor will normally pre-parse, but we keep this fallback.

function deriveSuggestionItems(req: WriteRequest): WriteRequest["payload"]["suggestionItems"] {
  if (req.payload.suggestionItems?.length) return req.payload.suggestionItems;
  const brief = (req.payload.brief ?? "").trim();
  if (!brief) return [];
  try {
    const parsed = JSON.parse(brief);
    if (Array.isArray(parsed)) {
      return parsed.map((p) => ({
        targetPath: String(p.target_path ?? p.targetPath ?? "_"),
        proposedValue: p.proposed_value ?? p.proposedValue ?? p.value,
        rationale: p.rationale ?? p.reason ?? null,
        sources: p.sources ?? [],
        confidence: typeof p.confidence === "number" ? p.confidence : undefined,
      }));
    }
    if (typeof parsed === "object" && parsed !== null) {
      // Single item
      return [{
        targetPath: String((parsed as Record<string, unknown>).target_path ?? "_"),
        proposedValue: (parsed as Record<string, unknown>).proposed_value ?? parsed,
        rationale: (parsed as Record<string, unknown>).rationale as string | undefined,
        sources: (parsed as Record<string, unknown>).sources as unknown[] | undefined,
      }];
    }
  } catch {
    // Brief is free text — treat as a single open suggestion
    return [{ targetPath: "_", proposedValue: brief, rationale: "Free-text brief" }];
  }
  return [];
}

function deriveFieldPatches(req: WriteRequest): Record<string, unknown> {
  if (req.payload.fieldPatches) return req.payload.fieldPatches;
  const brief = (req.payload.brief ?? "").trim();
  if (!brief) return {};
  try {
    const parsed = JSON.parse(brief);
    if (Array.isArray(parsed)) {
      // Array of {target_path, proposed_value} items → flatten
      const patches: Record<string, unknown> = {};
      for (const it of parsed) {
        const path = it.target_path ?? it.targetPath ?? it.path;
        const value = it.proposed_value ?? it.proposedValue ?? it.value;
        if (path) patches[String(path)] = value;
      }
      return patches;
    }
    if (typeof parsed === "object" && parsed !== null) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // can't parse — return empty so caller errors clearly
  }
  return {};
}

// ── Dispatch table ──────────────────────────────────────────────────────────

const HANDLERS: Partial<Record<VeeObjectKey, Partial<Record<WriteMode, Handler>>>> = {
  icp: {
    suggest: suggestGeneric,
    patch_active: patchActiveFlat,
  },
  personas: {
    suggest: suggestGeneric,
    patch_active: patchActiveFlat,
  },
  positioning: {
    suggest: suggestPositioning,
    patch_active: patchActiveVersioned,
    draft_version: draftVersionVersioned,
  },
  value_proposition: {
    suggest: suggestGeneric,
    patch_active: patchActiveFlat,
  },
  messaging: {
    suggest: suggestMessaging,
    patch_active: patchActiveVersioned,
    draft_version: draftVersionVersioned,
  },
  battlecards: {
    suggest: suggestGeneric,
    patch_active: patchActiveBattlecards,
  },
  launch_plans: {
    suggest: suggestGeneric,
    patch_active: patchActiveLaunch,
  },
  enablement: {
    suggest: suggestGeneric,
    patch_active: patchActiveFlat,
  },
  market_overview: {
    // read_only — no handlers
  },
};

// ── LLM validation (Phase 3 — gated by validateBeforeCommit + patch_active) ─

async function llmValidate(
  req: WriteRequest,
  currentRecord: unknown,
  proposedPatches: Record<string, unknown>,
): Promise<{ accept: boolean; reason: string; suggested_patch?: Record<string, unknown> }> {
  const apiKey = Deno.env.get("LOVABLE_API_KEY") ?? Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) {
    // Without an API key, fail open with a warning rather than blocking writes.
    return { accept: true, reason: "LLM validation skipped (no API key configured)" };
  }

  const prompt = [
    `You are a safety validator for an automated agent that modifies internal GTM artefacts.`,
    `Object: ${req.objectKey}`,
    `Author intent: ${req.intentContract ?? "(none)"}`,
    `Action brief: ${req.payload.brief ?? "(none)"}`,
    ``,
    `Existing record (truncated to 4000 chars):`,
    JSON.stringify(currentRecord ?? null).slice(0, 4000),
    ``,
    `Proposed patches:`,
    JSON.stringify(proposedPatches),
    ``,
    `Does the proposed patch faithfully execute the author's intent without `,
    `unintended destructive consequences? Reject if it would erase important `,
    `information, introduce obvious factual errors, or fall well outside the `,
    `stated intent. Return JSON: {accept: boolean, reason: string, suggested_patch?: {...}}.`,
  ].join("\n");

  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-5-mini",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
      }),
    });
    if (!res.ok) {
      console.warn(`[gtm-hq-writer] LLM validation HTTP ${res.status} — failing open`);
      return { accept: true, reason: `Validator unavailable (HTTP ${res.status})` };
    }
    const data = await res.json();
    const text = data.choices?.[0]?.message?.content ?? "";
    const parsed = JSON.parse(text);
    return {
      accept: Boolean(parsed.accept),
      reason: String(parsed.reason ?? ""),
      suggested_patch: parsed.suggested_patch ?? undefined,
    };
  } catch (e) {
    console.warn(`[gtm-hq-writer] LLM validation error — failing open:`, e);
    return { accept: true, reason: `Validator threw: ${e instanceof Error ? e.message : String(e)}` };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Main HTTP handler
// ─────────────────────────────────────────────────────────────────────────────

serve(async (httpReq) => {
  if (httpReq.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceKey);

  let req: WriteRequest;
  try {
    req = await httpReq.json();
  } catch {
    return json({ ok: false, error: "Invalid JSON body" }, 400);
  }

  // Validate required fields
  if (!req.productId || !req.organizationId || !req.executionId || !req.nodeId) {
    return json({ ok: false, error: "Missing required: productId, organizationId, executionId, nodeId" }, 400);
  }
  const canonical = canonicalObjectKey(req.objectKey);
  if (!canonical) {
    return json({ ok: false, error: `Invalid objectKey: ${req.objectKey}` }, 400);
  }
  req.objectKey = canonical;
  const spec = VEE_OBJECTS[req.objectKey];

  // Mode check
  if (!spec.write.supportedModes.includes(req.writeMode)) {
    return json({
      ok: false,
      error: `Object ${req.objectKey} does not support write mode '${req.writeMode}'. Supported: ${spec.write.supportedModes.join(", ")}`,
    }, 400);
  }

  // RLS validation — product must belong to organization
  const { data: product, error: pErr } = await supabase
    .from("products")
    .select("id, portfolio_id, portfolios:portfolio_id(team_id, teams:team_id(organization_id))")
    .eq("id", req.productId)
    .maybeSingle();
  if (pErr) return json({ ok: false, error: `Product lookup: ${pErr.message}` }, 500);
  if (!product) return json({ ok: false, error: "Product not found" }, 404);
  // Defensive: ensure caller-supplied org matches product's actual org
  const productOrgId = (product as { portfolios?: { teams?: { organization_id?: string } } })
    ?.portfolios?.teams?.organization_id;
  if (productOrgId && productOrgId !== req.organizationId) {
    return json({ ok: false, error: "Organization mismatch — possible spoofing" }, 403);
  }

  // Idempotency check
  const idempotencyKey = await buildIdempotencyKey(req);
  const { data: existing } = await supabase
    .from("vee_write_log")
    .select("id, result")
    .eq("idempotency_key", idempotencyKey)
    .maybeSingle();
  if (existing) {
    const cachedResult = (existing as { id: string; result: Record<string, unknown> }).result;
    return json({
      ok: true,
      writeLogId: (existing as { id: string }).id,
      cached: true,
      ...(cachedResult as object),
    } as WriteResponse);
  }

  // Dispatch
  const handler = HANDLERS[req.objectKey]?.[req.writeMode];
  if (!handler) {
    return json({
      ok: false,
      error: `No handler registered for ${req.objectKey} / ${req.writeMode}`,
    }, 501);
  }

  // Optional LLM validation for patch_active
  let validationReport: unknown = undefined;
  if (req.validateBeforeCommit && req.writeMode === "patch_active") {
    const lookup = await resolveTargetRecord(supabase, req.productId, req.objectKey, req.recordSelector);
    const current = "record" in lookup ? lookup.record : null;
    const patches = req.payload.fieldPatches ?? deriveFieldPatches(req);
    const validation = await llmValidate(req, current, patches);
    validationReport = validation;
    if (!validation.accept) {
      // Log the rejection but do NOT mutate. Caller (star-executor) decides.
      await supabase.from("vee_write_log").insert({
        idempotency_key: idempotencyKey,
        product_id: req.productId,
        organization_id: req.organizationId,
        execution_id: req.executionId,
        node_id: req.nodeId,
        star_id: req.starId,
        object_key: req.objectKey,
        write_mode: req.writeMode,
        record_selector: req.recordSelector as unknown as Record<string, unknown>,
        intent_contract: req.intentContract,
        brief: req.payload.brief,
        payload: patches,
        result: { rejected: true, reason: validation.reason },
        validation_report: validation,
        status: "rejected",
      });
      return json({
        ok: false,
        error: `Self-correction rejected the write: ${validation.reason}`,
        validationReport: validation,
      }, 422);
    }
    if (validation.suggested_patch) {
      req.payload.fieldPatches = validation.suggested_patch;
    }
  }

  // Execute
  let response: WriteResponse;
  try {
    response = await handler({ supabase, req });
  } catch (e) {
    return json({
      ok: false,
      error: `Handler threw: ${e instanceof Error ? e.message : String(e)}`,
    }, 500);
  }

  if (!response.ok) {
    return json(response, 400);
  }

  if (req.dryRun) {
    return json({ ...response, validationReport });
  }

  // Persist to vee_write_log
  const { data: logRow, error: logErr } = await supabase
    .from("vee_write_log")
    .insert({
      idempotency_key: idempotencyKey,
      product_id: req.productId,
      organization_id: req.organizationId,
      execution_id: req.executionId,
      node_id: req.nodeId,
      star_id: req.starId,
      object_key: req.objectKey,
      write_mode: req.writeMode,
      record_selector: req.recordSelector as unknown as Record<string, unknown>,
      intent_contract: req.intentContract,
      brief: req.payload.brief,
      payload: req.payload.fieldPatches ?? req.payload.suggestionItems ?? {},
      result: {
        suggestionIds: response.suggestionIds,
        recordIds: response.recordIds,
        updatedPaths: response.updatedPaths,
      },
      validation_report: validationReport ?? null,
      status: "completed",
    })
    .select("id")
    .single();

  if (logErr) {
    // Log failure shouldn't fail the write (which already succeeded). Warn.
    console.error("[gtm-hq-writer] vee_write_log insert failed:", logErr);
  }

  return json({
    ...response,
    writeLogId: (logRow as { id?: string } | null)?.id,
    validationReport,
  });
});
