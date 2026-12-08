export type ResidentIntent = 'damp' | 'repair' | 'case' | 'rent' | null;
export type HazardRoute = 'standard' | 'urgent' | 'emergency';

export type DemoStage =
  | 'welcome'
  | 'damp_safety'
  | 'health_emergency'
  | 'health_uncertain'
  | 'property_lookup'
  | 'address_confirm'
  | 'reporter_details'
  | 'photo'
  | 'damp_location'
  | 'damp_extent'
  | 'damp_risk'
  | 'damp_history'
  | 'contact_preference'
  | 'contact_accessibility'
  | 'case_created'
  | 'appointment_offer'
  | 'appointment_options'
  | 'appointment_access'
  | 'case_progress'
  | 'case_status'
  | 'human_handoff'
  | 'repair_type'
  | 'repair_safety'
  | 'repair_emergency'
  | 'repair_details'
  | 'repair_appointment'
  | 'repair_complete'
  | 'case_lookup'
  | 'security'
  | 'payment'
  | 'account_menu'
  | 'balance'
  | 'payment_history'
  | 'tenancy'
  | 'complete';

export interface CamdenDemoContext {
  intent: ResidentIntent;
  route: HazardRoute;
  caseReference?: string;
  photoName?: string;
  appointmentSlot?: string;
  appointmentConfirmed: boolean;
  accountVerified: boolean;
  paymentComplete: boolean;
  repairType?: string;
  contactPreference?: string;
  reportingForSomeoneElse: boolean;
}

export interface ScenarioAction {
  id: string;
  label: string;
}

export interface ScenarioTransition {
  next: DemoStage;
  prompt: string;
  context?: Partial<CamdenDemoContext>;
  userText?: string;
  processingLabels?: string[];
  delayMs?: number;
}

export const INITIAL_CAMDEN_CONTEXT: CamdenDemoContext = {
  intent: null,
  route: 'standard',
  appointmentConfirmed: false,
  accountVerified: false,
  paymentComplete: false,
  reportingForSomeoneElse: false,
};

const addressPrompt = 'I found a Camden tenancy matching those details. Is 12 Rowan House, Camden Town, NW1 8XT the property affected?';

export function getStagePrompt(stage: DemoStage, context: CamdenDemoContext): string {
  switch (stage) {
    case 'welcome':
      return 'Hello, I’m the Camden Housing assistant. You can report a problem, check an existing case, make a payment or securely view your tenancy. What can I help with today?';
    case 'damp_safety':
      return 'I’m sorry you’re dealing with this. Before anything else, is anyone having severe difficulty breathing, struggling to speak, or needing urgent medical help right now?';
    case 'health_emergency':
      return 'This could be a medical emergency. Call 999 now if someone is struggling to breathe or cannot speak normally. I can keep the housing report open while you get help.';
    case 'health_uncertain':
      return 'Because you are unsure, NHS 111 can assess the symptoms. I can continue recording the housing report at the same time.';
    case 'property_lookup':
      return 'First, I need to locate the correct Camden property. Enter the house or flat number, postcode and surname on the tenancy.';
    case 'address_confirm':
      return addressPrompt;
    case 'reporter_details':
      return 'That’s fine. Tell me your name and relationship to the resident so I can record who is making the report.';
    case 'photo':
      return 'Please upload a clear photograph of the affected area. You can use the attachment button below, or continue without a photo.';
    case 'damp_location':
      return 'Is the damp or mould only in the bathroom, or is it present elsewhere in the home?';
    case 'damp_extent':
      return 'Roughly how much of the bathroom ceiling is affected?';
    case 'damp_risk':
      return 'Is there anything else making the area unsafe now, such as an active leak, damaged ceiling, water near electrics, or the bathroom being unsafe to use?';
    case 'damp_history':
      return 'Has this problem been reported or treated before?';
    case 'contact_preference':
      return 'How would you like Camden to contact you about urgent updates?';
    case 'contact_accessibility':
      return 'Tell me what adjustment would help, for example text only, a relay call, more time to answer, or contact through an advocate.';
    case 'case_created':
      return `Thank you. I’ve opened case ${context.caseReference ?? 'CN-88421'} and sent the evidence for duty-manager review.`;
    case 'appointment_offer':
      return context.route === 'emergency'
        ? 'Priya Shah has reviewed the report and confirmed the emergency route. She can arrange an inspection and immediate safety assessment today between 3pm and 5pm.'
        : 'Priya Shah has reviewed the report. She can arrange an inspection today between 3pm and 5pm.';
    case 'appointment_options':
      return 'Choose another available appointment.';
    case 'appointment_access':
      return 'What support do you need so the inspector can access the property safely?';
    case 'case_progress':
      return `Your inspection is ${context.appointmentConfirmed ? 'booked' : 'being arranged'} and the case is on track. What else can I help with?`;
    case 'case_status':
      return `Here is the latest position for case ${context.caseReference ?? 'CN-88421'}.`;
    case 'human_handoff':
      return 'I’ve asked a Camden housing officer to join the conversation. Your case details and evidence will be available to them, so you will not need to repeat everything.';
    case 'repair_type':
      return 'What type of repair do you need to report?';
    case 'repair_safety':
      return 'Before I book this, is there an immediate danger, such as exposed wiring, uncontrolled water, complete loss of heating for a vulnerable resident, or an insecure external door?';
    case 'repair_emergency':
      return 'I’ve marked this as an emergency repair. If there is fire, flooding you cannot contain, or exposed live electrics, move to safety and call the emergency services where appropriate.';
    case 'repair_details':
      return `Tell me a little more about the ${context.repairType?.toLowerCase() ?? 'repair'}, including where it is and when it started.`;
    case 'repair_appointment':
      return 'Choose an appointment for the repair visit.';
    case 'repair_complete':
      return `Your ${context.repairType?.toLowerCase() ?? 'repair'} visit is booked for ${context.appointmentSlot ?? 'the selected time'}.`;
    case 'case_lookup':
      return 'Enter the case reference and postcode so I can find the correct case.';
    case 'security':
      return 'Rent and tenancy information is sensitive, so I need one additional security check.';
    case 'payment':
      return 'Secure access is active for this session. Here is the rent currently due.';
    case 'account_menu':
      return context.paymentComplete ? 'Payment received. What would you like to do next?' : 'What account information would you like to view?';
    case 'balance':
      return 'Here is your current rent balance.';
    case 'payment_history':
      return 'Here are your most recent rent payments.';
    case 'tenancy':
      return 'Here is your current tenancy agreement and the key tenancy details.';
    case 'complete':
      return 'You’re all set. Is there anything else I can help with?';
  }
}

export function getStageActions(stage: DemoStage): ScenarioAction[] {
  switch (stage) {
    case 'welcome': return [
      { id: 'intent_repair', label: 'Report a repair' },
      { id: 'intent_damp', label: 'Report damp or mould' },
      { id: 'intent_case', label: 'Check a case' },
      { id: 'intent_rent', label: 'Pay rent' },
    ];
    case 'damp_safety': return [
      { id: 'health_emergency', label: 'Yes, urgent help is needed' },
      { id: 'health_worse', label: 'No, but symptoms are worse' },
      { id: 'health_none', label: 'No current symptoms' },
      { id: 'health_unsure', label: 'I’m not sure' },
    ];
    case 'health_emergency': return [
      { id: 'called_999', label: 'I’ve called 999' },
      { id: 'continue_report', label: 'Continue the housing report' },
      { id: 'talk_person', label: 'Speak to a person' },
    ];
    case 'health_uncertain': return [
      { id: 'open_111', label: 'Open NHS 111' },
      { id: 'continue_report', label: 'Continue the housing report' },
    ];
    case 'address_confirm': return [
      { id: 'address_yes', label: 'Yes, that’s the property' },
      { id: 'address_no', label: 'No, use a different address' },
      { id: 'address_other', label: 'I’m reporting for someone else' },
    ];
    case 'photo': return [
      { id: 'upload_photo', label: 'Upload a photo' },
      { id: 'skip_photo', label: 'Continue without a photo' },
    ];
    case 'damp_location': return [
      { id: 'location_bathroom', label: 'Bathroom only' },
      { id: 'location_two_rooms', label: 'Bathroom and bedroom' },
      { id: 'location_several', label: 'Several rooms' },
      { id: 'location_home', label: 'Throughout the home' },
      { id: 'location_unsure', label: 'Not sure' },
    ];
    case 'damp_extent': return [
      { id: 'extent_small', label: 'A few small patches' },
      { id: 'extent_a4', label: 'Larger than A4' },
      { id: 'extent_ceiling', label: 'Much of the ceiling' },
      { id: 'extent_whole', label: 'Almost the whole ceiling' },
      { id: 'extent_unsure', label: 'Hard to tell' },
    ];
    case 'damp_risk': return [
      { id: 'risk_leak', label: 'Water is leaking' },
      { id: 'risk_ceiling', label: 'Ceiling is damaged' },
      { id: 'risk_electrics', label: 'Near lights or electrics' },
      { id: 'risk_bathroom', label: 'Bathroom cannot be used safely' },
      { id: 'risk_none', label: 'None of these' },
    ];
    case 'damp_history': return [
      { id: 'history_returned', label: 'Yes, and it has returned' },
      { id: 'history_incomplete', label: 'Yes, but no work was completed' },
      { id: 'history_first', label: 'No, first report' },
      { id: 'history_unsure', label: 'I’m not sure' },
    ];
    case 'contact_preference': return [
      { id: 'contact_sms_chat', label: 'SMS and this chat' },
      { id: 'contact_sms', label: 'SMS only' },
      { id: 'contact_chat', label: 'This chat only' },
      { id: 'contact_phone', label: 'Phone call' },
      { id: 'contact_access', label: 'I have accessibility needs' },
    ];
    case 'case_created': return [{ id: 'continue_review', label: 'Continue to duty-manager review' }];
    case 'appointment_offer': return [
      { id: 'appointment_confirm', label: 'Confirm 3pm–5pm' },
      { id: 'appointment_other', label: 'Choose another time' },
      { id: 'appointment_access', label: 'I need help with access' },
    ];
    case 'appointment_options': return [
      { id: 'slot_today_morning', label: 'Today, 11am–1pm' },
      { id: 'slot_today_evening', label: 'Today, 5pm–7pm' },
      { id: 'slot_tomorrow', label: 'Tomorrow, 9am–11am' },
    ];
    case 'appointment_access': return [
      { id: 'access_knock', label: 'Knock and allow extra time' },
      { id: 'access_advocate', label: 'Contact my advocate first' },
      { id: 'access_human', label: 'Arrange this with a person' },
    ];
    case 'case_progress': return [
      { id: 'progress_pay', label: 'Pay this month’s rent' },
      { id: 'progress_track', label: 'Track my repair case' },
      { id: 'progress_human', label: 'Talk to a person' },
    ];
    case 'case_status': return [
      { id: 'status_back', label: 'Back to my case' },
      { id: 'status_add', label: 'Add more information' },
      { id: 'status_human', label: 'Speak to a person' },
    ];
    case 'human_handoff': return [
      { id: 'handoff_back', label: 'Return to my case' },
      { id: 'handoff_finish', label: 'Finish' },
    ];
    case 'repair_type': return [
      { id: 'repair_heating', label: 'Heating or hot water' },
      { id: 'repair_leak', label: 'Leak or plumbing' },
      { id: 'repair_electrical', label: 'Electrical' },
      { id: 'repair_door', label: 'Door or window' },
      { id: 'repair_other', label: 'Something else' },
    ];
    case 'repair_safety': return [
      { id: 'repair_danger', label: 'Yes, there is immediate danger' },
      { id: 'repair_vulnerable', label: 'No heating for a vulnerable person' },
      { id: 'repair_safe', label: 'No immediate danger' },
      { id: 'repair_unsure', label: 'I’m not sure' },
    ];
    case 'repair_emergency': return [
      { id: 'repair_continue', label: 'Continue booking the repair' },
      { id: 'repair_human', label: 'Speak to emergency repairs' },
    ];
    case 'repair_appointment': return [
      { id: 'repair_slot_one', label: 'Tomorrow, 8am–12pm' },
      { id: 'repair_slot_two', label: 'Tomorrow, 12pm–4pm' },
      { id: 'repair_slot_three', label: 'Friday, 8am–12pm' },
    ];
    case 'repair_complete': return [
      { id: 'repair_track', label: 'Track this repair' },
      { id: 'repair_pay', label: 'Pay rent' },
      { id: 'repair_human', label: 'Talk to a person' },
    ];
    case 'payment': return [{ id: 'pay_now', label: 'Pay £512.40 with GOV.UK Pay' }];
    case 'account_menu': return [
      { id: 'account_balance', label: 'View current rent balance' },
      { id: 'account_history', label: 'View payment history' },
      { id: 'account_tenancy', label: 'Download my tenancy agreement' },
      { id: 'account_repair', label: 'Return to my repair case' },
      { id: 'account_finish', label: 'Finish' },
    ];
    case 'balance':
    case 'payment_history':
    case 'tenancy': return [
      { id: 'account_back', label: 'Back to account options' },
      { id: 'account_finish', label: 'Finish' },
    ];
    case 'complete': return [
      { id: 'complete_case', label: 'Track my repair case' },
      { id: 'complete_human', label: 'Talk to a person' },
      { id: 'complete_done', label: 'No, that’s everything' },
    ];
    default: return [];
  }
}

function prompt(next: DemoStage, context: CamdenDemoContext, patch?: Partial<CamdenDemoContext>): string {
  return getStagePrompt(next, { ...context, ...patch });
}

export function resolveScenarioAction(
  stage: DemoStage,
  actionId: string,
  text: string,
  context: CamdenDemoContext,
): ScenarioTransition {
  const standard = (next: DemoStage, patch?: Partial<CamdenDemoContext>, labels?: string[], delayMs = 900): ScenarioTransition => ({
    next,
    context: patch,
    prompt: prompt(next, context, patch),
    processingLabels: labels,
    delayMs,
  });

  switch (stage) {
    case 'welcome':
      if (actionId === 'intent_damp') return standard('damp_safety', { intent: 'damp' }, ['Listening', 'Understanding', 'Checking immediate risk']);
      if (actionId === 'intent_repair') return standard('repair_type', { intent: 'repair' }, ['Understanding', 'Classifying the repair']);
      if (actionId === 'intent_case') return standard('case_lookup', { intent: 'case' }, ['Preparing secure case lookup']);
      return standard('security', { intent: 'rent' }, ['Preparing secure account access']);
    case 'damp_safety':
      if (actionId === 'health_emergency') return standard('health_emergency', { route: 'emergency' }, ['Recognising urgent risk'], 500);
      if (actionId === 'health_unsure') return standard('health_uncertain', { route: 'urgent' }, ['Checking health guidance'], 600);
      return standard('property_lookup', { route: actionId === 'health_worse' ? 'urgent' : context.route }, ['Recording health information', 'Preparing property lookup']);
    case 'health_emergency':
      if (actionId === 'talk_person') return standard('human_handoff', undefined, ['Alerting Camden', 'Finding an available officer']);
      return standard('property_lookup', undefined, ['Keeping the report open', 'Preparing property lookup']);
    case 'health_uncertain':
      return standard('property_lookup', undefined, ['Recording the advice', 'Preparing property lookup']);
    case 'property_lookup':
      return standard('address_confirm', undefined, ['Checking', 'Matching', 'Confirming the property']);
    case 'address_confirm':
      if (actionId === 'address_no') return standard('property_lookup', undefined, ['Clearing the previous match']);
      if (actionId === 'address_other') return standard('reporter_details', { reportingForSomeoneElse: true }, ['Protecting the resident record']);
      return standard(context.intent === 'repair' ? 'repair_details' : 'photo', undefined, ['Confirming the property']);
    case 'reporter_details':
      return standard(context.intent === 'repair' ? 'repair_details' : 'photo', undefined, ['Recording representative details']);
    case 'photo':
      return standard('damp_location', undefined, ['Continuing without a photograph']);
    case 'damp_location':
      return standard('damp_extent', undefined, ['Mapping affected rooms', 'Understanding the spread']);
    case 'damp_extent': {
      const urgent = ['extent_a4', 'extent_ceiling', 'extent_whole'].includes(actionId);
      return standard('damp_risk', urgent && context.route === 'standard' ? { route: 'urgent' } : undefined, ['Analysing the extent', 'Checking the hazard route']);
    }
    case 'damp_risk': {
      const emergency = ['risk_leak', 'risk_electrics', 'risk_bathroom'].includes(actionId);
      return standard('damp_history', emergency ? { route: 'emergency' } : undefined, ['Checking immediate property risks', 'Updating priority']);
    }
    case 'damp_history': {
      const urgent = ['history_returned', 'history_incomplete'].includes(actionId) && context.route === 'standard';
      return standard('contact_preference', urgent ? { route: 'urgent' } : undefined, ['Reviewing repair history', 'Preparing notification options']);
    }
    case 'contact_preference':
      if (actionId === 'contact_access') return standard('contact_accessibility', undefined, ['Preparing accessible contact options']);
      return standard('case_created', { caseReference: 'CN-88421', contactPreference: text }, ['Opening your case', 'Attaching evidence', 'Notifying the duty manager'], 1400);
    case 'contact_accessibility':
      return standard('case_created', { caseReference: 'CN-88421', contactPreference: text }, ['Saving the adjustment', 'Opening your case', 'Notifying the duty manager'], 1400);
    case 'case_created':
      return standard('appointment_offer', undefined, ['Reviewing the evidence', 'Applying policy', 'Checking availability'], 1600);
    case 'appointment_offer':
      if (actionId === 'appointment_other') return standard('appointment_options', undefined, ['Checking alternative appointments']);
      if (actionId === 'appointment_access') return standard('appointment_access', undefined, ['Preparing access support']);
      return standard('case_progress', { appointmentSlot: 'Today, 3pm–5pm', appointmentConfirmed: true }, ['Booking the inspector', 'Sending confirmation']);
    case 'appointment_options':
      return standard('case_progress', { appointmentSlot: text, appointmentConfirmed: true }, ['Reserving the appointment', 'Sending confirmation']);
    case 'appointment_access':
      if (actionId === 'access_human') return standard('human_handoff', undefined, ['Finding an available officer']);
      return standard('case_progress', { appointmentSlot: 'Today, 3pm–5pm', appointmentConfirmed: true }, ['Adding the access instruction', 'Booking the inspector']);
    case 'case_progress':
      if (actionId === 'progress_pay') return standard('security', { intent: 'rent' }, ['Preparing secure account access']);
      if (actionId === 'progress_human') return standard('human_handoff', undefined, ['Finding an available officer']);
      return standard('case_status', undefined, ['Retrieving the latest case activity']);
    case 'case_status':
      if (actionId === 'status_human') return standard('human_handoff', undefined, ['Finding an available officer']);
      if (actionId === 'status_add') return standard(context.intent === 'damp' ? 'photo' : 'repair_details', undefined, ['Preparing to add evidence']);
      return standard('case_progress');
    case 'human_handoff':
      return actionId === 'handoff_finish' ? standard('complete') : standard('case_progress');
    case 'repair_type': {
      const repairType = actionId === 'repair_heating' ? 'Heating or hot water' : actionId === 'repair_leak' ? 'Leak or plumbing' : actionId === 'repair_electrical' ? 'Electrical repair' : actionId === 'repair_door' ? 'Door or window repair' : 'General repair';
      return standard('repair_safety', { repairType }, ['Classifying the repair', 'Checking immediate risk']);
    }
    case 'repair_safety':
      if (['repair_danger', 'repair_vulnerable', 'repair_unsure'].includes(actionId)) return standard('repair_emergency', { route: 'emergency' }, ['Escalating the repair priority'], 650);
      return standard('property_lookup', undefined, ['Preparing property lookup']);
    case 'repair_emergency':
      if (actionId === 'repair_human') return standard('human_handoff', undefined, ['Connecting to emergency repairs']);
      return standard('property_lookup', undefined, ['Keeping the emergency repair open', 'Preparing property lookup']);
    case 'repair_details':
      return standard('repair_appointment', undefined, ['Understanding the repair', 'Checking operative availability']);
    case 'repair_appointment':
      return standard('repair_complete', { appointmentSlot: text, caseReference: context.caseReference ?? 'REP-27419' }, ['Booking the operative', 'Sending confirmation']);
    case 'repair_complete':
      if (actionId === 'repair_pay') return standard('security', { intent: 'rent' }, ['Preparing secure account access']);
      if (actionId === 'repair_human') return standard('human_handoff', undefined, ['Finding an available officer']);
      return standard('case_status', { caseReference: context.caseReference ?? 'REP-27419' }, ['Retrieving the repair timeline']);
    case 'case_lookup':
      return standard('case_status', { caseReference: text.split(',')[0]?.trim() || 'CN-88421' }, ['Checking the reference', 'Retrieving case activity']);
    case 'security':
      return standard('payment', { accountVerified: true }, ['Verifying securely', 'Retrieving the rent account']);
    case 'payment':
      return standard('account_menu', { paymentComplete: true }, ['Opening GOV.UK Pay', 'Confirming payment', 'Updating the rent account'], 1500);
    case 'account_menu':
      if (actionId === 'account_balance') return standard('balance', undefined, ['Retrieving the current balance']);
      if (actionId === 'account_history') return standard('payment_history', undefined, ['Retrieving payment history']);
      if (actionId === 'account_tenancy') return standard('tenancy', undefined, ['Retrieving the tenancy record']);
      if (actionId === 'account_repair') return standard('case_progress', undefined, ['Returning to the repair case']);
      return standard('complete');
    case 'balance':
    case 'payment_history':
    case 'tenancy':
      return actionId === 'account_finish' ? standard('complete') : standard('account_menu');
    case 'complete':
      if (actionId === 'complete_case') return standard('case_status', undefined, ['Retrieving the latest case activity']);
      if (actionId === 'complete_human') return standard('human_handoff', undefined, ['Finding an available officer']);
      return standard('complete', undefined, ['Closing the secure session'], 450);
    default:
      return standard(stage);
  }
}

export function inferActionId(stage: DemoStage, text: string): string | undefined {
  const value = text.toLowerCase();
  const includes = (...terms: string[]) => terms.some((term) => value.includes(term));

  switch (stage) {
    case 'welcome':
      if (includes('mould', 'mold', 'damp')) return 'intent_damp';
      if (includes('pay', 'rent')) return 'intent_rent';
      if (includes('case', 'status', 'track')) return 'intent_case';
      return 'intent_repair';
    case 'damp_safety':
      if (includes('severe', 'urgent', '999', 'struggling')) return 'health_emergency';
      if (includes('not sure', 'unsure')) return 'health_unsure';
      if (includes('worse', 'asthma')) return 'health_worse';
      return 'health_none';
    case 'address_confirm':
      if (includes('different', 'wrong', 'no')) return 'address_no';
      if (includes('someone else', 'mother', 'father', 'friend', 'neighbour')) return 'address_other';
      return 'address_yes';
    case 'damp_risk':
      if (includes('leak', 'water')) return 'risk_leak';
      if (includes('electric', 'light')) return 'risk_electrics';
      if (includes('unsafe', 'cannot use')) return 'risk_bathroom';
      if (includes('ceiling')) return 'risk_ceiling';
      return 'risk_none';
    case 'appointment_offer':
      if (includes('another', 'different', 'other time')) return 'appointment_other';
      if (includes('access', 'help')) return 'appointment_access';
      return 'appointment_confirm';
    case 'case_progress':
      if (includes('pay', 'rent')) return 'progress_pay';
      if (includes('person', 'human', 'officer')) return 'progress_human';
      return 'progress_track';
    case 'account_menu':
      if (includes('balance')) return 'account_balance';
      if (includes('history', 'payments')) return 'account_history';
      if (includes('tenancy', 'agreement')) return 'account_tenancy';
      if (includes('repair', 'case')) return 'account_repair';
      return 'account_finish';
    default:
      return getStageActions(stage)[0]?.id;
  }
}
