export type ProcedureRelationship = 'standalone' | 'service_linked';
export type ProcedureTriggerType = 'manual' | 'schedule' | 'system_event' | 'invoked';
export type ProcedureInvoker = 'service' | 'procedure' | 'either';

export interface ProcedureTriggerConfig {
  cadence?: 'daily' | 'weekdays' | 'weekly' | 'monthly';
  day?: string;
  time?: string;
  timezone?: string;
  event?: string;
  source?: string;
  invokedBy?: ProcedureInvoker;
}

export interface ProcedureAuthoringProfile {
  procedure_id: string;
  service_id: string | null;
  service_name: string | null;
  relationship: ProcedureRelationship;
  trigger_type: ProcedureTriggerType;
  trigger_config: ProcedureTriggerConfig;
}

export interface ProcedureSetupInput {
  relationship: ProcedureRelationship;
  serviceId: string | null;
  triggerType: ProcedureTriggerType;
  triggerConfig: ProcedureTriggerConfig;
}

export interface CreateProcedureInput extends ProcedureSetupInput {
  name: string;
  intent: string;
}

export interface UpdateProcedureAuthoringInput extends ProcedureSetupInput {
  procedureId: string;
}

export const PROCEDURE_TRIGGER_OPTIONS: ReadonlyArray<{
  value: ProcedureTriggerType;
  label: string;
  description: string;
}> = [
  { value: 'manual', label: 'Started by an officer', description: 'An authorised person starts the Procedure when it is needed.' },
  { value: 'schedule', label: 'Runs on a schedule', description: 'Autonomy starts it at the agreed time and cadence.' },
  { value: 'system_event', label: 'Started by a system event', description: 'A defined event in a connected system starts the Procedure.' },
  { value: 'invoked', label: 'Called by a Service or Procedure', description: 'Starts after the linked Service is submitted, when another Procedure calls it, or either.' },
] as const;

export function defaultTriggerConfig(
  triggerType: ProcedureTriggerType,
  relationship: ProcedureRelationship,
): ProcedureTriggerConfig {
  if (triggerType === 'schedule') return { timezone: 'Europe/London', cadence: 'weekly' };
  if (triggerType === 'invoked') return { invokedBy: relationship === 'service_linked' ? 'service' : 'procedure' };
  return {};
}

export function validateProcedureSetup(input: ProcedureSetupInput): string[] {
  const errors: string[] = [];
  if (input.relationship === 'service_linked' && !input.serviceId) {
    errors.push('Choose the Service this Procedure supports.');
  }
  if (input.relationship === 'standalone' && input.serviceId) {
    errors.push('A standalone Procedure cannot be linked to a Service.');
  }
  if (input.triggerType === 'schedule') {
    if (!input.triggerConfig.cadence) errors.push('Choose how often the Procedure should run.');
    if (!input.triggerConfig.time) errors.push('Choose what time it should run.');
    if (!input.triggerConfig.timezone) errors.push('Choose the timezone for the schedule.');
    if (input.triggerConfig.cadence === 'weekly' && !input.triggerConfig.day) errors.push('Choose the day of the week.');
    if (input.triggerConfig.cadence === 'monthly' && !input.triggerConfig.day) errors.push('Choose the day of the month.');
  }
  if (input.triggerType === 'system_event' && !input.triggerConfig.event?.trim()) {
    errors.push('Describe the system event that starts the Procedure.');
  }
  if (input.triggerType === 'invoked') {
    if (!input.triggerConfig.invokedBy) {
      errors.push('Choose what calls the Procedure.');
    }
    if (
      (input.triggerConfig.invokedBy === 'service' || input.triggerConfig.invokedBy === 'either')
      && input.relationship !== 'service_linked'
    ) {
      errors.push('Link the Procedure to a Service before it can start from a Service submission.');
    }
  }
  return errors;
}

export function validateProcedureInput(input: CreateProcedureInput): string[] {
  const errors: string[] = [];
  if (!input.name.trim()) errors.push('Give the Procedure a name.');
  if (!input.intent.trim()) errors.push('Describe what the Procedure should achieve.');
  return [...errors, ...validateProcedureSetup(input)];
}

export function procedureRelationshipLabel(profile?: ProcedureAuthoringProfile | null): string {
  if (!profile || profile.relationship === 'standalone') return 'Standalone Procedure';
  return profile.service_name ? `Supports ${profile.service_name}` : 'Supports a Service';
}

export function procedureTriggerLabel(profile?: ProcedureAuthoringProfile | null): string {
  if (!profile) return 'Started by an officer';
  const config = profile.trigger_config ?? {};
  switch (profile.trigger_type) {
    case 'schedule': {
      const cadence = config.cadence === 'weekdays' ? 'Every weekday' : config.cadence === 'daily' ? 'Every day' : config.cadence === 'weekly' ? `Every ${config.day || 'week'}` : config.cadence === 'monthly' ? `Monthly on day ${config.day || ''}`.trim() : 'Scheduled';
      return config.time ? `${cadence} at ${config.time}` : cadence;
    }
    case 'system_event':
      return config.event ? `When ${config.event}` : 'Started by a system event';
    case 'invoked':
      if (config.invokedBy === 'service') {
        return profile.service_name ? `When ${profile.service_name} is submitted` : 'When the linked Service is submitted';
      }
      if (config.invokedBy === 'procedure') return 'Called by another Procedure';
      return 'Called by a Service or Procedure';
    default:
      return 'Started by an officer';
  }
}

export function procedurePublicationCopy(
  status: 'draft' | 'staged' | 'live',
  profile?: ProcedureAuthoringProfile | null,
): string {
  if (status === 'live') {
    return profile?.relationship === 'service_linked'
      ? 'Published and available to the Service release that includes it.'
      : 'Published independently and ready to run from its configured trigger.';
  }
  if (status === 'staged') return 'Ready for final review before publication.';
  return 'Draft. Complete the Canvas and test the Procedure before publishing.';
}
