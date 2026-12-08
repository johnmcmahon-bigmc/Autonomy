import type { ServiceAccessRequirement } from '@/hooks/useServiceAccessDesign';

export type AccessPreset = 'public' | 'contact' | 'person' | 'record' | 'strong_record' | 'staff';

export const ACCESS_PRESETS: readonly AccessPreset[] = ['public', 'contact', 'person', 'record', 'strong_record', 'staff'];

export interface SuggestedAccessRequirement {
  connectorKey: string;
  datasetKey: string;
  capabilityKey: string;
  label: string;
  description: string;
  preset: AccessPreset;
  resourceType?: string;
  purpose: string;
}

export function suggestAccessRequirements(
  systems: any[],
  systemUses: any[],
  authRecommendations: any[],
): SuggestedAccessRequirement[] {
  const suggestions: SuggestedAccessRequirement[] = [];
  const uses = systemUses.length ? systemUses : systems.flatMap((system) => system.required_capabilities ?? []);
  for (const value of uses) {
    const row = typeof value === 'object' && value ? value : { name: String(value) };
    const connector = String(row.connectorKey ?? row.connector_key ?? row.connectorId ?? row.connector_id ?? row.system ?? 'system');
    const capability = String(row.capabilityKey ?? row.capability_key ?? row.key ?? row.name ?? row.operation ?? 'capability');
    const label = String(row.label ?? row.title ?? row.name ?? capability).replace(/[_-]+/g, ' ');
    const candidate = `${connector} ${capability} ${label} ${JSON.stringify(authRecommendations)}`.toLowerCase();
    let preset: AccessPreset = 'public';
    let resourceType = '';
    if (/internal note|officer note|fraud|safeguard.*note/.test(candidate)) preset = 'staff';
    else if (/rent account|rent balance|rent transaction/.test(candidate)) { preset = 'record'; resourceType = 'rent account'; }
    else if (/benefit|claim/.test(candidate)) { preset = 'record'; resourceType = 'benefit claim'; }
    else if (/repair status|existing repair|case status|case detail/.test(candidate)) { preset = 'record'; resourceType = /repair/.test(candidate) ? 'repair' : 'case'; }
    else if (/change|update contact|bank|direct debit|payment/.test(candidate)) { preset = 'strong_record'; resourceType = /payment|rent/.test(candidate) ? 'account' : 'record'; }
    else if (/tenancy|household|vulnerab|personal/.test(candidate)) { preset = 'person'; }
    else if (/registered email|registered mobile|contact/.test(candidate)) preset = 'contact';
    suggestions.push({
      connectorKey: connector,
      datasetKey: String(row.datasetKey ?? row.dataset_key ?? ''),
      capabilityKey: capability,
      label: label.replace(/\b\w/g, (character: string) => character.toUpperCase()),
      description: String(row.description ?? row.purpose ?? `Use ${label} in the resident journey.`),
      preset,
      resourceType,
      purpose: String(row.purpose ?? row.description ?? 'Fulfil the Service outcome.'),
    });
  }
  return suggestions;
}

export function dedupeAccessSuggestions(suggestions: SuggestedAccessRequirement[]) {
  return suggestions.filter((item, index, all) =>
    all.findIndex((candidate) => candidate.connectorKey === item.connectorKey && candidate.capabilityKey === item.capabilityKey) === index);
}

export function accessLabel(preset: AccessPreset) {
  return ({
    public: 'No sign-in needed',
    contact: 'Verify a contact method',
    person: 'Verify the person',
    record: 'Verify the person and link the record',
    strong_record: 'Strong verification and record link',
    staff: 'Staff only',
  } as Record<AccessPreset, string>)[preset];
}

export function presetDescription(preset: AccessPreset, resourceType = '') {
  return ({
    public: 'The resident can use this capability without proving identity. No protected personal record may be displayed.',
    contact: 'Ask for control of a registered email or mobile immediately before access.',
    person: 'Establish who the person is, but do not assume entitlement to a specific record.',
    record: `Reuse sufficient identity, then establish the resident’s relationship to the ${resourceType || 'specific account or record'}.`,
    strong_record: `Require stronger identity, link the ${resourceType || 'specific account or record'} and confirm the consequential action.`,
    staff: 'The capability is unavailable to the Resident Experience and must be handled by authorised staff.',
  } as Record<AccessPreset, string>)[preset];
}

export function presetRequirement(preset: AccessPreset, resourceType: string, methods: string[]) {
  const base = {
    requiredRelationships: [] as string[],
    requiredResourceBindings: [] as any[],
    acceptedProofMethods: methods,
    permittedOutputFields: [] as string[],
    prohibitedOutputFields: [] as string[],
    actionConfirmationRequired: false,
  };
  if (preset === 'public') return { ...base, availability: 'available', minimumIdentityAssurance: 'I0', fallback: 'continue_without' };
  if (preset === 'contact') return { ...base, availability: 'available_filtered', minimumIdentityAssurance: 'I1', fallback: 'step_up' };
  if (preset === 'person') return { ...base, availability: 'available_filtered', minimumIdentityAssurance: 'I2', fallback: 'step_up' };
  if (preset === 'record') return { ...base, availability: 'available_filtered', minimumIdentityAssurance: 'I2', requiredResourceBindings: [{ resourceType, scope: resourceType }], fallback: 'step_up' };
  if (preset === 'strong_record') return { ...base, availability: 'available_filtered', minimumIdentityAssurance: 'I3', requiredResourceBindings: [{ resourceType, scope: resourceType }], actionConfirmationRequired: true, fallback: 'step_up' };
  return { ...base, availability: 'human_only', minimumIdentityAssurance: 'I0', fallback: 'human_review' };
}

export function presetFromSaved(saved: ServiceAccessRequirement): AccessPreset {
  if (saved.availability === 'human_only' || saved.availability === 'not_available') return 'staff';
  if (saved.action_confirmation_required && saved.required_resource_bindings.length) return 'strong_record';
  if (saved.required_resource_bindings.length) return 'record';
  if (saved.minimum_identity_assurance === 'I1') return 'contact';
  if (['I2', 'I3', 'I4'].includes(saved.minimum_identity_assurance)) return 'person';
  return 'public';
}

export function requirementSummary(saved: ServiceAccessRequirement) {
  const preset = presetFromSaved(saved);
  const resource = saved.required_resource_bindings?.[0]?.resourceType as string | undefined;
  return presetDescription(preset, resource);
}

/** Presets that require a person to be verified before the capability is used. */
export function requiresVerification(preset: AccessPreset) {
  return preset === 'contact' || preset === 'person' || preset === 'record' || preset === 'strong_record';
}

export function effectivePreset(
  suggestion: SuggestedAccessRequirement,
  saved?: ServiceAccessRequirement,
): AccessPreset {
  return saved ? presetFromSaved(saved) : suggestion.preset;
}

export function savedAccessKey(saved: ServiceAccessRequirement) {
  return `${saved.connector_key}:${saved.capability_key}`;
}

export function suggestionAccessKey(suggestion: SuggestedAccessRequirement) {
  return `${suggestion.connectorKey}:${suggestion.capabilityKey}`;
}

export interface ServiceDesignOutstanding {
  unconfirmedAccessCount: number;
  unresolvedVerificationCount: number;
  unconfirmedExperienceCount: number;
}

/**
 * Outstanding Service design work. Verification is unresolved when a
 * capability needs someone verified but no way to verify them is published.
 */
export function serviceDesignOutstanding({
  accessSuggestions,
  savedAccess,
  interactionSuggestions,
  savedInteractions,
  authenticationMethodCount,
}: {
  accessSuggestions: SuggestedAccessRequirement[];
  savedAccess: ServiceAccessRequirement[];
  interactionSuggestions: Array<{ requirementKey: string }>;
  savedInteractions: Array<{ requirement_key: string }>;
  authenticationMethodCount: number;
}): ServiceDesignOutstanding {
  const savedMap = new Map(savedAccess.map((item) => [savedAccessKey(item), item]));
  const rows = dedupeAccessSuggestions(accessSuggestions);
  const unconfirmedAccessCount = rows.filter((row) => !savedMap.has(suggestionAccessKey(row))).length;

  const verifying = rows.filter((row) => requiresVerification(effectivePreset(row, savedMap.get(suggestionAccessKey(row)))));
  const unresolvedVerificationCount = authenticationMethodCount > 0 ? 0 : verifying.length;

  const savedInteractionKeys = new Set(savedInteractions.map((item) => item.requirement_key));
  const unconfirmedExperienceCount = interactionSuggestions
    .filter((item) => !savedInteractionKeys.has(item.requirementKey)).length;

  return { unconfirmedAccessCount, unresolvedVerificationCount, unconfirmedExperienceCount };
}
