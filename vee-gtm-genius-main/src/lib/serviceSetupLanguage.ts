/**
 * Business-facing language and readiness model for Service Authoring v2.
 *
 * Outcome + Training & Guidance + Connectors + Procedure are inputs.
 * Service Designer + Resident Experience are the authored design.
 * Publish to Preview is the compiled output.
 */

export type ServiceSetupStageId =
  | 'outcome'
  | 'training'
  | 'connectors'
  | 'procedure'
  | 'designer'
  | 'resident'
  | 'publish';

export type LegacyServiceSetupStageId =
  | 'rules'
  | 'systems'
  | 'design'
  | 'decisions'
  | 'build';

export interface ServiceSetupStage {
  id: ServiceSetupStageId;
  label: string;
  description: string;
}

export const SERVICE_SETUP_STAGES: readonly ServiceSetupStage[] = [
  { id: 'outcome', label: 'Outcome', description: 'What this Service must achieve, for whom and within what local constraints.' },
  { id: 'training', label: 'Training & Guidance', description: 'The linked legislation, policy, guidance and local material that govern this Service.' },
  { id: 'connectors', label: 'Connectors', description: 'The applications and approved capabilities this Service may use.' },
  { id: 'procedure', label: 'Procedure', description: 'The operational Procedure and invocation contract the Service must satisfy.' },
  { id: 'designer', label: 'Service Designer', description: 'The operating design: stages, information, decisions, timers, access, communications and hand-offs.' },
  { id: 'resident', label: 'Resident Experience', description: 'The ordered journey, acquisition method and submission data passed into the Procedure.' },
  { id: 'publish', label: 'Publish to Preview', description: 'Compile deterministic readiness checks into an immutable preview release.' },
] as const;

const LEGACY_STAGE_MAP: Readonly<Record<LegacyServiceSetupStageId, ServiceSetupStageId>> = {
  rules: 'training',
  systems: 'connectors',
  design: 'designer',
  decisions: 'designer',
  build: 'procedure',
};

/** Existing deep links and stored setup-state keys remain valid during migration. */
export function normaliseServiceSetupStage(stage?: string | null): ServiceSetupStageId {
  if (!stage) return 'outcome';
  if (SERVICE_SETUP_STAGES.some((item) => item.id === stage)) return stage as ServiceSetupStageId;
  return LEGACY_STAGE_MAP[stage as LegacyServiceSetupStageId] ?? 'outcome';
}

export const SERVICE_TERMINOLOGY: Readonly<Record<string, string>> = {
  'Access': 'Access & permissions',
  'Access and interactions': 'Access & permissions',
  'Data and actions': 'Information required',
  'Resident components': 'Resident Experience',
  'Capability requirements': 'Connector capabilities',
  'Protected capabilities': 'Actions requiring verification',
  'Authentication methods': 'Ways to verify someone',
  'Service scoping': 'Applies only to this Service',
  'Resident Experience editor': 'Resident Experience',
  'Rules and guidance': 'Training & Guidance',
  'Test and publish': 'Publish to Preview',
} as const;

export function businessTerm(technicalTerm: string): string {
  return SERVICE_TERMINOLOGY[technicalTerm] ?? technicalTerm;
}

/**
 * Compatibility shape consumed by the pre-v2 access/interaction editor.
 * Keep this stable until the final legacy surfaces are removed.
 */
export type ServiceDesignSectionId =
  | 'audience'
  | 'dataAndActions'
  | 'verification'
  | 'information'
  | 'controls';

export interface ServiceDesignSection {
  id: ServiceDesignSectionId;
  label: string;
  helper: string;
}

export const SERVICE_DESIGN_SECTIONS: readonly ServiceDesignSection[] = [
  { id: 'audience', label: 'Who can use this Service?', helper: 'Set the audience and whether anyone can start without signing in.' },
  { id: 'dataAndActions', label: 'What can they see and do?', helper: 'Confirm each piece of information or action the Service makes available.' },
  { id: 'verification', label: 'When do we need to verify them?', helper: 'Verification happens immediately before protected information or a consequential action.' },
  { id: 'information', label: 'What information will Autonomy ask for, retrieve or confirm?', helper: 'Only ask for what cannot be retrieved, confirmed, derived or handled by staff.' },
  { id: 'controls', label: 'What controls will the experience use?', helper: 'Evidence uploads, scheduling and other controls the generated experience should use.' },
] as const;

export type ServiceDesignerSectionId =
  | 'stages'
  | 'information'
  | 'decisions'
  | 'timers'
  | 'access'
  | 'communications';

export interface ServiceDesignerSection {
  id: ServiceDesignerSectionId;
  label: string;
  helper: string;
}

/** Canonical six-section Service Designer structure from the v2 PRD. */
export const SERVICE_DESIGNER_SECTIONS: readonly ServiceDesignerSection[] = [
  { id: 'stages', label: 'Service stages', helper: 'The meaningful stages from entry to completion.' },
  { id: 'information', label: 'Information required', helper: 'What the Service needs and whether it is retrieved, confirmed, derived, asked, evidenced or supplied by staff.' },
  { id: 'decisions', label: 'Decisions and rules', helper: 'Source-backed rules plus accountable local decisions that need confirmation.' },
  { id: 'timers', label: 'Timers and deadlines', helper: 'Policy-backed statutory and operational timing requirements.' },
  { id: 'access', label: 'Access & permissions', helper: 'What can be seen or done, and the minimum verification required immediately beforehand.' },
  { id: 'communications', label: 'Communications, exceptions and hand-offs', helper: 'Updates, human support, exception handling and accountable hand-offs.' },
] as const;

export const MOBILE_SHEET_CLASSES = {
  shell: 'flex h-full max-h-full flex-col overflow-hidden',
  header: 'shrink-0',
  nav: 'shrink-0',
  content: 'min-h-0 flex-1 overflow-y-auto overscroll-contain',
  footer:
    'sticky bottom-0 z-20 shrink-0 border-t border-mt-border bg-white/95 backdrop-blur-sm ' +
    'px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-7',
} as const;

export interface GuidedReadinessInput {
  hasOutcome: boolean;
  sourceCount: number;
  systemCount: number;
  hasPlan: boolean;
  procedureCount: number;
  hasCanvas: boolean;
  unresolvedDecisionCount: number;
  unconfirmedAccessCount: number;
  unresolvedVerificationCount: number;
  unconfirmedExperienceCount: number;
  isLive: boolean;
}

export interface GuidedStageReadiness {
  id: ServiceSetupStageId;
  label: string;
  complete: boolean;
  outstanding: string[];
}

export interface GuidedReadiness {
  stages: GuidedStageReadiness[];
  complete: number;
  total: number;
  outstanding: string[];
  ready: boolean;
}

function plural(count: number, singular: string, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

export function guidedReadiness(input: GuidedReadinessInput): GuidedReadiness {
  const designerOutstanding = [
    input.unconfirmedAccessCount > 0
      && `${plural(input.unconfirmedAccessCount, 'suggestion')} about access or permissions`,
    input.unresolvedVerificationCount > 0
      && `${plural(input.unresolvedVerificationCount, 'action')} requiring verification with no verification method`,
    input.unresolvedDecisionCount > 0
      && `${plural(input.unresolvedDecisionCount, 'decision')} to confirm`,
  ].filter((value): value is string => typeof value === 'string');

  const residentOutstanding = [
    input.unconfirmedExperienceCount > 0
      && `${plural(input.unconfirmedExperienceCount, 'Resident Experience control')} to confirm`,
  ].filter((value): value is string => typeof value === 'string');

  const stages: GuidedStageReadiness[] = [
    {
      id: 'outcome',
      label: 'Outcome',
      complete: input.hasOutcome,
      outstanding: input.hasOutcome ? [] : ['the Service outcome'],
    },
    {
      id: 'training',
      label: 'Training & Guidance',
      complete: input.sourceCount > 0,
      outstanding: input.sourceCount > 0 ? [] : ['linked Training & Guidance'],
    },
    {
      id: 'connectors',
      label: 'Connectors',
      // Autonomy is first-party for every Service. External connector necessity
      // is checked deterministically at publication rather than by card count.
      complete: true,
      outstanding: [],
    },
    {
      id: 'procedure',
      label: 'Procedure',
      complete: input.procedureCount > 0 && input.hasCanvas,
      outstanding: [
        input.procedureCount === 0 && 'a linked Procedure',
        input.procedureCount > 0 && !input.hasCanvas && 'an authoritative Procedure Canvas',
      ].filter((value): value is string => typeof value === 'string'),
    },
    {
      id: 'designer',
      label: 'Service Designer',
      complete: input.hasPlan && designerOutstanding.length === 0,
      outstanding: input.hasPlan ? designerOutstanding : ['a generated Service design'],
    },
    {
      id: 'resident',
      label: 'Resident Experience',
      complete: input.hasPlan && residentOutstanding.length === 0,
      outstanding: input.hasPlan ? residentOutstanding : ['a generated Resident Experience'],
    },
    {
      id: 'publish',
      label: 'Publish to Preview',
      complete: input.isLive,
      outstanding: input.isLive ? [] : ['a preview release'],
    },
  ];

  const outstanding = stages.flatMap((stage) => stage.outstanding);
  const complete = stages.filter((stage) => stage.complete).length;
  return { stages, complete, total: stages.length, outstanding, ready: outstanding.length === 0 };
}

export function guidedReadinessText(readiness: GuidedReadiness): string {
  return readiness.outstanding.length
    ? `Still needed: ${readiness.outstanding.join(', ')}.`
    : 'Everything required for this Service has been reviewed.';
}
