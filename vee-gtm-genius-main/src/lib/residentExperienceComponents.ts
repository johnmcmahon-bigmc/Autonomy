import { PUBLIC_SERVICE_CONNECTORS, publicServiceConnectorById } from '@/data/publicServiceConnectorCatalogue';
import { SERVICE_CAPABILITY_CATALOGUE, type ServiceCapabilityContract } from '@/data/serviceCapabilityCatalogue';
import type { EditableContractFact } from '@/hooks/useProcedureResidentExperience';

export type ResidentComponentKey =
  | 'conversation'
  | 'smart_choices'
  | 'structured_form'
  | 'record_confirmation'
  | 'evidence_upload'
  | 'date_time'
  | 'contact_details'
  | 'confirmation'
  | 'address_lookup'
  | 'tenancy_lookup'
  | 'property_match'
  | 'appointment_selection';

export interface ResidentExperienceComponentDefinition {
  key: ResidentComponentKey;
  label: string;
  description: string;
  responseFormat: NonNullable<EditableContractFact['responseFormat']>;
  defaultValueType: string;
  connectorRequired: boolean;
}

/**
 * Execution registry, not a marketing catalogue. A connector-backed component
 * is only offered when conversation-runtime-v3 has a real adapter for the exact
 * capability and the connector executor can return resident-safe live data.
 *
 * MRI repair search is validated today. MRI appointment search currently exposes
 * existing appointment records rather than guaranteed bookable availability, so
 * appointment selection deliberately remains unavailable here.
 */
export const RESIDENT_EXECUTABLE_COMPONENTS: Record<string, ResidentComponentKey[]> = {
  'mri.repairs.search': ['record_confirmation'],
};

export const RESIDENT_EXPERIENCE_COMPONENTS: ResidentExperienceComponentDefinition[] = [
  { key: 'conversation', label: 'Conversation', description: 'Let the resident answer naturally in their own words.', responseFormat: 'conversation', defaultValueType: 'text', connectorRequired: false },
  { key: 'smart_choices', label: 'Smart choices', description: 'Present governed options already defined on the semantic fact.', responseFormat: 'smart_choices', defaultValueType: 'enum', connectorRequired: false },
  { key: 'structured_form', label: 'Structured form', description: 'Collect a small set of tightly related values together.', responseFormat: 'structured_form', defaultValueType: 'text', connectorRequired: false },
  { key: 'evidence_upload', label: 'Evidence upload', description: 'Allow photographs or documents where evidence is supported.', responseFormat: 'evidence_upload', defaultValueType: 'attachment', connectorRequired: false },
  { key: 'date_time', label: 'Date or time', description: 'Capture a governed date or date-time value.', responseFormat: 'date_time', defaultValueType: 'date', connectorRequired: false },
  { key: 'contact_details', label: 'Contact details', description: 'Capture a contact detail using the semantic fact already in the contract.', responseFormat: 'contact_details', defaultValueType: 'email', connectorRequired: false },
  { key: 'confirmation', label: 'Confirmation', description: 'Confirm a consequential answer before it is submitted.', responseFormat: 'confirmation', defaultValueType: 'boolean', connectorRequired: false },
  { key: 'record_confirmation', label: 'Record confirmation', description: 'Retrieve resident-safe records from a validated connector capability and let the resident confirm the relevant record.', responseFormat: 'verification', defaultValueType: 'text', connectorRequired: true },
  { key: 'address_lookup', label: 'Address lookup', description: 'Resolve an address using an authorised address-search capability.', responseFormat: 'verification', defaultValueType: 'address', connectorRequired: true },
  { key: 'tenancy_lookup', label: 'Tenancy lookup', description: 'Resolve and confirm tenancy context through an authorised housing capability.', responseFormat: 'verification', defaultValueType: 'text', connectorRequired: true },
  { key: 'property_match', label: 'Property match', description: 'Confirm a property record returned by an authorised connector capability.', responseFormat: 'verification', defaultValueType: 'address', connectorRequired: true },
  { key: 'appointment_selection', label: 'Appointment selection', description: 'Present live bookable appointment availability from an authorised capability.', responseFormat: 'structured_form', defaultValueType: 'datetime', connectorRequired: true },
];

export function componentDefinition(key: string | undefined) {
  return key ? RESIDENT_EXPERIENCE_COMPONENTS.find((item) => item.key === key) : undefined;
}

export function capabilitiesForFact(fact: EditableContractFact) {
  const refs = [fact.acquisition?.capabilityId, ...(fact.connectorSources ?? [])].filter(Boolean).map(String);
  return refs.flatMap((ref) => {
    const exact = SERVICE_CAPABILITY_CATALOGUE.find((capability) => capability.key === ref);
    return exact ? [exact] : [];
  });
}

export function capabilityForFact(fact: EditableContractFact) {
  return capabilitiesForFact(fact)[0];
}

export function connectorForFact(fact: EditableContractFact) {
  const capability = capabilityForFact(fact);
  if (capability) return publicServiceConnectorById(capability.connectorId);
  for (const ref of fact.connectorSources ?? []) {
    const connector = publicServiceConnectorById(ref);
    if (connector) return connector;
  }
  return undefined;
}

export function residentRuntimeSupportsCapability(capabilityId: string | undefined) {
  return Boolean(capabilityId && RESIDENT_EXECUTABLE_COMPONENTS[capabilityId]?.length);
}

export function capabilitySupportsComponent(capability: ServiceCapabilityContract, componentKey: ResidentComponentKey) {
  return (RESIDENT_EXECUTABLE_COMPONENTS[capability.key] ?? []).includes(componentKey);
}

export function inferredComponentKey(fact: EditableContractFact): ResidentComponentKey {
  const capabilities = capabilitiesForFact(fact);
  const explicit = componentDefinition(fact.componentKey);
  if (explicit && (!explicit.connectorRequired || capabilities.some((capability) => capabilitySupportsComponent(capability, explicit.key)))) {
    return explicit.key;
  }
  if (fact.valueType === 'attachment') return 'evidence_upload';
  if (fact.responseFormat === 'smart_choices' || fact.uiAction?.options?.length) return 'smart_choices';
  if (fact.responseFormat === 'date_time' || ['date', 'datetime'].includes(fact.valueType)) return 'date_time';
  if (fact.responseFormat === 'contact_details' || ['email', 'telephone', 'phone', 'mobile'].includes(fact.valueType)) return 'contact_details';
  if (fact.responseFormat === 'confirmation' || fact.valueType === 'boolean') return 'confirmation';
  if (fact.responseFormat === 'structured_form') return 'structured_form';
  return 'conversation';
}

export function availableComponentsForFact(fact: EditableContractFact) {
  const capabilities = capabilitiesForFact(fact);
  return RESIDENT_EXPERIENCE_COMPONENTS.filter((item) => {
    if (!item.connectorRequired) return true;
    return capabilities.some((capability) => capabilitySupportsComponent(capability, item.key));
  });
}

export function connectorNameForFact(fact: EditableContractFact) {
  const connector = connectorForFact(fact);
  return connector?.name ?? null;
}

export function connectedProductConnectorIds() {
  return new Set(PUBLIC_SERVICE_CONNECTORS.map((connector) => connector.id));
}
