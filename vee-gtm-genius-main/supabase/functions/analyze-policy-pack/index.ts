import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';
import {
  buildChunkWindows,
  normaliseComparableText,
  normaliseControl,
  resolveSourceReferences,
  type AnalysisChunk,
  type NormalisedControl,
  type SourceDocumentMetadata,
} from './normalise.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');
const admin = createClient(supabaseUrl, serviceRoleKey);

const MODEL = 'google/gemini-2.5-flash';
const PROMPT_VERSION = 'service-blueprint-v2';
const STATEMENT_TYPES = new Set(['must', 'must_not', 'requires_review']);
const SEVERITIES = new Set(['advisory', 'blocking', 'critical']);
const VIOLATIONS = new Set(['halt', 'human_review', 'redact_and_continue']);

type BindingRow = {
  knowledge_document_id: string;
  precedence: number;
  purpose: string;
};

type DocumentRow = SourceDocumentMetadata & {
  document_key: string;
  document_type: string;
  jurisdiction?: string | null;
  source_publisher?: string | null;
  owner_role?: string | null;
};

type SourceDiagnostic = {
  documentId: string;
  documentTitle: string;
  status: 'analysed' | 'no_readable_passages' | 'model_error';
  indexedChunkCount: number;
  readableChunkCount: number;
  windowsAnalysed: number;
  omittedChunkCount: number;
  rawControlCount: number;
  retainedControlCount: number;
  rejectedControls: Record<string, number>;
  residentFactCount: number;
  integrationRequirementCount: number;
  procedureStageCount: number;
  errors: string[];
};

type Candidate = NormalisedControl & {
  proposalKey: string;
  conflicts: unknown[];
};

class AnalysisRunError extends Error {
  constructor(
    message: string,
    readonly diagnostics: SourceDiagnostic[],
    readonly warnings: string[],
  ) {
    super(message);
    this.name = 'AnalysisRunError';
  }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function safeObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function shortText(value: unknown, max = 2000): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(new Set(
    value
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean),
  ));
}

async function callModel(system: string, user: string) {
  if (!lovableApiKey) throw new Error('LOVABLE_API_KEY is not configured.');
  const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${lovableApiKey}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(45_000),
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });
  if (!response.ok) throw new Error(`Policy analysis model returned HTTP ${response.status}.`);
  const completion = await response.json();
  const content = completion.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new Error('Policy analysis model returned no JSON content.');
  try {
    return JSON.parse(content) as Record<string, unknown>;
  } catch {
    throw new Error('Policy analysis model returned malformed JSON.');
  }
}

async function updateRun(runId: string, patch: Record<string, unknown>) {
  const { error } = await admin.from('policy_pack_analysis_runs').update(patch).eq('id', runId);
  if (error) throw error;
}

function mergeCandidates(candidates: Candidate[]): Candidate[] {
  const severityRank = { advisory: 0, blocking: 1, critical: 2 } as const;
  const byStatement = new Map<string, Candidate>();

  for (const candidate of candidates) {
    const key = normaliseComparableText(candidate.statement);
    const existing = byStatement.get(key);
    if (!existing) {
      byStatement.set(key, candidate);
      continue;
    }

    const refs = [...existing.sourceRefs, ...candidate.sourceRefs];
    const seenRefs = new Set<string>();
    existing.sourceRefs = refs.filter((ref) => {
      const refKey = `${ref.chunkId}|${normaliseComparableText(ref.supportingText)}`;
      if (seenRefs.has(refKey)) return false;
      seenRefs.add(refKey);
      return true;
    });
    existing.targetDecisions = Array.from(new Set([...existing.targetDecisions, ...candidate.targetDecisions]));
    existing.requiredFacts = Array.from(new Set([...existing.requiredFacts, ...candidate.requiredFacts]));
    existing.confidence = Math.max(existing.confidence, candidate.confidence);
    if (severityRank[candidate.severity as keyof typeof severityRank] > severityRank[existing.severity as keyof typeof severityRank]) {
      existing.severity = candidate.severity;
    }
    if (!existing.rationale && candidate.rationale) existing.rationale = candidate.rationale;
  }

  return [...byStatement.values()];
}

function candidateRow(candidate: Candidate, runId: string, policyPackId: string, index: number) {
  return {
    analysis_run_id: runId,
    policy_pack_id: policyPackId,
    proposal_key: candidate.proposalKey || `proposal-${index + 1}`,
    statement_type: STATEMENT_TYPES.has(candidate.statementType) ? candidate.statementType : 'requires_review',
    statement: candidate.statement,
    target_decisions: candidate.targetDecisions,
    conditions: candidate.conditions,
    required_facts: candidate.requiredFacts,
    result: candidate.result,
    severity: SEVERITIES.has(candidate.severity) ? candidate.severity : 'blocking',
    on_violation: VIOLATIONS.has(candidate.onViolation) ? candidate.onViolation : 'human_review',
    source_refs: candidate.sourceRefs,
    rationale: candidate.rationale || null,
    suggested_owner_role: candidate.suggestedOwnerRole || 'Service owner',
    confidence: candidate.confidence,
    confidence_rationale: candidate.confidenceRationale || null,
    conflicts: candidate.conflicts,
  };
}

async function analyseRun(runId: string) {
  let diagnostics: SourceDiagnostic[] = [];
  let warnings: string[] = [];

  try {
    await updateRun(runId, {
      status: 'running',
      model: MODEL,
      prompt_version: PROMPT_VERSION,
      started_at: new Date().toISOString(),
      error_message: null,
      progress: { stage: 'loading_sources', completedSources: 0, diagnostics: [] },
    });

    const { data: run, error: runError } = await admin
      .from('policy_pack_analysis_runs')
      .select('id,organization_id,service_area_id,policy_pack_id,source_count,created_by')
      .eq('id', runId)
      .single();
    if (runError || !run) throw new Error(runError?.message ?? 'Analysis run not found.');

    const { data: pack, error: packError } = await admin
      .from('policy_packs')
      .select('id,name,description,owner_role,jurisdiction,version')
      .eq('id', run.policy_pack_id)
      .single();
    if (packError || !pack) throw new Error(packError?.message ?? 'Policy pack not found.');

    const { data: bindings, error: bindingError } = await admin
      .from('policy_pack_documents')
      .select('knowledge_document_id,precedence,purpose')
      .eq('policy_pack_id', run.policy_pack_id)
      .order('precedence');
    if (bindingError) throw bindingError;
    const typedBindings = (bindings ?? []) as BindingRow[];
    if (!typedBindings.length) throw new Error('The policy pack has no governed sources.');

    const documentIds = typedBindings.map((binding) => binding.knowledge_document_id);
    const { data: documents, error: documentError } = await admin
      .from('knowledge_documents')
      .select('id,title,document_key,document_type,authority_level,binding_status,jurisdiction,source_url,source_publisher,version_label,checksum,owner_role')
      .in('id', documentIds);
    if (documentError) throw documentError;
    const typedDocuments = (documents ?? []) as DocumentRow[];
    const byDocument = new Map(typedDocuments.map((document) => [document.id, document]));

    const duplicateFingerprints = new Map<string, string[]>();
    for (const document of typedDocuments) {
      const fingerprint = String(document.checksum || document.source_url || '').trim();
      if (!fingerprint) continue;
      duplicateFingerprints.set(fingerprint, [...(duplicateFingerprints.get(fingerprint) ?? []), document.title]);
    }
    for (const titles of duplicateFingerprints.values()) {
      if (titles.length > 1) warnings.push(`Possible duplicate governed sources: ${titles.join(' and ')}.`);
    }

    const { data: existingControls } = await admin
      .from('policy_pack_controls')
      .select('control_key,statement_type,statement,target_decisions,required_facts,result,severity,on_violation,source_refs,rationale,owner_role,status')
      .eq('policy_pack_id', run.policy_pack_id)
      .neq('status', 'retired');

    const candidates: Candidate[] = [];
    const residentFacts: Record<string, unknown>[] = [];
    const integrationRequirements: Record<string, unknown>[] = [];
    const procedureStages: Record<string, unknown>[] = [];
    let completedSources = 0;
    let inferredTargetCount = 0;

    for (const [bindingIndex, binding] of typedBindings.entries()) {
      const document = byDocument.get(binding.knowledge_document_id);
      if (!document) continue;

      const diagnostic: SourceDiagnostic = {
        documentId: document.id,
        documentTitle: document.title,
        status: 'analysed',
        indexedChunkCount: 0,
        readableChunkCount: 0,
        windowsAnalysed: 0,
        omittedChunkCount: 0,
        rawControlCount: 0,
        retainedControlCount: 0,
        rejectedControls: {},
        residentFactCount: 0,
        integrationRequirementCount: 0,
        procedureStageCount: 0,
        errors: [],
      };
      diagnostics.push(diagnostic);

      const { data: chunks, error: chunkError } = await admin
        .from('internal_knowledge_chunks')
        .select('id,chunk_index,content,title,uri')
        .eq('knowledge_document_id', document.id)
        .order('chunk_index')
        .limit(56);
      if (chunkError) throw chunkError;

      const typedChunks = (chunks ?? []) as AnalysisChunk[];
      diagnostic.indexedChunkCount = typedChunks.length;
      diagnostic.readableChunkCount = typedChunks.filter((chunk) => String(chunk.content ?? '').trim()).length;
      const windows = buildChunkWindows(typedChunks, bindingIndex + 1);
      const includedChunkCount = windows.reduce((sum, window) => sum + window.references.length, 0);
      diagnostic.omittedChunkCount = Math.max(0, diagnostic.readableChunkCount - includedChunkCount);

      if (!windows.length) {
        diagnostic.status = 'no_readable_passages';
        diagnostic.errors.push('The source is marked indexed but has no readable linked passages.');
      } else {
        const metadata: SourceDocumentMetadata = {
          id: document.id,
          title: document.title,
          checksum: document.checksum,
          version_label: document.version_label,
          source_url: document.source_url,
          authority_level: document.authority_level,
          binding_status: document.binding_status,
        };

        for (const window of windows) {
          diagnostic.windowsAnalysed += 1;
          const system = [
            'You analyse one window from a governed policy or procedure document for an AI-assisted regulated-service platform.',
            'Extract only source-supported duties, prohibitions, deadlines, triage rules, escalation conditions, communication obligations, evidence requirements and human-review requirements.',
            'Do not invent legal obligations, systems or policy.',
            'Use domain-neutral semantic identifiers such as hazard.route, identity.assurance, investigation.route or communication.issue.',
            'Return JSON only with controls, residentFacts, integrationRequirements and procedureStages.',
            'Each control includes proposalKey, statementType, statement, targetDecisions, requiredFacts, conditions, result, severity, onViolation, sourceRefs, rationale, suggestedOwnerRole, confidence and confidenceRationale.',
            'Every sourceRef must copy a supplied short source_ref alias exactly. Never repeat or guess a database UUID.',
            'sourceRefs include sourceRef, section and supportingText. supportingText is a direct quote of no more than 40 words.',
            'Integration requirements are vendor-neutral capabilities, not product names.',
          ].join(' ');

          try {
            const extraction = await callModel(system, JSON.stringify({
              policyPack: { name: pack.name, description: pack.description, jurisdiction: pack.jurisdiction },
              source: {
                title: document.title,
                type: document.document_type,
                authorityLevel: document.authority_level,
                bindingStatus: document.binding_status,
                purpose: binding.purpose,
                precedence: binding.precedence,
                ownerRole: document.owner_role,
                window: window.index,
                totalWindows: windows.length,
              },
              existingControls: existingControls ?? [],
              sourceText: window.body,
            }, null, 2));

            const rawControls = Array.isArray(extraction.controls) ? extraction.controls : [];
            diagnostic.rawControlCount += rawControls.length;
            for (const raw of rawControls) {
              const proposal = safeObject(raw);
              const refs = resolveSourceReferences(
                proposal.sourceRefs ?? proposal.source_refs,
                window.references,
                metadata,
              );
              const normalised = normaliseControl(proposal, refs, {
                statementTypes: STATEMENT_TYPES,
                severities: SEVERITIES,
                violations: VIOLATIONS,
                ownerRole: shortText(proposal.suggestedOwnerRole, 300)
                  || document.owner_role
                  || pack.owner_role
                  || 'Service owner',
              });
              if (!normalised.control) {
                const reason = normalised.rejection ?? 'unknown';
                diagnostic.rejectedControls[reason] = (diagnostic.rejectedControls[reason] ?? 0) + 1;
                continue;
              }
              if (normalised.control.targetDecisionInferred) inferredTargetCount += 1;
              diagnostic.retainedControlCount += 1;
              candidates.push({
                proposalKey: shortText(proposal.proposalKey ?? proposal.proposal_key, 200)
                  || `${document.document_key}-${window.index}-${diagnostic.retainedControlCount}`,
                ...normalised.control,
                conflicts: [],
              });
            }

            const facts = Array.isArray(extraction.residentFacts) ? extraction.residentFacts.map(safeObject) : [];
            const requirements = Array.isArray(extraction.integrationRequirements) ? extraction.integrationRequirements.map(safeObject) : [];
            const stages = Array.isArray(extraction.procedureStages) ? extraction.procedureStages.map(safeObject) : [];
            residentFacts.push(...facts);
            integrationRequirements.push(...requirements);
            procedureStages.push(...stages);
            diagnostic.residentFactCount += facts.length;
            diagnostic.integrationRequirementCount += requirements.length;
            diagnostic.procedureStageCount += stages.length;
          } catch (modelError) {
            diagnostic.status = 'model_error';
            diagnostic.errors.push(modelError instanceof Error ? modelError.message : 'The model call failed.');
          }
        }
      }

      if (diagnostic.omittedChunkCount > 0) {
        warnings.push(`${document.title}: ${diagnostic.omittedChunkCount} readable passages were beyond the analysis safety limit.`);
      }
      if (diagnostic.rawControlCount > 0 && diagnostic.retainedControlCount === 0) {
        warnings.push(`${document.title}: ${diagnostic.rawControlCount} model controls were returned but none had verifiable source references.`);
      }
      if (diagnostic.rawControlCount === 0 && diagnostic.status === 'analysed') {
        warnings.push(`${document.title}: readable passages were analysed, but the model returned no policy controls.`);
      }

      completedSources += 1;
      await updateRun(runId, {
        progress: {
          stage: 'extracting',
          completedSources,
          totalSources: typedBindings.length,
          currentSource: document.title,
          diagnostics,
          warnings,
        },
      });
    }

    if (inferredTargetCount > 0) {
      warnings.push(`${inferredTargetCount} proposal${inferredTargetCount === 1 ? '' : 's'} used a conservative target-decision mapping and were kept below the bulk-accept confidence threshold.`);
    }

    const usefulDesignOutput = residentFacts.length > 0 || integrationRequirements.length > 0 || procedureStages.length > 0;
    if (!candidates.length && !usefulDesignOutput) {
      const readableSources = diagnostics.filter((item) => item.readableChunkCount > 0).length;
      const summary = diagnostics.map((item) => {
        const rejected = Object.values(item.rejectedControls).reduce((sum, value) => sum + value, 0);
        return `${item.documentTitle}: ${item.readableChunkCount} readable passages, ${item.rawControlCount} raw controls, ${item.retainedControlCount} retained, ${rejected} rejected${item.errors[0] ? `; ${item.errors[0]}` : ''}`;
      }).join(' | ');
      const message = readableSources === 0
        ? `None of the ${diagnostics.length} governed sources had readable linked passages, even though they were marked indexed. Re-index: ${diagnostics.map((item) => item.documentTitle).join(', ')}.`
        : `The sources contained readable passages but produced no usable controls or service context. ${summary}`;
      throw new AnalysisRunError(message, diagnostics, warnings);
    }

    const mergedCandidates = mergeCandidates(candidates);
    await updateRun(runId, {
      progress: {
        stage: 'synthesising',
        completedSources,
        totalSources: typedBindings.length,
        diagnostics,
        warnings,
      },
    });

    let synthesis: Record<string, unknown> = {};
    try {
      synthesis = await callModel([
        'Consolidate the service-design context from multiple governed documents.',
        'Do not add policy controls. The supplied controls are already source-verified and will be preserved deterministically.',
        'Return JSON only with blueprint and conflicts.',
        'blueprint contains summary, residentFacts, integrationRequirements, procedureStages, suggestedResidentExperience and unresolvedQuestions.',
        'conflicts is an array whose items contain proposalKeys and rationale when verified controls materially conflict.',
      ].join(' '), JSON.stringify({
        pack: { id: pack.id, name: pack.name, description: pack.description, version: pack.version },
        controls: mergedCandidates.map((candidate) => ({
          proposalKey: candidate.proposalKey,
          statementType: candidate.statementType,
          statement: candidate.statement,
          targetDecisions: candidate.targetDecisions,
          sourceRefs: candidate.sourceRefs,
        })),
        residentFacts,
        integrationRequirements,
        procedureStages,
      }, null, 2).slice(0, 80_000));
    } catch (synthesisError) {
      warnings.push(`Cross-source synthesis failed; source-level proposals were preserved: ${synthesisError instanceof Error ? synthesisError.message : 'unknown error'}`);
    }

    const conflicts = Array.isArray(synthesis.conflicts) ? synthesis.conflicts.map(safeObject) : [];
    for (const conflict of conflicts) {
      const keys = stringArray(conflict.proposalKeys ?? conflict.proposal_keys);
      for (const candidate of mergedCandidates) {
        if (keys.includes(candidate.proposalKey)) candidate.conflicts.push(conflict);
      }
    }

    const rows = mergedCandidates.map((candidate, index) => candidateRow(candidate, runId, run.policy_pack_id, index));
    await admin.from('policy_control_proposals').delete().eq('analysis_run_id', runId);
    if (rows.length) {
      const { error: insertError } = await admin.from('policy_control_proposals').insert(rows);
      if (insertError) throw insertError;
    }

    const synthesisBlueprint = safeObject(synthesis.blueprint);
    const blueprint = {
      summary: shortText(synthesisBlueprint.summary, 4000)
        || `Analysed ${diagnostics.length} governed source${diagnostics.length === 1 ? '' : 's'} and produced ${rows.length} reviewable control${rows.length === 1 ? '' : 's'}.`,
      residentFacts: Array.isArray(synthesisBlueprint.residentFacts) ? synthesisBlueprint.residentFacts : residentFacts,
      integrationRequirements: Array.isArray(synthesisBlueprint.integrationRequirements) ? synthesisBlueprint.integrationRequirements : integrationRequirements,
      procedureStages: Array.isArray(synthesisBlueprint.procedureStages) ? synthesisBlueprint.procedureStages : procedureStages,
      suggestedResidentExperience: safeObject(synthesisBlueprint.suggestedResidentExperience),
      unresolvedQuestions: Array.isArray(synthesisBlueprint.unresolvedQuestions) ? synthesisBlueprint.unresolvedQuestions : [],
      sourceCount: typedDocuments.length,
      proposalCount: rows.length,
      analysisDiagnostics: diagnostics,
      warnings,
      architecture: {
        principle: 'The resident experience captures semantic facts; the procedure invokes connector capabilities; connector adapters translate those facts to vendor-specific APIs.',
        runtimeSequence: [
          'Resident supplies or confirms semantic facts',
          'Procedure maps those facts into a connector capability',
          'The selected service connector executes the vendor-specific operation',
          'Canonical outputs return to the procedure and resident experience',
        ],
      },
    };

    await updateRun(runId, {
      status: 'completed',
      blueprint,
      proposal_count: rows.length,
      conflict_count: rows.filter((row) => row.conflicts.length > 0).length,
      completed_at: new Date().toISOString(),
      progress: {
        stage: 'completed',
        completedSources,
        totalSources: typedBindings.length,
        diagnostics,
        warnings,
      },
    });
  } catch (error) {
    console.error('[analyze-policy-pack] run failed', runId, error);
    const persistedDiagnostics = error instanceof AnalysisRunError ? error.diagnostics : diagnostics;
    const persistedWarnings = error instanceof AnalysisRunError ? error.warnings : warnings;
    await updateRun(runId, {
      status: 'failed',
      error_message: error instanceof Error ? error.message : 'Policy analysis failed.',
      completed_at: new Date().toISOString(),
      progress: { stage: 'failed', diagnostics: persistedDiagnostics, warnings: persistedWarnings },
    }).catch((updateError) => console.error('[analyze-policy-pack] failed to persist failure', updateError));
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const body = await req.json();
    const policyPackId = typeof body.policy_pack_id === 'string' ? body.policy_pack_id : '';
    const userId = typeof body.user_id === 'string' ? body.user_id : '';
    const force = body.force === true;
    if (!policyPackId || !userId) return json({ error: 'policy_pack_id and user_id are required' }, 400);

    const { data: runId, error } = await admin.rpc('start_policy_pack_analysis', {
      p_policy_pack_id: policyPackId,
      p_user_id: userId,
      p_force: force,
    });
    if (error) {
      return json(
        { error: error.message, code: error.code, details: error.details },
        error.code === '42501' ? 403 : 409,
      );
    }

    const { data: existing } = await admin
      .from('policy_pack_analysis_runs')
      .select('id,status,proposal_count,conflict_count')
      .eq('id', runId)
      .single();

    if (existing?.status === 'queued') {
      const runtime = (globalThis as unknown as {
        EdgeRuntime?: { waitUntil?: (promise: Promise<unknown>) => void };
      }).EdgeRuntime;
      if (runtime?.waitUntil) runtime.waitUntil(analyseRun(runId));
      else await analyseRun(runId);
    }

    return json(
      { run_id: runId, status: existing?.status ?? 'queued' },
      existing?.status === 'completed' ? 200 : 202,
    );
  } catch (error) {
    console.error('[analyze-policy-pack] request failed', error);
    return json({ error: error instanceof Error ? error.message : 'Policy analysis could not be started.' }, 500);
  }
});
