import type { CanvasData, CanvasEdge, CanvasNode } from '@/lib/procedureCanvas';

export interface SuggestedProcedureStage {
  id?: string;
  label?: string;
  name?: string;
  title?: string;
  description?: string;
  targetDecisions?: string[];
  target_decisions?: string[];
}

export interface SuggestedCapabilityRequirement {
  id?: string;
  key?: string;
  capabilityKey?: string;
  capability_key?: string;
  name?: string;
  label?: string;
  description?: string;
  required?: boolean;
  direction?: 'read' | 'write' | 'invoke';
  operation?: string;
  inputs?: unknown[];
  outputs?: unknown[];
  available?: boolean;
  permitted?: boolean;
}

export interface SuggestedProcedureInput {
  procedureId: string;
  procedureName: string;
  serviceAreaId: string;
  generationRunId?: string;
  generatedAt?: string;
  policyPack?: {
    id?: string;
    name?: string;
    version?: number;
    modelId?: string;
    modelVersion?: number;
    modelHash?: string;
  };
  decisions?: unknown[];
  rules?: Array<Record<string, unknown>>;
  stages?: SuggestedProcedureStage[];
  capabilities?: SuggestedCapabilityRequirement[];
  caseBehaviour?: {
    enabled?: boolean;
    connectorId?: string;
    capabilityKey?: string;
    caseTypeKey?: string;
    label?: string;
  };
  communication?: {
    enabled?: boolean;
    channel?: string;
    capabilityKey?: string;
    label?: string;
  };
}

export interface SuggestedProcedureGap {
  key: string;
  severity: 'blocking' | 'warning' | 'info';
  label: string;
  requirementId?: string;
}

export interface SuggestedProcedureSummary {
  nodes: number;
  policyChecks: number;
  dataReads: number;
  systemUpdates: number;
  humanReviews: number;
  communications: number;
}

export interface SuggestedProcedureResult {
  canvas: CanvasData;
  gaps: SuggestedProcedureGap[];
  summary: SuggestedProcedureSummary;
  inputManifest: Record<string, unknown>;
}

type GovernanceOrigin =
  | 'generated_policy'
  | 'generated_capability'
  | 'generated_case'
  | 'generated_communication'
  | 'generated_operational';

const X_STEP = 310;
const MAIN_Y = 80;
const REVIEW_Y = 340;

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function firstText(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];
}

function unique(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 54) || 'step';
}

function humanise(value: string): string {
  const segment = value.split('.').filter(Boolean).pop() ?? value;
  return segment.replace(/[_-]+/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}

function decisionKey(value: unknown): string {
  if (typeof value === 'string') return value;
  const row = object(value);
  return firstText(row.decisionId, row.decision_id, row.key, row.id, row.name);
}

function decisionPresentation(value: unknown) {
  const row = object(value);
  const key = decisionKey(value);
  const label = firstText(row.label, row.title, row.displayName, row.display_name) || humanise(key);
  const question = firstText(row.question, row.businessQuestion, row.business_question)
    || `What should happen for ${label.toLowerCase()}?`;
  return { key, label, question, description: firstText(row.description, row.purpose, row.rationale) };
}

function capabilityKey(value: SuggestedCapabilityRequirement): string {
  return firstText(value.capabilityKey, value.capability_key, value.key, value.id, value.name);
}

function capabilityLabel(value: SuggestedCapabilityRequirement): string {
  return firstText(value.label, value.name) || humanise(capabilityKey(value));
}

function capabilityDirection(value: SuggestedCapabilityRequirement): 'read' | 'write' | 'invoke' {
  if (value.direction) return value.direction;
  const candidate = `${capabilityKey(value)} ${value.operation ?? ''}`.toLowerCase();
  if (/create|update|write|send|raise|schedule|post|append|payment|submit|notify/.test(candidate)) return 'write';
  if (/invoke|start|run|execute/.test(candidate)) return 'invoke';
  return 'read';
}

function governance(
  origin: GovernanceOrigin,
  input: SuggestedProcedureInput,
  refs: Record<string, unknown> = {},
) {
  return {
    origin,
    generationRunId: input.generationRunId,
    reviewState: 'suggested',
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    ...refs,
  };
}

function canvasNode(
  id: string,
  type: string,
  x: number,
  data: Record<string, unknown>,
  y = MAIN_Y,
): CanvasNode {
  return { id, type, position: { x, y }, data };
}

function canvasEdge(source: string, target: string, sourceHandle?: string, label?: string): CanvasEdge {
  return {
    id: `edge-${source}-${sourceHandle ?? 'default'}-${target}`,
    source,
    target,
    ...(sourceHandle ? { sourceHandle } : {}),
    ...(label ? { label } : {}),
  };
}

function stageDecisionKeys(stages: SuggestedProcedureStage[]): string[] {
  return unique(stages.flatMap((stage) => [
    ...strings(stage.targetDecisions),
    ...strings(stage.target_decisions),
  ]));
}

function supportedCapability(requirement: SuggestedCapabilityRequirement): boolean {
  return requirement.available !== false && requirement.permitted !== false;
}

export function generateSuggestedProcedureCanvas(input: SuggestedProcedureInput): SuggestedProcedureResult {
  const nodes: CanvasNode[] = [];
  const edges: CanvasEdge[] = [];
  const gaps: SuggestedProcedureGap[] = [];
  let x = 0;

  const triggerId = 'generated-procedure-entry';
  nodes.push(canvasNode(triggerId, 'triggerNode', x, {
    label: input.procedureName,
    triggerType: 'event',
    sublabel: 'Resident Experience or approved service trigger',
    governance: governance('generated_operational', input),
  }));
  let previousMainId = triggerId;
  x += X_STEP;

  function connectMain(nextId: string) {
    if (previousMainId.startsWith('generated-policy-')) {
      edges.push(canvasEdge(previousMainId, nextId, 'allow', 'Continue'));
      const reviewId = previousMainId.replace('generated-policy-', 'generated-review-');
      if (nodes.some((candidate) => candidate.id === reviewId)) {
        edges.push(canvasEdge(reviewId, nextId));
      }
    } else {
      edges.push(canvasEdge(previousMainId, nextId));
    }
    previousMainId = nextId;
  }

  const requirements = (input.capabilities ?? []).filter((capability) => capability.required !== false);
  const reads = requirements.filter((capability) => capabilityDirection(capability) === 'read');
  const writes = requirements.filter((capability) => capabilityDirection(capability) !== 'read');

  for (const requirement of reads) {
    const key = capabilityKey(requirement);
    if (!key) continue;
    if (!supportedCapability(requirement)) {
      gaps.push({
        key: `capability:${key}`,
        severity: requirement.required === false ? 'warning' : 'blocking',
        label: `${capabilityLabel(requirement)} is not connected or permitted.`,
        requirementId: requirement.id,
      });
      continue;
    }
    const id = `generated-read-${slug(key)}`;
    nodes.push(canvasNode(id, 'dataSourceNode', x, {
      label: capabilityLabel(requirement),
      source: key,
      connectorId: key.split('.')[0],
      capability: key,
      capabilityConfig: {
        capabilityId: key,
        operation: requirement.operation ?? key,
        requiredInputs: requirement.inputs ?? [],
        outputFields: requirement.outputs ?? [],
      },
      configured: false,
      generationNote: 'Select the connected capability and review semantic field mappings.',
      governance: governance('generated_capability', input, {
        sourceRequirementIds: requirement.id ? [requirement.id] : [],
        capabilityKeys: [key],
      }),
    }));
    connectMain(id);
    x += X_STEP;
  }

  const requestedDecisions = stageDecisionKeys(input.stages ?? []);
  const allDecisions = (input.decisions ?? []).map(decisionPresentation).filter((decision) => decision.key);
  const decisions = requestedDecisions.length
    ? requestedDecisions.map((key) => allDecisions.find((decision) => decision.key === key) ?? decisionPresentation(key))
    : allDecisions;

  for (const decision of decisions) {
    const policyId = input.policyPack?.id
      ? `pack::${input.serviceAreaId}::${encodeURIComponent(decision.key)}`
      : '';
    const id = `generated-policy-${slug(decision.key)}`;
    nodes.push(canvasNode(id, 'policyGateNode', x, {
      label: decision.label,
      policyId,
      targetDecisions: [decision.key],
      decisionLabel: decision.label,
      decisionQuestion: decision.question,
      decisionDescription: decision.description || undefined,
      policyPackId: input.policyPack?.id,
      policyPackName: input.policyPack?.name,
      policyPackVersion: input.policyPack?.version,
      decisionModelId: input.policyPack?.modelId,
      decisionModelVersion: input.policyPack?.modelVersion,
      decisionModelHash: input.policyPack?.modelHash,
      outcomeLabels: { allow: 'Continue', deny: 'Needs review' },
      minimumConfidence: 0.9,
      reviewDestination: 'Service review',
      configured: Boolean(input.policyPack?.id),
      governance: governance('generated_policy', input, { decisionIds: [decision.key] }),
    }));
    connectMain(id);

    const reviewId = `generated-review-${slug(decision.key)}`;
    nodes.push(canvasNode(reviewId, 'gatekeeperNode', x, {
      label: `Review: ${decision.label}`,
      autonomyLevel: 'approve',
      reason: decision.question,
      governance: governance('generated_policy', input, { decisionIds: [decision.key] }),
    }, REVIEW_Y));
    edges.push(canvasEdge(id, reviewId, 'deny', 'Needs review'));
    x += X_STEP;
  }

  if (decisions.length === 0) {
    gaps.push({
      key: 'policy-decisions',
      severity: 'warning',
      label: 'No executable policy decisions were resolved. Review the active policy pack before publication.',
    });
  }

  if (input.caseBehaviour?.enabled) {
    const key = input.caseBehaviour.capabilityKey || 'autonomy_cases.create_case';
    const id = 'generated-case-action';
    nodes.push(canvasNode(id, 'systemUpdateNode', x, {
      label: input.caseBehaviour.label || 'Create service case',
      channel: input.caseBehaviour.connectorId || 'autonomy_cases',
      connectorId: input.caseBehaviour.connectorId || 'autonomy_cases',
      nodeSubType: 'update',
      primaryObject: 'Case',
      logicalAction: 'CreateCase',
      capability: key,
      caseTypeKey: input.caseBehaviour.caseTypeKey,
      configured: Boolean(input.caseBehaviour.caseTypeKey),
      governance: governance('generated_case', input, { capabilityKeys: [key] }),
    }));
    connectMain(id);
    x += X_STEP;
  }

  for (const requirement of writes) {
    const key = capabilityKey(requirement);
    if (!key) continue;
    if (input.caseBehaviour?.enabled && key === input.caseBehaviour.capabilityKey) continue;
    if (!supportedCapability(requirement)) {
      gaps.push({
        key: `capability:${key}`,
        severity: requirement.required === false ? 'warning' : 'blocking',
        label: `${capabilityLabel(requirement)} is not connected or permitted.`,
        requirementId: requirement.id,
      });
      continue;
    }
    const id = `generated-${capabilityDirection(requirement)}-${slug(key)}`;
    nodes.push(canvasNode(id, 'systemUpdateNode', x, {
      label: capabilityLabel(requirement),
      channel: key.split('.')[0],
      connectorId: key.split('.')[0],
      nodeSubType: 'update',
      primaryObject: humanise(key.split('.')[0]),
      logicalAction: requirement.operation ?? key,
      capability: key,
      configured: false,
      generationNote: 'Select the connected capability and review semantic field mappings.',
      governance: governance('generated_capability', input, {
        sourceRequirementIds: requirement.id ? [requirement.id] : [],
        capabilityKeys: [key],
      }),
    }));
    connectMain(id);
    x += X_STEP;
  }

  if (input.communication?.enabled) {
    const key = input.communication.capabilityKey || 'communication.send_confirmation';
    const id = 'generated-resident-confirmation';
    nodes.push(canvasNode(id, 'deliveryNode', x, {
      label: input.communication.label || 'Send confirmation and next steps',
      channel: input.communication.channel || 'govuk_notify',
      capability: key,
      grounded: true,
      configured: false,
      governance: governance('generated_communication', input, { capabilityKeys: [key] }),
    }));
    connectMain(id);
    x += X_STEP;
  }

  const endId = 'generated-procedure-complete';
  nodes.push(canvasNode(endId, 'endNode', x, {
    label: 'Procedure complete',
    governance: governance('generated_operational', input),
  }));
  connectMain(endId);

  const summary: SuggestedProcedureSummary = {
    nodes: nodes.length,
    policyChecks: nodes.filter((candidate) => candidate.type === 'policyGateNode').length,
    dataReads: nodes.filter((candidate) => candidate.type === 'dataSourceNode').length,
    systemUpdates: nodes.filter((candidate) => candidate.type === 'systemUpdateNode').length,
    humanReviews: nodes.filter((candidate) => candidate.type === 'gatekeeperNode').length,
    communications: nodes.filter((candidate) => candidate.type === 'deliveryNode').length,
  };

  return {
    canvas: { nodes, edges },
    gaps,
    summary,
    inputManifest: {
      procedureId: input.procedureId,
      serviceAreaId: input.serviceAreaId,
      policyPack: input.policyPack ?? null,
      decisions: decisions.map((decision) => decision.key),
      stages: input.stages ?? [],
      capabilities: requirements.map((capability) => ({
        id: capability.id,
        key: capabilityKey(capability),
        direction: capabilityDirection(capability),
        available: capability.available !== false,
        permitted: capability.permitted !== false,
      })),
      caseBehaviour: input.caseBehaviour ?? null,
      communication: input.communication ?? null,
    },
  };
}
