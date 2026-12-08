export type JourneyDirection = 'up' | 'down';

export interface JourneyFactLike {
  key: string;
  label?: string;
  stage?: 'pre_assurance' | 'post_assurance' | 'evidence';
  priority?: number;
  residentAskable?: boolean;
  blocking?: boolean;
  editable?: boolean;
  sensitive?: boolean;
  echoPolicy?: string;
  valueType?: string;
  reviewState?: string;
  acquisition?: { mode?: string; capabilityId?: string };
  connectorSources?: string[];
  decisionUses?: string[];
  caseMappings?: Array<{ caseTypeKey: string; propertyKey: string }>;
  requiredWhen?: Record<string, unknown>;
  offeredWhen?: Record<string, unknown>;
}

export interface JourneyGroupLike {
  key: string;
  title: string;
  introduction?: string;
  stage: string;
  priority?: number;
  factKeys: string[];
}

export type NormalisedAcquisition =
  | 'ask'
  | 'retrieve'
  | 'confirm'
  | 'derive'
  | 'evidence'
  | 'assurance'
  | 'staff'
  | 'human_review'
  | 'not_required';

const ACQUISITION_ALIASES: Record<string, NormalisedAcquisition> = {
  ask: 'ask',
  resident: 'ask',
  resident_ask: 'ask',
  retrieve: 'retrieve',
  retrieved: 'retrieve',
  confirm: 'confirm',
  retrieve_and_confirm: 'confirm',
  derive: 'derive',
  derived: 'derive',
  evidence: 'evidence',
  upload: 'evidence',
  assurance: 'assurance',
  verification: 'assurance',
  staff: 'staff',
  staff_capture: 'staff',
  staff_supplied: 'staff',
  human_review: 'human_review',
  review: 'human_review',
  not_required: 'not_required',
  excluded: 'not_required',
};

export function normaliseAcquisition(value: unknown): NormalisedAcquisition {
  const key = String(value ?? 'ask').trim().toLowerCase().replace(/[\s-]+/g, '_');
  return ACQUISITION_ALIASES[key] ?? 'ask';
}

export function journeyAcquisition(fact: JourneyFactLike): NormalisedAcquisition {
  if (fact.acquisition?.mode) {
    const acquisition = normaliseAcquisition(fact.acquisition.mode);
    // `confirm` is specifically retrieve-and-confirm, not a presentation style
    // for an ordinary yes/no or declaration question. If no retrieval source is
    // approved, treat the interaction as resident input rather than creating an
    // impossible connector blocker. Preview normalises the persisted contract
    // to the same executable semantics before publication.
    if (
      acquisition === 'confirm'
      && !fact.acquisition.capabilityId
      && !(fact.connectorSources?.length)
      && fact.residentAskable !== false
    ) return 'ask';
    return acquisition;
  }
  if (fact.residentAskable === false) return 'staff';
  if (fact.valueType === 'attachment' || fact.valueType === 'evidence') return 'evidence';
  return 'ask';
}

export function isActiveJourneyFact(fact: JourneyFactLike): boolean {
  return fact.reviewState !== 'rejected' && journeyAcquisition(fact) !== 'not_required';
}

export function isResidentInteraction(fact: JourneyFactLike): boolean {
  if (!isActiveJourneyFact(fact)) return false;
  return ['ask', 'confirm', 'evidence'].includes(journeyAcquisition(fact));
}

function stableOrder<T extends { priority?: number }>(items: T[]): T[] {
  return items.map((item, index) => ({ item, index }))
    .sort((a, b) => (a.item.priority ?? 100) - (b.item.priority ?? 100) || a.index - b.index)
    .map(({ item }) => item);
}

export function orderedResidentFacts<T extends JourneyFactLike>(
  facts: T[],
  stage: JourneyFactLike['stage'],
): T[] {
  return stableOrder(facts.filter((fact) => (fact.stage ?? 'post_assurance') === stage && isResidentInteraction(fact)));
}

export function moveResidentFact<T extends JourneyFactLike>(
  facts: T[],
  factKey: string,
  direction: JourneyDirection,
): T[] {
  const selected = facts.find((fact) => fact.key === factKey);
  if (!selected) return facts;
  const stage = selected.stage ?? 'post_assurance';
  const ordered = orderedResidentFacts(facts, stage);
  const currentIndex = ordered.findIndex((fact) => fact.key === factKey);
  const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
  if (currentIndex < 0 || targetIndex < 0 || targetIndex >= ordered.length) return facts;

  const reordered = [...ordered];
  [reordered[currentIndex], reordered[targetIndex]] = [reordered[targetIndex], reordered[currentIndex]];
  const priorities = new Map(reordered.map((fact, index) => [fact.key, (index + 1) * 10]));
  return facts.map((fact) => priorities.has(fact.key)
    ? { ...fact, priority: priorities.get(fact.key) } as T
    : fact);
}

export function moveFactInsideGroup<T extends JourneyGroupLike>(
  groups: T[],
  groupKey: string,
  factKey: string,
  direction: JourneyDirection,
): T[] {
  return groups.map((group) => {
    if (group.key !== groupKey) return group;
    const currentIndex = group.factKeys.indexOf(factKey);
    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= group.factKeys.length) return group;
    const factKeys = [...group.factKeys];
    [factKeys[currentIndex], factKeys[targetIndex]] = [factKeys[targetIndex], factKeys[currentIndex]];
    return { ...group, factKeys } as T;
  });
}

export function moveJourneyGroup<T extends JourneyGroupLike>(
  groups: T[],
  groupKey: string,
  direction: JourneyDirection,
): T[] {
  const selected = groups.find((group) => group.key === groupKey);
  if (!selected) return groups;
  const stageGroups = stableOrder(groups.filter((group) => group.stage === selected.stage));
  const currentIndex = stageGroups.findIndex((group) => group.key === groupKey);
  const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
  if (currentIndex < 0 || targetIndex < 0 || targetIndex >= stageGroups.length) return groups;

  const reordered = [...stageGroups];
  [reordered[currentIndex], reordered[targetIndex]] = [reordered[targetIndex], reordered[currentIndex]];
  const priorities = new Map(reordered.map((group, index) => [group.key, (index + 1) * 10]));
  return groups.map((group) => priorities.has(group.key)
    ? { ...group, priority: priorities.get(group.key) } as T
    : group);
}

export interface SubmissionDataRow {
  key: string;
  label: string;
  acquisition: NormalisedAcquisition;
  valueType: string;
  availability: 'always' | 'conditional' | 'not_at_submission';
  required: boolean;
  editable: boolean;
  sensitive: boolean;
  source: string;
  mappings: string[];
}

export function submissionDataRows(facts: JourneyFactLike[]): SubmissionDataRow[] {
  return facts.filter(isActiveJourneyFact).map((fact) => {
    const acquisition = journeyAcquisition(fact);
    const conditional = Boolean(
      fact.requiredWhen && Object.keys(fact.requiredWhen).length
      || fact.offeredWhen && Object.keys(fact.offeredWhen).length,
    );
    const notAtSubmission = acquisition === 'staff' || acquisition === 'human_review' || acquisition === 'not_required';
    const mappings = [
      ...(fact.caseMappings ?? []).map((mapping) => `${mapping.caseTypeKey}.${mapping.propertyKey}`),
      ...(fact.decisionUses ?? []),
    ];
    const source = acquisition === 'ask' || acquisition === 'evidence'
      ? 'Resident'
      : acquisition === 'assurance'
        ? 'Secure verification'
        : fact.acquisition?.capabilityId ?? fact.connectorSources?.[0] ?? acquisition.replaceAll('_', ' ');

    return {
      key: fact.key,
      label: fact.label || fact.key,
      acquisition,
      valueType: fact.valueType ?? 'text',
      availability: notAtSubmission ? 'not_at_submission' : conditional ? 'conditional' : 'always',
      required: fact.blocking !== false,
      editable: fact.editable !== false && ['ask', 'confirm', 'evidence'].includes(acquisition),
      sensitive: fact.sensitive === true || fact.echoPolicy === 'redacted' || fact.echoPolicy === 'hidden',
      source,
      mappings,
    };
  });
}
