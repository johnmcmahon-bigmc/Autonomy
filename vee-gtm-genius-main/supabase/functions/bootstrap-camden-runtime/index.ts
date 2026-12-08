import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.52.0';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Content-Type': 'application/json' };

const capabilities = [
  { key: 'report-repair', label: 'Report a repair', description: 'Tell us what is wrong in your home.', icon: 'Wrench', featured: true, sort: 10, assurance: 'property_match' },
  { key: 'report-damp-mould', label: 'Report damp or mould', description: 'Tell us where the problem is, who may be affected and add a photograph if you can.', icon: 'Droplets', featured: true, sort: 20, assurance: 'property_match' },
  { key: 'check-case-status', label: 'Check a case', description: 'See progress and what happens next.', icon: 'ClipboardList', featured: true, sort: 30, assurance: 'property_match' },
  { key: 'pay-rent', label: 'Pay rent', description: 'See the amount due and pay securely.', icon: 'CreditCard', featured: true, sort: 40, assurance: 'account_step_up' },
  { key: 'ask-tenancy', label: 'Ask about my tenancy', description: 'Ask a question or retrieve tenancy information.', icon: 'FileText', featured: false, sort: 50, assurance: 'account_step_up' },
];

const dampFacts = [
  {
    key: 'hazard.health_emergency', label: 'Does anyone need urgent medical help right now?', valueType: 'enum',
    stage: 'pre_assurance', residentAskable: true, blocking: true, priority: 1,
    uiAction: { type: 'select_one', display: 'cards', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }] },
  },
  {
    key: 'hazard.immediate_risk', label: 'Is there water near electrics, a dangerous ceiling or another immediate danger?', valueType: 'enum',
    stage: 'pre_assurance', residentAskable: true, blocking: true, priority: 2,
    uiAction: { type: 'select_one', display: 'cards', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'unsure', label: 'I’m not sure' }] },
  },
  {
    key: 'hazard.room', label: 'Which rooms are affected?', valueType: 'multi_enum', stage: 'post_assurance', residentAskable: true, blocking: true,
    validation: { minItems: 1 },
    uiAction: { type: 'select_many', display: 'cards', options: [
      { value: 'bathroom', label: 'Bathroom' }, { value: 'kitchen', label: 'Kitchen' }, { value: 'bedroom', label: 'Bedroom' },
      { value: 'living_room', label: 'Living room' }, { value: 'hallway', label: 'Hallway or landing' },
      { value: 'utility_room', label: 'Utility room' }, { value: 'other', label: 'Somewhere else' },
    ] },
  },
  {
    key: 'hazard.extent', label: 'How much of the home is affected?', valueType: 'enum', stage: 'post_assurance', residentAskable: true, blocking: true,
    uiAction: { type: 'select_one', display: 'cards', options: [
      { value: 'small_patch', label: 'A small patch' }, { value: 'one_wall_or_ceiling', label: 'Most of one wall or ceiling' },
      { value: 'multiple_surfaces', label: 'More than one wall, ceiling or room' }, { value: 'widespread', label: 'Widespread across the home' },
    ] },
  },
  {
    key: 'resident.health_risk', label: 'Does anyone in the home have asthma, COPD or another condition made worse by damp?', valueType: 'enum',
    stage: 'post_assurance', residentAskable: true, blocking: true,
    uiAction: { type: 'select_one', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'unsure', label: 'I’m not sure' }] },
  },
  {
    key: 'resident.child_present', label: 'Does a child live in or regularly stay at the property?', valueType: 'enum',
    stage: 'post_assurance', residentAskable: true, blocking: true,
    uiAction: { type: 'select_one', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }] },
  },
  {
    key: 'repair.previous_report', label: 'Has this problem been reported or treated before?', valueType: 'enum',
    stage: 'post_assurance', residentAskable: true, blocking: true,
    uiAction: { type: 'select_one', options: [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }, { value: 'unsure', label: 'I’m not sure' }] },
  },
  {
    key: 'evidence.photograph', label: 'Add a photograph if you can', helpText: 'A photograph can help us assess the problem, but you can continue without one.',
    valueType: 'attachment', stage: 'evidence', residentAskable: true, blocking: false, skippable: true, skipLabel: 'Continue without a photograph',
    offeredWhen: { not: { fact: 'hazard.immediate_risk', operator: 'equals', value: 'yes' } },
    uiAction: { type: 'attachment' }, validation: { acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/heic'], maximumFileSizeMb: 15 },
  },
  {
    key: 'contact.preference', label: 'How should Camden contact you about urgent updates?', valueType: 'contact_preference',
    stage: 'evidence', residentAskable: true, blocking: true,
    uiAction: { type: 'select_one', options: [{ value: 'sms', label: 'Text message' }, { value: 'email', label: 'Email' }, { value: 'telephone', label: 'Telephone' }] },
  },
];

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  const { organization_id, service_area_id } = await req.json();
  if (!organization_id || !service_area_id) return new Response(JSON.stringify({ error: 'organization_id and service_area_id are required' }), { status: 400, headers });

  const { data: procedures, error } = await admin.from('service_area_procedures').select('id, procedure_key, star_definition_id').eq('service_area_id', service_area_id);
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers });

  const configured: string[] = [];
  for (const capability of capabilities) {
    const procedure = (procedures ?? []).find((row: any) => row.procedure_key === capability.key);
    if (!procedure) continue;

    await admin.from('service_area_procedures').update({
      resident_label: capability.label, resident_description: capability.description, icon_key: capability.icon,
      discoverable: true, featured: capability.featured, sort_order: capability.sort, supported_channels: ['web'],
    }).eq('id', procedure.id);

    const isDamp = capability.key === 'report-damp-mould';
    const contract = isDamp ? {
      schemaVersion: 2,
      procedureKey: capability.key,
      requiredAssurance: capability.assurance,
      requiredFacts: dampFacts,
      interactionPlan: {
        facts: dampFacts,
        orderingStrategy: 'priority_then_declared',
        reviewBeforeSubmit: {
          enabled: true,
          title: 'Review your report',
          introduction: 'Check the details below before Camden receives your report.',
          confirmLabel: 'Submit report',
          editLabel: 'Change answers',
          sections: [
            { title: 'Safety', factKeys: ['hazard.health_emergency', 'hazard.immediate_risk'] },
            { title: 'The problem', factKeys: ['hazard.room', 'hazard.extent', 'repair.previous_report'] },
            { title: 'People affected', factKeys: ['resident.health_risk', 'resident.child_present'] },
            { title: 'Evidence and contact', factKeys: ['evidence.photograph', 'contact.preference'] },
          ],
        },
      },
      targetDecisions: ['scope', 'urgency', 'emergency', 'vulnerability_adjustment', 'statutory_clock', 'inspection_route'],
      completionCondition: 'case_created',
      permittedTools: [],
      starDefinitionId: procedure.star_definition_id,
      caseBehaviour: { mode: 'required', serviceAreaSlug: 'housing', caseTypeKey: 'damp-mould', linkTranscript: true, linkEvidence: true, exposeReferenceToCitizen: true },
      completionPresentation: {
        schemaVersion: 1,
        successTitle: 'Report submitted',
        successIntroduction: 'Your damp and mould report has been recorded and the housing team can now act on it.',
        visibleBlocks: ['case_reference', 'priority', 'next_action', 'review_status', 'next_update'],
        priorityLabels: { emergency: 'Emergency', urgent: 'Urgent', standard: 'Standard', review: 'Housing officer review' },
        nextAction: 'The housing team will review the evidence and arrange the appropriate response.',
        nextUpdateMessage: 'Camden will contact you using your selected contact method with the next update.',
      },
    } : {
      schemaVersion: 1,
      procedureKey: capability.key,
      requiredAssurance: capability.assurance,
      requiredFacts: [], targetDecisions: [], completionCondition: capability.key === 'pay-rent' ? 'payment_confirmed' : 'procedure_started',
      permittedTools: capability.key === 'pay-rent' ? [
        { toolKey: 'mri.find_tenancy', effect: 'read', requiredAssurance: 'property_match', inputMappings: {} },
        { toolKey: 'mri.get_rent_balance', effect: 'read', requiredAssurance: 'account_step_up', inputMappings: {} },
        { toolKey: 'govuk_pay.create_payment', effect: 'external_transaction', requiredAssurance: 'account_step_up', inputMappings: {} },
      ] : [],
      starDefinitionId: procedure.star_definition_id,
    };

    await admin.from('procedure_invocation_contracts').upsert({
      organization_id, service_area_procedure_id: procedure.id, version: isDamp ? 2 : 1, status: 'published', contract,
      approved_by: 'bootstrap-camden-runtime', approved_at: new Date().toISOString(),
    }, { onConflict: 'service_area_procedure_id,version' });
    configured.push(capability.key);
  }

  await admin.from('assurance_policies').upsert([
    { organization_id, policy_key: 'housing-property-match', name: 'Housing property match', level: 'property_match', scopes: ['housing.basic'], methods: [{ type: 'postcode_house_number_surname' }], ttl_seconds: 1800, status: 'published' },
    { organization_id, policy_key: 'housing-account-step-up', name: 'Housing account step-up', level: 'account_step_up', scopes: ['rent.read','rent.pay','tenancy.read'], methods: [{ type: 'rent_account_last_four' }, { type: 'date_of_birth' }], ttl_seconds: 900, status: 'published' },
  ], { onConflict: 'organization_id,policy_key' });

  await admin.from('runtime_tools').upsert([
    { organization_id, tool_key: 'mri.find_tenancy', name: 'Find tenancy', connector_key: 'mri_housing', effect: 'read', required_assurance: 'property_match', required_scopes: ['housing.basic'], enabled: true },
    { organization_id, tool_key: 'mri.get_rent_balance', name: 'Get rent balance', connector_key: 'mri_housing', effect: 'read', required_assurance: 'account_step_up', required_scopes: ['rent.read'], enabled: true },
    { organization_id, tool_key: 'govuk_pay.create_payment', name: 'Create rent payment', connector_key: 'govuk_pay', effect: 'external_transaction', required_assurance: 'account_step_up', required_scopes: ['rent.pay'], enabled: true },
  ], { onConflict: 'organization_id,tool_key' });

  return new Response(JSON.stringify({ configured }), { headers });
});
