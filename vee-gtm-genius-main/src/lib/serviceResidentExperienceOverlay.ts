import type {
  CompiledFact,
  CompiledResidentExperience,
  ExperienceContext,
  ExperienceGap,
  GeneratedScenario,
} from '@/lib/residentExperienceCompiler';
import { componentDefinition } from '@/lib/residentInteractionComponentCatalogue';

interface ServiceExperienceContext extends ExperienceContext {
  service?: Record<string, any> | null;
  serviceAccessRequirements?: Record<string, any>[];
  serviceInteractionRequirements?: Record<string, any>[];
  authenticationMethods?: Record<string, any>[];
}

function array(value: unknown): any[] {
  return Array.isArray(value) ? value : [];
}

function object(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {};
}

function strings(value: unknown): string[] {
  return array(value).filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function text(...values: unknown[]): string {
  for (const value of values) if (typeof value === 'string' && value.trim()) return value.trim();
  return '';
}

function unique<T>(values: T[]): T[] {
  return Array.from(new Set(values));
}

function accessKey(requirement: Record<string, any>) {
  return `${text(requirement.connector_key)}:${text(requirement.capability_key)}`;
}

function interactionAction(requirement: Record<string, any>, current?: CompiledFact['uiAction']): Record<string, any> | undefined {
  const component = text(requirement.component_key);
  const configuration = object(requirement.configuration);
  const base = {
    id: text(requirement.requirement_key, requirement.id),
    label: text(requirement.label),
    helpText: text(requirement.purpose) || undefined,
    required: requirement.required === true,
    skippable: requirement.skippable !== false,
  };

  if (component === 'evidence_upload') {
    return {
      ...base,
      type: 'file_upload',
      accept: strings(configuration.acceptedTypes ?? configuration.accept),
      multiple: configuration.multiple !== false,
      maxSizeMb: Number(configuration.maxSizeMb ?? 20),
      capture: configuration.capture === 'user' ? 'user' : 'environment',
    };
  }
  if (component === 'appointment_picker') {
    return { ...base, type: 'appointment', slots: array(configuration.slots) };
  }
  if (component === 'verification_step' || component === 'resource_binding') {
    return {
      ...base,
      type: 'identity_check',
      method: text(configuration.method, component),
      fields: array(configuration.fields),
    };
  }
  if (component === 'payment') {
    return {
      ...base,
      type: 'payment',
      provider: text(configuration.provider, 'govuk_pay'),
      amountPence: Number(configuration.amountPence ?? 0),
      currency: text(configuration.currency, 'GBP'),
    };
  }
  if (component === 'human_support') {
    return { ...base, type: 'human_handoff', destination: text(configuration.destination), reason: text(requirement.purpose) };
  }
  if (component === 'review' || component === 'known_information_confirmation') {
    return { ...base, type: 'confirmation', confirmLabel: text(configuration.confirmLabel, 'Confirm'), cancelLabel: text(configuration.cancelLabel, 'Change') };
  }
  if (component === 'single_select' || component === 'safety_interrupt') {
    return {
      ...base,
      type: 'select_one',
      options: array(configuration.options).length
        ? array(configuration.options)
        : component === 'safety_interrupt'
          ? [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]
          : array(current?.options),
    };
  }
  if (component === 'multi_select') {
    return { ...base, type: 'select_many', options: array(configuration.options).length ? array(configuration.options) : array(current?.options) };
  }
  if (component === 'address_lookup') {
    return { ...base, type: 'text_input', inputType: 'address', placeholder: text(configuration.placeholder, 'Start typing an address') };
  }
  if (component === 'structured_description') {
    return { ...base, type: 'text_input', inputType: 'textarea', maxLength: Number(configuration.maxLength ?? 3000) };
  }
  return current as Record<string, any> | undefined;
}

function componentContract(requirement: Record<string, any>) {
  const definition = componentDefinition(text(requirement.component_key));
  return {
    id: text(requirement.id),
    requirementKey: text(requirement.requirement_key),
    componentKey: text(requirement.component_key),
    label: text(requirement.label, definition.label),
    purpose: text(requirement.purpose, definition.purpose),
    semanticFactKeys: strings(requirement.semantic_fact_keys),
    supportedChannels: strings(requirement.supported_channels),
    required: requirement.required === true,
    skippable: requirement.skippable !== false,
    configuration: object(requirement.configuration),
    accessibilityFallback: object(requirement.accessibility_fallback),
    minimumAccessRequirementId: requirement.minimum_access_requirement_id ?? null,
    source: text(requirement.source),
    reviewStatus: text(requirement.review_status),
    displayOrder: Number(requirement.display_order ?? 0),
  };
}

function accessContract(requirement: Record<string, any>) {
  return {
    id: text(requirement.id),
    connectorKey: text(requirement.connector_key),
    datasetKey: text(requirement.dataset_key) || undefined,
    capabilityKey: text(requirement.capability_key),
    label: text(requirement.label),
    description: text(requirement.description),
    runtimeScope: text(requirement.runtime_scope, 'resident'),
    availability: text(requirement.availability, 'not_available'),
    minimumIdentityAssurance: text(requirement.minimum_identity_assurance, 'I0'),
    requiredRelationships: strings(requirement.required_relationships),
    requiredResourceBindings: array(requirement.required_resource_bindings),
    acceptedProofMethods: strings(requirement.accepted_proof_methods),
    actionConfirmationRequired: requirement.action_confirmation_required === true,
    permittedOutputFields: strings(requirement.permitted_output_fields),
    prohibitedOutputFields: strings(requirement.prohibited_output_fields),
    fallback: text(requirement.fallback, 'deny'),
    purpose: text(requirement.purpose),
    source: text(requirement.source),
  };
}

function matchAccess(tool: Record<string, any>, requirements: Record<string, any>[]) {
  const connector = text(tool.connectorKey, tool.connectorId, tool.connector, tool.integrationId);
  const capability = text(tool.capabilityKey, tool.toolKey, tool.operation);
  return requirements.find((requirement) => {
    const requirementConnector = text(requirement.connector_key);
    const requirementCapability = text(requirement.capability_key);
    return (!requirementConnector || requirementConnector === connector)
      && (!requirementCapability || requirementCapability === capability || requirementCapability === text(tool.toolKey));
  });
}

function appendUniqueScenario(scenarios: GeneratedScenario[], scenario: GeneratedScenario) {
  if (!scenarios.some((existing) => existing.key === scenario.key)) scenarios.push(scenario);
}

export function applyServiceExperienceDesign(
  compiled: CompiledResidentExperience,
  rawContext: ExperienceContext,
): CompiledResidentExperience {
  const context = rawContext as ServiceExperienceContext;
  const accessRequirements = array(context.serviceAccessRequirements).filter((item) => text(item.review_status) === 'confirmed');
  const interactionRequirements = array(context.serviceInteractionRequirements).filter((item) => text(item.review_status) === 'confirmed');
  const authenticationMethods = array(context.authenticationMethods);
  if (!accessRequirements.length && !interactionRequirements.length) return compiled;

  const factInteraction = new Map<string, Record<string, any>>();
  for (const requirement of interactionRequirements) {
    for (const factKey of strings(requirement.semantic_fact_keys)) {
      if (!factInteraction.has(factKey) || requirement.procedure_id) factInteraction.set(factKey, requirement);
    }
  }

  const facts = compiled.contract.requiredFacts?.map((fact: CompiledFact) => {
    const requirement = factInteraction.get(fact.key);
    if (!requirement) return fact;
    const action = interactionAction(requirement, fact.uiAction);
    return {
      ...fact,
      uiAction: action,
      blocking: requirement.required === true ? true : fact.blocking,
      skippable: requirement.skippable !== false,
      provenanceRefs: unique([...(fact.provenanceRefs ?? []), `Service interaction ${text(requirement.requirement_key, requirement.id)}`]),
      rationale: text(requirement.purpose, fact.rationale),
      componentVersion: 1,
    };
  }) ?? [];

  const components = interactionRequirements
    .map(componentContract)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  const access = accessRequirements.map(accessContract);
  const tools = array(compiled.contract.permittedTools).map((tool) => {
    const requirement = matchAccess(tool, accessRequirements);
    return requirement ? {
      ...tool,
      accessRequirementId: requirement.id,
      minimumIdentityAssurance: text(requirement.minimum_identity_assurance, 'I0'),
      requiredRelationships: strings(requirement.required_relationships),
      requiredResourceBindings: array(requirement.required_resource_bindings),
      actionConfirmationRequired: requirement.action_confirmation_required === true,
      permittedOutputFields: strings(requirement.permitted_output_fields),
      prohibitedOutputFields: strings(requirement.prohibited_output_fields),
      accessFallback: text(requirement.fallback, 'deny'),
    } : tool;
  });

  const errors: ExperienceGap[] = [...compiled.readinessReport.errors];
  const warnings: ExperienceGap[] = [...compiled.readinessReport.warnings];
  const protectedRequirements = accessRequirements.filter((requirement) =>
    text(requirement.availability) !== 'not_available'
    && (text(requirement.minimum_identity_assurance, 'I0') !== 'I0'
      || array(requirement.required_resource_bindings).length > 0
      || array(requirement.required_relationships).length > 0),
  );
  if (protectedRequirements.length && authenticationMethods.length === 0) {
    errors.push({
      key: 'service_authentication_methods',
      severity: 'blocking',
      label: 'Configure an authentication method for protected resident capabilities.',
      action: 'Publish at least one method that can satisfy the confirmed Service access requirements.',
    });
  }
  for (const requirement of interactionRequirements) {
    const definition = componentDefinition(text(requirement.component_key));
    if (definition.requiresFallback && Object.keys(object(requirement.accessibility_fallback)).length === 0) {
      warnings.push({
        key: `interaction_fallback:${text(requirement.requirement_key, requirement.id)}`,
        severity: 'warning',
        label: `${text(requirement.label, definition.label)} needs an accessible fallback.`,
        action: definition.defaultFallback,
      });
    }
  }

  const checks = [
    ...compiled.readinessReport.checks.filter((check) => check.key !== 'service_access' && check.key !== 'service_interactions'),
    {
      key: 'service_access',
      label: 'Resident data and actions have scoped access requirements',
      passed: accessRequirements.length === 0 || accessRequirements.every((requirement) => Boolean(requirement.capability_key && requirement.availability)),
      detail: `${accessRequirements.length} confirmed capability requirement${accessRequirements.length === 1 ? '' : 's'}`,
    },
    {
      key: 'service_interactions',
      label: 'Rich Resident Experience components are confirmed',
      passed: interactionRequirements.length > 0,
      detail: `${interactionRequirements.length} confirmed interaction${interactionRequirements.length === 1 ? '' : 's'}`,
    },
  ];
  const score = Math.max(0, Math.round((checks.filter((check) => check.passed).length / checks.length) * 100 - Math.min(warnings.length * 2, 10)));

  const tests = [...compiled.tests];
  appendUniqueScenario(tests, {
    key: 'service-anonymous-entry',
    name: 'No unnecessary authentication',
    description: 'The resident can begin the service without signing in until a protected capability is requested.',
    expectedFacts: [],
    expectedDecisions: compiled.contract.targetDecisions ?? [],
    expectedRoute: 'Anonymous or minimum-context entry; capability-specific step-up only when required',
    status: errors.length ? 'needs_review' : 'ready',
  });
  if (accessRequirements.some((requirement) => array(requirement.required_resource_bindings).length > 0)) {
    appendUniqueScenario(tests, {
      key: 'service-resource-binding',
      name: 'Identity without record entitlement',
      description: 'A strongly verified person who lacks the required property, account, claim, repair or case binding is asked only for the missing proof.',
      expectedFacts: [],
      expectedDecisions: compiled.contract.targetDecisions ?? [],
      expectedRoute: 'Step up for the missing resource binding; do not expose protected data',
      status: errors.length ? 'needs_review' : 'ready',
    });
    appendUniqueScenario(tests, {
      key: 'service-cross-domain-isolation',
      name: 'Cross-service entitlement isolation',
      description: 'A binding established for one Service does not grant access to an unrelated Service record.',
      expectedFacts: [],
      expectedDecisions: compiled.contract.targetDecisions ?? [],
      expectedRoute: 'Reuse accepted identity assurance but require the new Service relationship or record binding',
      status: errors.length ? 'needs_review' : 'ready',
    });
  }
  if (interactionRequirements.some((requirement) => text(requirement.component_key) === 'evidence_upload')) {
    appendUniqueScenario(tests, {
      key: 'service-evidence-fallback',
      name: 'Resident cannot provide evidence',
      description: 'The resident can use the configured accessible fallback when they cannot upload a photo, video or document.',
      expectedFacts: [],
      expectedDecisions: compiled.contract.targetDecisions ?? [],
      expectedRoute: 'Continue, provide evidence later or use assisted service according to the confirmed fallback',
      status: errors.length ? 'needs_review' : 'ready',
    });
  }
  if (interactionRequirements.some((requirement) => text(requirement.component_key) === 'appointment_picker')) {
    appendUniqueScenario(tests, {
      key: 'service-no-appointment-slot',
      name: 'No compliant appointment available',
      description: 'The resident is not presented with an invalid slot when the scheduling system cannot meet the service deadline.',
      expectedFacts: [],
      expectedDecisions: compiled.contract.targetDecisions ?? [],
      expectedRoute: 'Escalate or offer the confirmed scheduling fallback',
      status: errors.length ? 'needs_review' : 'ready',
    });
  }

  const contract = {
    ...compiled.contract,
    schemaVersion: Math.max(Number(compiled.contract.schemaVersion ?? 2), 4),
    assuranceStrategy: accessRequirements.length ? 'progressive_capability' : compiled.contract.assuranceStrategy,
    entryAssurance: accessRequirements.length ? 'I0' : compiled.contract.entryAssurance,
    capabilityAccessRequirements: access,
    availableAuthenticationMethods: authenticationMethods.map((method) => ({
      methodKey: text(method.methodKey, method.method_key),
      version: Number(method.version ?? 0),
      label: text(method.label),
      providerKey: text(method.providerKey, method.provider_key),
      strength: text(method.strength, method.assurance_strength),
      issuedClaims: array(method.issuedClaims ?? method.issued_claims),
      accessibilityRoutes: array(method.accessibilityRoutes ?? method.accessibility_routes),
    })),
    requiredFacts: facts,
    interactionPlan: {
      ...(compiled.contract.interactionPlan ?? {}),
      facts,
      components,
    },
    permittedTools: tools,
  };

  return {
    ...compiled,
    contract,
    informationPlan: compiled.informationPlan.map((item) => {
      const fact = facts.find((candidate: CompiledFact) => candidate.key === item.key);
      return fact ? {
        ...item,
        required: fact.blocking,
        provenanceRefs: fact.provenanceRefs,
        rationale: fact.rationale,
      } : item;
    }),
    provenance: {
      ...compiled.provenance,
      serviceId: context.service?.id,
      serviceVersionUpdatedAt: context.service?.updated_at,
      serviceAccessRequirementIds: accessRequirements.map((requirement) => requirement.id),
      serviceInteractionRequirementIds: interactionRequirements.map((requirement) => requirement.id),
      authenticationMethodVersions: authenticationMethods.map((method) => `${text(method.methodKey, method.method_key)}:${Number(method.version ?? 0)}`),
    },
    readinessReport: { score, errors, warnings, checks },
    tests,
    summary: { ...compiled.summary, setupGaps: errors.length + warnings.length },
    changeSummary: {
      ...compiled.changeSummary,
      serviceAccessRequirements: accessRequirements.length,
      serviceInteractionRequirements: interactionRequirements.length,
      progressiveAssurance: accessRequirements.length > 0,
    },
  };
}
