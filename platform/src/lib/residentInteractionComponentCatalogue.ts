import type { ServicePlan } from '@/hooks/useServiceCreationJourney';

export type ResidentInteractionComponentKey =
  | 'safety_interrupt'
  | 'address_lookup'
  | 'known_information_confirmation'
  | 'single_select'
  | 'multi_select'
  | 'structured_description'
  | 'evidence_upload'
  | 'appointment_picker'
  | 'verification_step'
  | 'resource_binding'
  | 'payment'
  | 'review'
  | 'completion'
  | 'status_progress'
  | 'human_support';

export interface ResidentInteractionComponentDefinition {
  key: ResidentInteractionComponentKey;
  label: string;
  purpose: string;
  channels: string[];
  dataBehaviour: 'public' | 'capture' | 'protected_read' | 'consequential_action';
  requiresFallback: boolean;
  defaultFallback?: string;
  serviceDesignerPrompt: string;
}

export interface SuggestedInteractionRequirement {
  requirementKey: string;
  componentKey: ResidentInteractionComponentKey;
  label: string;
  purpose: string;
  semanticFactKeys: string[];
  supportedChannels: string[];
  required: boolean;
  skippable: boolean;
  configuration: Record<string, unknown>;
  accessibilityFallback: Record<string, unknown>;
  source: 'service_plan';
  reviewStatus: 'suggested';
  displayOrder: number;
}

export const RESIDENT_INTERACTION_COMPONENTS: ResidentInteractionComponentDefinition[] = [
  {
    key: 'safety_interrupt',
    label: 'Immediate safety check',
    purpose: 'Interrupt ordinary administration when the resident may be in immediate danger or needs an emergency response.',
    channels: ['Web', 'WhatsApp', 'SMS', 'Assisted service'],
    dataBehaviour: 'capture',
    requiresFallback: true,
    defaultFallback: 'Offer an emergency telephone or assisted-service route.',
    serviceDesignerPrompt: 'Which conditions should immediately change the route, and what safe fallback is available?',
  },
  {
    key: 'address_lookup',
    label: 'Find a property',
    purpose: 'Locate the affected property using postcode, address or UPRN without implying that the reporter has authenticated.',
    channels: ['Web', 'WhatsApp', 'SMS', 'Assisted service'],
    dataBehaviour: 'public',
    requiresFallback: true,
    defaultFallback: 'Allow manual address entry or staff-assisted matching.',
    serviceDesignerPrompt: 'Which property identifiers are available and can they be used without showing personal tenancy data?',
  },
  {
    key: 'known_information_confirmation',
    label: 'Confirm known information',
    purpose: 'Ask the resident to confirm or correct information that the service may lawfully use, rather than collecting it again.',
    channels: ['Web', 'WhatsApp', 'Assisted service'],
    dataBehaviour: 'protected_read',
    requiresFallback: true,
    defaultFallback: 'Ask for the information directly or route to staff without disclosing the stored value.',
    serviceDesignerPrompt: 'May this value be displayed, only confirmed indirectly, or used internally without being shown?',
  },
  {
    key: 'single_select',
    label: 'Choose one answer',
    purpose: 'Present a short, mutually exclusive set of plain-language options.',
    channels: ['Web', 'WhatsApp', 'SMS', 'Assisted service'],
    dataBehaviour: 'capture',
    requiresFallback: false,
    serviceDesignerPrompt: 'Are the options complete, understandable and supported by policy or service design?',
  },
  {
    key: 'multi_select',
    label: 'Select everything that applies',
    purpose: 'Capture several observable conditions without making the resident diagnose a technical cause.',
    channels: ['Web', 'WhatsApp', 'Assisted service'],
    dataBehaviour: 'capture',
    requiresFallback: true,
    defaultFallback: 'Offer a plain-text description for residents who cannot use the option set.',
    serviceDesignerPrompt: 'Could the resident reasonably observe these options, and is an “other” route required?',
  },
  {
    key: 'structured_description',
    label: 'Describe what happened',
    purpose: 'Capture free text with optional prompts and deterministic extraction into semantic facts.',
    channels: ['Web', 'WhatsApp', 'SMS', 'Assisted service'],
    dataBehaviour: 'capture',
    requiresFallback: false,
    serviceDesignerPrompt: 'What minimum clarification is needed after the initial description?',
  },
  {
    key: 'evidence_upload',
    label: 'Upload evidence',
    purpose: 'Capture photographs, videos or documents with purpose, format, retention and accessible alternatives.',
    channels: ['Web', 'WhatsApp', 'Assisted service'],
    dataBehaviour: 'capture',
    requiresFallback: true,
    defaultFallback: 'Allow the resident to continue and provide evidence later or through staff.',
    serviceDesignerPrompt: 'Is evidence genuinely required, what formats are accepted, and what happens when the resident cannot provide it?',
  },
  {
    key: 'appointment_picker',
    label: 'Choose an appointment',
    purpose: 'Show live scheduling availability and capture access or accessibility requirements.',
    channels: ['Web', 'WhatsApp', 'Assisted service'],
    dataBehaviour: 'consequential_action',
    requiresFallback: true,
    defaultFallback: 'Escalate when no compliant slot exists or offer a callback.',
    serviceDesignerPrompt: 'Which scheduler capability supplies slots, and what is the fallback when no slot meets the deadline?',
  },
  {
    key: 'verification_step',
    label: 'Verify the person or contact method',
    purpose: 'Step up assurance immediately before a protected capability requires it.',
    channels: ['Web', 'WhatsApp', 'SMS', 'Assisted service'],
    dataBehaviour: 'protected_read',
    requiresFallback: true,
    defaultFallback: 'Offer another configured method or staff-assisted verification.',
    serviceDesignerPrompt: 'What exact capability requires verification, and which configured method can satisfy it?',
  },
  {
    key: 'resource_binding',
    label: 'Link the relevant account or record',
    purpose: 'Prove the resident’s relationship to a property, tenancy, account, claim, repair or case without repeating unnecessary identity checks.',
    channels: ['Web', 'WhatsApp', 'SMS', 'Assisted service'],
    dataBehaviour: 'protected_read',
    requiresFallback: true,
    defaultFallback: 'Use a different proof method or refer to staff without exposing the record.',
    serviceDesignerPrompt: 'Which specific record must be linked, and what evidence establishes that relationship?',
  },
  {
    key: 'payment',
    label: 'Make a payment',
    purpose: 'Confirm the account and amount before handing off to an approved payment provider.',
    channels: ['Web', 'WhatsApp', 'Assisted service'],
    dataBehaviour: 'consequential_action',
    requiresFallback: true,
    defaultFallback: 'Provide another approved payment route or staff support.',
    serviceDesignerPrompt: 'What account binding and explicit confirmation are required before payment?',
  },
  {
    key: 'review',
    label: 'Review before submitting',
    purpose: 'Summarise resident-supplied and safely displayable information with clear edit links.',
    channels: ['Web', 'WhatsApp', 'Assisted service'],
    dataBehaviour: 'capture',
    requiresFallback: false,
    serviceDesignerPrompt: 'Which sensitive values should be redacted or summarised rather than echoed?',
  },
  {
    key: 'completion',
    label: 'Confirmation and next steps',
    purpose: 'Provide a reference, what will happen next, expected timings and how to seek help.',
    channels: ['Web', 'WhatsApp', 'SMS', 'Assisted service'],
    dataBehaviour: 'public',
    requiresFallback: false,
    serviceDesignerPrompt: 'What outcome, reference and service commitment should the resident leave with?',
  },
  {
    key: 'status_progress',
    label: 'Track progress',
    purpose: 'Show permitted milestones and updates from an existing case, repair, claim or application.',
    channels: ['Web', 'WhatsApp', 'SMS', 'Assisted service'],
    dataBehaviour: 'protected_read',
    requiresFallback: true,
    defaultFallback: 'Send an update through a verified contact channel or route to staff.',
    serviceDesignerPrompt: 'Which record binding is required and which internal fields must never be exposed?',
  },
  {
    key: 'human_support',
    label: 'Get help from a person',
    purpose: 'Provide transfer, callback, interpreter, BSL, trusted-person or assisted-service routes.',
    channels: ['Web', 'WhatsApp', 'SMS', 'Assisted service'],
    dataBehaviour: 'public',
    requiresFallback: false,
    serviceDesignerPrompt: 'Which human support routes are operationally available and when must they be offered?',
  },
];

const definitionMap = new Map(RESIDENT_INTERACTION_COMPONENTS.map((component) => [component.key, component]));

function object(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {};
}

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function text(...values: unknown[]): string {
  for (const value of values) if (typeof value === 'string' && value.trim()) return value.trim();
  return '';
}

function normaliseComponentKey(value: string): ResidentInteractionComponentKey {
  const candidate = value.toLowerCase().replace(/[ .-]+/g, '_');
  const aliases: Record<string, ResidentInteractionComponentKey> = {
    emergency: 'safety_interrupt',
    emergency_check: 'safety_interrupt',
    address: 'address_lookup',
    property_lookup: 'address_lookup',
    confirmation_card: 'known_information_confirmation',
    evidence: 'evidence_upload',
    attachment: 'evidence_upload',
    file_upload: 'evidence_upload',
    appointment: 'appointment_picker',
    scheduling: 'appointment_picker',
    authentication: 'verification_step',
    step_up: 'verification_step',
    account_binding: 'resource_binding',
    claim_binding: 'resource_binding',
    record_binding: 'resource_binding',
    free_text: 'structured_description',
    textarea: 'structured_description',
    select_one: 'single_select',
    select_many: 'multi_select',
    progress: 'status_progress',
    escalation: 'human_support',
  };
  return definitionMap.has(candidate as ResidentInteractionComponentKey)
    ? candidate as ResidentInteractionComponentKey
    : aliases[candidate] ?? 'structured_description';
}

export function componentDefinition(key: string) {
  return definitionMap.get(normaliseComponentKey(key)) ?? definitionMap.get('structured_description')!;
}

export function suggestInteractionRequirements(plan: ServicePlan, channels: string[]): SuggestedInteractionRequirement[] {
  const suggestions: SuggestedInteractionRequirement[] = [];
  const seen = new Set<string>();
  let order = 0;

  const add = (key: ResidentInteractionComponentKey, label: string, purpose: string, facts: string[] = [], required = false, configuration: Record<string, unknown> = {}) => {
    const requirementKey = `${key}:${facts.join(',') || label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    if (seen.has(requirementKey)) return;
    seen.add(requirementKey);
    const definition = componentDefinition(key);
    suggestions.push({
      requirementKey,
      componentKey: key,
      label: label || definition.label,
      purpose: purpose || definition.purpose,
      semanticFactKeys: facts,
      supportedChannels: channels.filter((channel) => definition.channels.includes(channel)),
      required,
      skippable: !required,
      configuration,
      accessibilityFallback: definition.requiresFallback ? { route: definition.defaultFallback } : {},
      source: 'service_plan',
      reviewStatus: 'suggested',
      displayOrder: order++,
    });
  };

  for (const value of array(plan.residentExperience?.components)) {
    const row = object(value);
    const key = normaliseComponentKey(text(row.componentKey, row.component_key, row.type, row.key));
    add(
      key,
      text(row.label, row.name, row.title) || componentDefinition(key).label,
      text(row.purpose, row.description, row.rationale) || componentDefinition(key).purpose,
      array(row.semanticFactKeys ?? row.semantic_fact_keys ?? row.facts).map((item) => typeof item === 'string' ? item : text(object(item).key)).filter(Boolean),
      row.required === true,
      object(row.configuration),
    );
  }

  const facts = array(plan.facts).map(object);
  if (facts.some((fact) => /emergency|immediate|unsafe|danger|safeguard/i.test(text(fact.key, fact.label, fact.name)))) {
    add('safety_interrupt', 'Check immediate safety', 'Identify an emergency route before ordinary service questions.', [], true);
  }
  if (facts.some((fact) => /address|uprn|property/i.test(text(fact.key, fact.label, fact.name)))) {
    add('address_lookup', 'Find the affected property', 'Locate the property without treating address matching as identity authentication.', ['property.address'], true);
  }
  if (array(plan.evidenceRequirements).length > 0) {
    const evidence = object(array(plan.evidenceRequirements)[0]);
    add('evidence_upload', text(evidence.label, evidence.name) || 'Add photos, video or documents', text(evidence.purpose, evidence.description) || 'Provide optional evidence to support assessment.', [], evidence.required === true, { acceptedTypes: evidence.acceptedTypes ?? evidence.formats ?? ['image/*', 'video/*', 'application/pdf'] });
  }
  if (array(plan.systemUses).some((use) => /appointment|schedule|slot|booking/i.test(JSON.stringify(use)))) {
    add('appointment_picker', 'Choose an appointment', 'Use live scheduler availability and escalate when no compliant slot exists.', [], true);
  }
  if (array(plan.authenticationRecommendations).some((item) => /account|claim|property|repair|case|binding/i.test(JSON.stringify(item)))) {
    add('resource_binding', 'Link the relevant account or record', 'Establish entitlement to the specific protected record without repeating unnecessary identity checks.');
  }
  if (array(plan.authenticationRecommendations).some((item) => /identity|contact|otp|verify|authentication/i.test(JSON.stringify(item)))) {
    add('verification_step', 'Verify only when needed', 'Step up immediately before the protected capability requires it.');
  }
  if (array(plan.systemUses).some((use) => /payment|gov\.uk pay|pay/i.test(JSON.stringify(use)))) {
    add('payment', 'Confirm and make payment', 'Bind the correct account and confirm the transaction before payment hand-off.', [], true);
  }

  add('review', 'Review the information', 'Let the resident check and edit information before submission.', [], true);
  add('completion', 'Confirmation and next steps', 'Provide the reference, next action, expected timescale and support route.', [], true);
  add('human_support', 'Get help from a person', 'Provide an accessible route when automation cannot or should not continue.');

  return suggestions;
}
