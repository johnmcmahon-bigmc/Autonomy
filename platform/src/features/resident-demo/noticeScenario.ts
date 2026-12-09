import type { ResidentDemoEffect } from './simulatedEffects';

export type NoticeStage =
  | 'notice_intro'
  | 'notice_tenancy_confirm'
  | 'notice_representative_details'
  | 'notice_exception_check'
  | 'notice_exception_review'
  | 'notice_dates'
  | 'notice_early_vacancy'
  | 'notice_access_authority'
  | 'notice_inspection_offer'
  | 'notice_inspection_options'
  | 'notice_inspection_access'
  | 'notice_key_return'
  | 'notice_forwarding'
  | 'notice_review'
  | 'notice_submitted'
  | 'notice_progress'
  | 'notice_action_required'
  | 'notice_withdraw_review'
  | 'notice_withdrawn';

export type NoticeStatus = 'draft' | 'submitted' | 'under_review' | 'accepted' | 'changed' | 'withdrawn';

export interface NoticeContext {
  noticeReference?: string;
  noticeSubmitted: boolean;
  noticeExplanationShown: boolean;
  noticeReceivedAt?: string;
  noticeStatus: NoticeStatus;
  tenancyType: string;
  jointTenancy: boolean;
  representativeRoute: boolean;
  representativeDetails?: string;
  plannedMoveOutDate?: string;
  proposedTenancyEndDate?: string;
  propertyVacantEarly?: boolean;
  earlyAccessConsent?: boolean;
  inspectionSlot?: string;
  inspectionConfirmed: boolean;
  inspectionAccessInstruction?: string;
  keyReturnMethod?: string;
  plannedKeyReturnDate?: string;
  missingKeys?: boolean;
  keyReturnReminder?: string;
  forwardingContact?: string;
  forwardingChannel?: string;
  belongingsRemaining?: boolean;
  meterReadingsPlanned?: boolean;
  noticeReviewRequired: boolean;
  noticeReviewReason?: string;
  noticeActionRequired: boolean;
  noticeChangedAt?: string;
}

export interface NoticeRuntimeContext extends NoticeContext {
  intent?: string | null;
}

export interface NoticeAction {
  id: string;
  label: string;
}

export interface NoticeTransition {
  next: NoticeStage | 'property_lookup' | 'human_handoff' | 'complete';
  prompt: string;
  context?: Partial<NoticeContext>;
  processingLabels?: string[];
  delayMs?: number;
  effects?: ResidentDemoEffect[];
}

export const INITIAL_NOTICE_CONTEXT: NoticeContext = {
  noticeSubmitted: false,
  noticeExplanationShown: false,
  noticeStatus: 'draft',
  tenancyType: 'Secure tenancy',
  jointTenancy: false,
  representativeRoute: false,
  inspectionConfirmed: false,
  noticeReviewRequired: false,
  noticeActionRequired: false,
};

export const DEFAULT_MOVE_OUT_DATE = '2026-08-23';
export const DEFAULT_TENANCY_END_DATE = '2026-08-30';
export const LATER_MOVE_OUT_DATE = '2026-08-30';
export const LATER_TENANCY_END_DATE = '2026-09-06';
export const DEFAULT_INSPECTION_SLOT = 'Tuesday 4 August 2026, 10am–12pm';
export const NOTICE_REFERENCE = 'NTQ-2026-1842';

export function formatUkDate(value?: string): string {
  if (!value) return 'Not yet provided';
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function isNoticeStage(stage: string): stage is NoticeStage {
  return stage.startsWith('notice_');
}

export function getNoticeStagePrompt(stage: NoticeStage, context: NoticeRuntimeContext): string {
  switch (stage) {
    case 'notice_intro':
      return context.noticeExplanationShown
        ? 'Nothing has been submitted. When you are ready, I can verify your tenancy and help you give notice.'
        : 'I can help you give notice, arrange the property inspection and plan how you will return the keys. Before submitting anything, I will show you the proposed tenancy end date and ask you to confirm it.';
    case 'notice_tenancy_confirm':
      return 'I have securely retrieved the tenancy. Check that this is the home and tenancy you want to end.';
    case 'notice_representative_details':
      return 'Please tell me your name and relationship to the tenant. A housing officer will review the request before any notice is recorded.';
    case 'notice_exception_check':
      return 'Before we calculate the dates, is this a straightforward move out, or are you transferring to another Camden home or unsure about ending the tenancy?';
    case 'notice_exception_review':
      return 'This situation needs a Camden housing officer to confirm the correct process. I have kept the tenancy details you already provided, so you will not need to repeat them.';
    case 'notice_dates':
      return context.noticeSubmitted
        ? 'Choose the revised move-out plan. The tenancy end date remains a separate, policy-controlled date.'
        : 'Camden’s procedure has calculated the earliest proposed tenancy end date. Your move-out date and tenancy end date are recorded separately.';
    case 'notice_early_vacancy':
      return 'Do you expect the property to be completely empty before the proposed tenancy end date?';
    case 'notice_access_authority':
      return 'Once the property is empty and all keys are returned, may Camden access it to inspect or begin work that is authorised by the tenancy procedure?';
    case 'notice_inspection_offer':
      return 'A pre-termination inspection helps Camden identify work and plan ahead before the property is empty. I found a recommended appointment.';
    case 'notice_inspection_options':
      return context.noticeSubmitted ? 'Choose a replacement inspection appointment.' : 'Choose another pre-termination inspection appointment.';
    case 'notice_inspection_access':
      return 'What access support or instruction should the surveyor have for the inspection?';
    case 'notice_key_return':
      return context.noticeSubmitted ? 'Update how and when you plan to return the keys.' : 'Plan how you expect to return the keys. This is not recorded as actual key receipt.';
    case 'notice_forwarding':
      return 'Provide the contact information Camden should use after you move out, plus any useful move-out details.';
    case 'notice_review':
      return 'Review the notice carefully. Nothing will be written to the housing system until you explicitly submit it.';
    case 'notice_submitted':
      return context.noticeReviewRequired
        ? `Your notice details have been recorded under reference ${context.noticeReference ?? NOTICE_REFERENCE} and sent for officer review.`
        : `Your notice has been recorded under reference ${context.noticeReference ?? NOTICE_REFERENCE}. Camden has started coordinating the inspection and move-out plan.`;
    case 'notice_progress':
      return context.noticeStatus === 'withdrawn'
        ? `Notice ${context.noticeReference ?? NOTICE_REFERENCE} is shown as withdrawn.`
        : `Here is the latest position for notice ${context.noticeReference ?? NOTICE_REFERENCE}. The same reference will be used for any changes.`;
    case 'notice_action_required':
      return 'The inspection workflow needs one more access instruction before it can continue. Your notice remains open and the same reference will be used.';
    case 'notice_withdraw_review':
      return 'Withdrawing or changing a notice can affect the tenancy end date and may require officer review. Confirm that you want Camden to review a withdrawal request.';
    case 'notice_withdrawn':
      return `The withdrawal request for ${context.noticeReference ?? NOTICE_REFERENCE} has been recorded. Camden will confirm the tenancy position through the same notice record.`;
  }
}

export function getNoticeStageActions(stage: NoticeStage, context: NoticeRuntimeContext): NoticeAction[] {
  switch (stage) {
    case 'notice_intro':
      return context.noticeExplanationShown
        ? [
            { id: 'notice_start', label: 'Start my notice' },
            { id: 'notice_officer', label: 'Speak to a housing officer' },
          ]
        : [
            { id: 'notice_start', label: 'Start my notice' },
            { id: 'notice_explain', label: 'Explain what happens' },
            { id: 'notice_officer', label: 'Speak to a housing officer' },
          ];
    case 'notice_tenancy_confirm':
      return [
        { id: 'notice_tenancy_yes', label: 'Yes, this is the tenancy' },
        { id: 'notice_joint', label: 'This is a joint tenancy' },
        { id: 'notice_representative', label: 'I am acting for someone else' },
        { id: 'notice_wrong_property', label: 'This is the wrong property' },
      ];
    case 'notice_exception_check':
      return [
        { id: 'notice_standard_move', label: 'I am moving out' },
        { id: 'notice_transfer', label: 'I am moving to another Camden home' },
        { id: 'notice_end_uncertain', label: 'I am not sure the tenancy should end' },
      ];
    case 'notice_exception_review':
      return [
        { id: 'notice_review_officer', label: 'Send this to a housing officer' },
        { id: 'notice_review_back', label: 'Go back' },
      ];
    case 'notice_dates':
      return [
        { id: 'notice_dates_use', label: context.noticeSubmitted ? 'Use the revised dates' : 'Use these dates' },
        { id: 'notice_dates_later', label: 'Choose a later move-out date' },
        { id: 'notice_dates_unsure', label: 'I am not sure when I can leave' },
      ];
    case 'notice_early_vacancy':
      return [
        { id: 'notice_vacant_early', label: 'Yes, I expect to leave earlier' },
        { id: 'notice_vacant_at_end', label: 'No, I will remain until the end date' },
        { id: 'notice_vacant_unsure', label: 'I am not sure' },
      ];
    case 'notice_access_authority':
      return [
        { id: 'notice_access_yes', label: 'Yes, after I return all keys' },
        { id: 'notice_access_no', label: 'No, do not access before the end date' },
        { id: 'notice_access_unsure', label: 'I need to discuss this' },
      ];
    case 'notice_inspection_offer':
      return [
        { id: 'notice_inspection_confirm', label: 'Confirm recommended slot' },
        { id: 'notice_inspection_other', label: 'Choose another time' },
        { id: 'notice_inspection_access', label: 'I need access support' },
        { id: 'notice_inspection_none', label: 'I cannot arrange an inspection yet' },
      ];
    case 'notice_inspection_options':
      return [
        { id: 'notice_slot_one', label: 'Thursday 6 August, 2pm–4pm' },
        { id: 'notice_slot_two', label: 'Monday 10 August, 9am–11am' },
        { id: 'notice_slot_three', label: 'Wednesday 12 August, 4pm–6pm' },
      ];
    case 'notice_inspection_access':
      return [
        { id: 'notice_access_knock', label: 'Knock and allow extra time' },
        { id: 'notice_access_call', label: 'Call me before arriving' },
        { id: 'notice_access_advocate', label: 'Contact my advocate first' },
        { id: 'notice_access_person', label: 'Arrange this with a person' },
      ];
    case 'notice_review':
      return [
        { id: 'notice_submit', label: 'Submit my notice' },
        { id: 'notice_change_dates', label: 'Change the dates' },
        { id: 'notice_change_inspection', label: 'Change inspection' },
        { id: 'notice_change_keys', label: 'Change key-return plan' },
        { id: 'notice_officer', label: 'Speak to an officer' },
      ];
    case 'notice_submitted':
      return [
        { id: 'notice_continue_progress', label: 'View progress' },
        { id: 'notice_change_inspection', label: 'Change inspection' },
        { id: 'notice_update_move', label: 'Update move-out details' },
      ];
    case 'notice_progress':
      return [
        { id: 'notice_view', label: 'View my notice' },
        { id: 'notice_change_inspection', label: 'Change my inspection' },
        { id: 'notice_update_move', label: 'Update move-out details' },
        { id: 'notice_change_keys', label: 'Change key-return plan' },
        { id: 'notice_simulate_action', label: 'Show an action-needed update' },
        { id: 'notice_withdraw', label: 'Withdraw or change my notice' },
        { id: 'notice_officer', label: 'Speak to a housing officer' },
        { id: 'notice_services', label: 'Return to housing services' },
      ];
    case 'notice_action_required':
      return [
        { id: 'notice_action_call', label: 'Call me before the inspection' },
        { id: 'notice_action_keysafe', label: 'Use the agreed key-safe details' },
        { id: 'notice_action_person', label: 'Arrange this with a person' },
      ];
    case 'notice_withdraw_review':
      return [
        { id: 'notice_withdraw_confirm', label: 'Request withdrawal' },
        { id: 'notice_withdraw_back', label: 'Keep my notice' },
      ];
    case 'notice_withdrawn':
      return [
        { id: 'notice_withdraw_view', label: 'View the updated timeline' },
        { id: 'notice_officer', label: 'Speak to a housing officer' },
        { id: 'notice_services', label: 'Return to housing services' },
      ];
    default:
      return [];
  }
}

function transition(
  next: NoticeTransition['next'],
  context: NoticeRuntimeContext,
  patch?: Partial<NoticeContext>,
  processingLabels?: string[],
  delayMs = 900,
  effects?: ResidentDemoEffect[],
): NoticeTransition {
  const nextContext = { ...context, ...patch };
  const prompt = isNoticeStage(next) ? getNoticeStagePrompt(next, nextContext) : '';
  return { next, context: patch, prompt, processingLabels, delayMs, effects };
}

function updateEffects(context: NoticeRuntimeContext): ResidentDemoEffect[] {
  if (!context.noticeReference) return [];
  return [
    { type: 'hms.update_notice_to_quit', noticeReference: context.noticeReference },
    { type: 'voids.update_case', noticeReference: context.noticeReference },
    { type: 'notify.send_update', noticeReference: context.noticeReference },
  ];
}

export function resolveNoticeAction(
  stage: NoticeStage,
  actionId: string,
  text: string,
  context: NoticeRuntimeContext,
): NoticeTransition {
  switch (stage) {
    case 'notice_intro':
      if (actionId === 'notice_explain') {
        return transition('notice_intro', context, { noticeExplanationShown: true }, ['Explaining the process'], 500);
      }
      if (actionId === 'notice_officer') return transition('human_handoff', context, undefined, ['Finding a housing officer']);
      return transition('property_lookup', context, undefined, ['Preparing secure tenancy lookup']);

    case 'notice_tenancy_confirm':
      if (actionId === 'notice_wrong_property') return transition('property_lookup', context, undefined, ['Clearing the previous match']);
      if (actionId === 'notice_representative') {
        return transition('notice_representative_details', context, { representativeRoute: true, noticeReviewRequired: true, noticeReviewReason: 'Representative authority must be reviewed' }, ['Protecting the tenant record']);
      }
      if (actionId === 'notice_joint') {
        return transition('notice_dates', context, { jointTenancy: true, tenancyType: 'Joint secure tenancy', noticeReviewRequired: true, noticeReviewReason: 'Joint tenancy notice requires policy-controlled review' }, ['Recording joint tenancy', 'Applying the review route']);
      }
      return transition('notice_exception_check', context, { jointTenancy: false, tenancyType: 'Secure tenancy' }, ['Confirming the tenancy']);

    case 'notice_representative_details':
      return transition('notice_exception_review', context, { representativeDetails: text, representativeRoute: true, noticeReviewRequired: true, noticeReviewReason: 'Representative authority must be reviewed' }, ['Recording representative details', 'Preparing officer handoff']);

    case 'notice_exception_check':
      if (actionId === 'notice_transfer') {
        return transition('notice_exception_review', context, { noticeReviewRequired: true, noticeReviewReason: 'A Camden transfer may follow a different tenancy process' }, ['Checking the transfer route']);
      }
      if (actionId === 'notice_end_uncertain') {
        return transition('notice_exception_review', context, { noticeReviewRequired: true, noticeReviewReason: 'The resident is uncertain whether the tenancy should end' }, ['Preparing a policy review']);
      }
      return transition('notice_dates', context, undefined, ['Retrieving the notice rule', 'Calculating the earliest valid date']);

    case 'notice_exception_review':
      if (actionId === 'notice_review_back') return transition('notice_tenancy_confirm', context, undefined, ['Returning to the tenancy']);
      return transition('human_handoff', context, undefined, ['Sending the gathered details', 'Finding a housing officer']);

    case 'notice_dates': {
      if (actionId === 'notice_dates_unsure') {
        return transition('notice_exception_review', context, { noticeReviewRequired: true, noticeReviewReason: 'Move-out and tenancy end dates need officer clarification' }, ['Preparing date clarification']);
      }
      const patch = actionId === 'notice_dates_later'
        ? { plannedMoveOutDate: LATER_MOVE_OUT_DATE, proposedTenancyEndDate: LATER_TENANCY_END_DATE }
        : { plannedMoveOutDate: DEFAULT_MOVE_OUT_DATE, proposedTenancyEndDate: DEFAULT_TENANCY_END_DATE };
      if (context.noticeSubmitted) {
        return transition('notice_progress', context, { ...patch, noticeStatus: 'changed', noticeChangedAt: new Date().toISOString() }, ['Updating your notice', 'Refreshing the void plan', 'Sending confirmation'], 1200, updateEffects(context));
      }
      return transition('notice_early_vacancy', context, patch, ['Recording the two dates separately']);
    }

    case 'notice_early_vacancy':
      if (actionId === 'notice_vacant_early') return transition('notice_access_authority', context, { propertyVacantEarly: true }, ['Recording the planned vacancy date']);
      if (actionId === 'notice_vacant_unsure') return transition('notice_access_authority', context, { propertyVacantEarly: undefined }, ['Keeping vacancy status separate']);
      return transition('notice_inspection_offer', context, { propertyVacantEarly: false, earlyAccessConsent: false }, ['Preparing inspection options', 'Checking availability'], 1100, [{ type: 'scheduler.get_availability' }]);

    case 'notice_access_authority': {
      const patch = actionId === 'notice_access_yes'
        ? { earlyAccessConsent: true }
        : actionId === 'notice_access_no'
          ? { earlyAccessConsent: false }
          : { earlyAccessConsent: undefined, noticeReviewRequired: true, noticeReviewReason: context.noticeReviewReason ?? 'Early access authority needs clarification' };
      return transition('notice_inspection_offer', context, patch, ['Recording access authority separately', 'Checking inspection availability'], 1100, [{ type: 'scheduler.get_availability' }]);
    }

    case 'notice_inspection_offer':
      if (actionId === 'notice_inspection_other') return transition('notice_inspection_options', context, undefined, ['Checking alternative appointments']);
      if (actionId === 'notice_inspection_access') return transition('notice_inspection_access', context, undefined, ['Preparing access support']);
      if (actionId === 'notice_inspection_none') return transition('notice_key_return', context, { inspectionConfirmed: false, inspectionSlot: undefined, noticeReviewRequired: context.noticeReviewRequired, noticeReviewReason: context.noticeReviewReason }, ['Recording that the inspection is not yet arranged']);
      return transition('notice_key_return', context, { inspectionConfirmed: true, inspectionSlot: DEFAULT_INSPECTION_SLOT }, ['Reserving the inspection', 'Sending appointment confirmation'], 1100, [{ type: 'scheduler.reserve_inspection', slot: DEFAULT_INSPECTION_SLOT }]);

    case 'notice_inspection_options': {
      const slot = actionId === 'notice_slot_one'
        ? 'Thursday 6 August 2026, 2pm–4pm'
        : actionId === 'notice_slot_two'
          ? 'Monday 10 August 2026, 9am–11am'
          : 'Wednesday 12 August 2026, 4pm–6pm';
      if (context.noticeSubmitted) {
        return transition('notice_progress', context, { inspectionConfirmed: true, inspectionSlot: slot, noticeStatus: 'changed', noticeChangedAt: new Date().toISOString() }, ['Rescheduling the inspection', 'Updating the void plan', 'Sending confirmation'], 1200, [
          { type: 'scheduler.reschedule_inspection', slot },
          ...updateEffects(context),
        ]);
      }
      return transition('notice_key_return', context, { inspectionConfirmed: true, inspectionSlot: slot }, ['Reserving the inspection', 'Sending appointment confirmation'], 1000, [{ type: 'scheduler.reserve_inspection', slot }]);
    }

    case 'notice_inspection_access':
      if (actionId === 'notice_access_person') return transition('human_handoff', context, undefined, ['Finding a housing officer']);
      {
        const instruction = actionId === 'notice_access_knock'
          ? 'Knock and allow extra time'
          : actionId === 'notice_access_advocate'
            ? 'Contact my advocate first'
            : 'Call me before arriving';
        if (context.noticeSubmitted) {
          return transition('notice_progress', context, { inspectionAccessInstruction: instruction, noticeActionRequired: false, noticeStatus: 'changed' }, ['Adding the access instruction', 'Resuming the inspection workflow'], 1100, updateEffects(context));
        }
        return transition('notice_key_return', context, { inspectionAccessInstruction: instruction, inspectionConfirmed: true, inspectionSlot: DEFAULT_INSPECTION_SLOT }, ['Adding the access instruction', 'Reserving the inspection'], 1000, [{ type: 'scheduler.reserve_inspection', slot: DEFAULT_INSPECTION_SLOT }]);
      }

    case 'notice_key_return':
      if (context.noticeSubmitted) {
        return transition('notice_progress', context, { noticeStatus: 'changed', noticeChangedAt: new Date().toISOString() }, ['Updating the key-return plan', 'Refreshing reminders'], 1100, updateEffects(context));
      }
      return transition('notice_forwarding', context, undefined, ['Saving the planned key-return arrangement']);

    case 'notice_forwarding':
      return transition('notice_review', context, undefined, ['Preparing your notice summary']);

    case 'notice_review':
      if (actionId === 'notice_change_dates') return transition('notice_dates', context, undefined, ['Returning to the date plan']);
      if (actionId === 'notice_change_inspection') return transition('notice_inspection_options', context, undefined, ['Checking appointments']);
      if (actionId === 'notice_change_keys') return transition('notice_key_return', context, undefined, ['Opening the key-return plan']);
      if (actionId === 'notice_officer') return transition('human_handoff', context, undefined, ['Finding a housing officer']);
      if (context.noticeSubmitted) return transition('notice_submitted', context, undefined, ['Retrieving the existing notice']);
      {
        const reference = context.noticeReference ?? NOTICE_REFERENCE;
        const effects: ResidentDemoEffect[] = [
          { type: 'hms.create_notice_to_quit', noticeReference: reference },
          { type: 'voids.create_case', noticeReference: reference, stage: 'coming_up' },
          { type: 'notify.send_confirmation', noticeReference: reference },
          { type: 'notify.schedule_reminder', noticeReference: reference, reminder: 'key_return' },
        ];
        if (context.inspectionConfirmed && context.inspectionSlot) {
          effects.push({ type: 'scheduler.reserve_inspection', slot: context.inspectionSlot });
          effects.push({ type: 'notify.schedule_reminder', noticeReference: reference, reminder: 'inspection' });
        }
        return transition('notice_submitted', context, {
          noticeReference: reference,
          noticeSubmitted: true,
          noticeReceivedAt: new Date().toISOString(),
          noticeStatus: context.noticeReviewRequired ? 'under_review' : 'submitted',
        }, ['Confirming your tenancy', 'Recording your notice', 'Creating the property plan', 'Booking the inspection', 'Sending your confirmation'], 2200, effects);
      }

    case 'notice_submitted':
      if (actionId === 'notice_change_inspection') return transition('notice_inspection_options', context, undefined, ['Checking appointments']);
      if (actionId === 'notice_update_move') return transition('notice_dates', context, undefined, ['Opening your move-out plan']);
      return transition('notice_progress', context, undefined, ['Retrieving the latest notice events']);

    case 'notice_progress':
      if (actionId === 'notice_view') return transition('notice_submitted', context, undefined, ['Retrieving your notice']);
      if (actionId === 'notice_change_inspection') return transition('notice_inspection_options', context, undefined, ['Checking appointments']);
      if (actionId === 'notice_update_move') return transition('notice_dates', context, undefined, ['Opening your move-out plan']);
      if (actionId === 'notice_change_keys') return transition('notice_key_return', context, undefined, ['Opening the key-return plan']);
      if (actionId === 'notice_simulate_action') return transition('notice_action_required', context, { noticeActionRequired: true }, ['Receiving an update from the inspection workflow']);
      if (actionId === 'notice_withdraw') return transition('notice_withdraw_review', context, undefined, ['Preparing the withdrawal information']);
      if (actionId === 'notice_officer') return transition('human_handoff', context, undefined, ['Finding a housing officer']);
      return transition('complete', context, undefined, ['Returning to housing services']);

    case 'notice_action_required':
      if (actionId === 'notice_action_person') return transition('human_handoff', context, undefined, ['Finding a housing officer']);
      return transition('notice_progress', context, {
        inspectionAccessInstruction: actionId === 'notice_action_keysafe' ? 'Use the agreed key-safe details' : 'Call me before the inspection',
        noticeActionRequired: false,
      }, ['Recording the access instruction', 'Resuming the same workflow'], 1200, updateEffects(context));

    case 'notice_withdraw_review':
      if (actionId === 'notice_withdraw_back') return transition('notice_progress', context, undefined, ['Keeping the notice open']);
      if (!context.noticeReference) return transition('notice_progress', context, undefined, ['Retrieving the notice']);
      return transition('notice_withdrawn', context, { noticeStatus: 'withdrawn', noticeChangedAt: new Date().toISOString() }, ['Recording the withdrawal request', 'Updating the property plan', 'Sending confirmation'], 1500, [
        { type: 'hms.withdraw_notice_to_quit', noticeReference: context.noticeReference },
        { type: 'voids.update_case', noticeReference: context.noticeReference },
        { type: 'notify.send_update', noticeReference: context.noticeReference },
      ]);

    case 'notice_withdrawn':
      if (actionId === 'notice_withdraw_view') return transition('notice_progress', context, undefined, ['Retrieving the updated timeline']);
      if (actionId === 'notice_officer') return transition('human_handoff', context, undefined, ['Finding a housing officer']);
      return transition('complete', context, undefined, ['Returning to housing services']);
  }
}

export function inferNoticeActionId(stage: NoticeStage, text: string): string | undefined {
  const value = text.toLowerCase();
  const includes = (...terms: string[]) => terms.some((term) => value.includes(term));

  switch (stage) {
    case 'notice_intro':
      if (includes('explain', 'what happens', 'information')) return 'notice_explain';
      if (includes('person', 'officer', 'human')) return 'notice_officer';
      return 'notice_start';
    case 'notice_tenancy_confirm':
      if (includes('joint')) return 'notice_joint';
      if (includes('someone else', 'representative', 'for my')) return 'notice_representative';
      if (includes('wrong', 'different', 'no')) return 'notice_wrong_property';
      return 'notice_tenancy_yes';
    case 'notice_exception_check':
      if (includes('transfer', 'another camden', 'new camden')) return 'notice_transfer';
      if (includes('not sure', 'uncertain', 'dispute')) return 'notice_end_uncertain';
      return 'notice_standard_move';
    case 'notice_dates':
      if (includes('later')) return 'notice_dates_later';
      if (includes('not sure', 'uncertain')) return 'notice_dates_unsure';
      return 'notice_dates_use';
    case 'notice_early_vacancy':
      if (includes('not sure', 'unsure')) return 'notice_vacant_unsure';
      if (includes('no', 'remain', 'until')) return 'notice_vacant_at_end';
      return 'notice_vacant_early';
    case 'notice_access_authority':
      if (includes('not sure', 'discuss')) return 'notice_access_unsure';
      if (includes('no', 'do not')) return 'notice_access_no';
      return 'notice_access_yes';
    case 'notice_inspection_offer':
      if (includes('another', 'different', 'other time')) return 'notice_inspection_other';
      if (includes('access', 'support', 'help')) return 'notice_inspection_access';
      if (includes('cannot', "can't", 'not yet')) return 'notice_inspection_none';
      return 'notice_inspection_confirm';
    case 'notice_review':
      if (includes('date')) return 'notice_change_dates';
      if (includes('inspection')) return 'notice_change_inspection';
      if (includes('key')) return 'notice_change_keys';
      if (includes('officer', 'person', 'human')) return 'notice_officer';
      return 'notice_submit';
    case 'notice_progress':
      if (includes('withdraw', 'cancel', 'changed my mind')) return 'notice_withdraw';
      if (includes('inspection')) return 'notice_change_inspection';
      if (includes('move', 'date')) return 'notice_update_move';
      if (includes('key')) return 'notice_change_keys';
      if (includes('officer', 'person', 'human')) return 'notice_officer';
      return 'notice_view';
    default:
      return getNoticeStageActions(stage, contextForInference)[0]?.id;
  }
}

const contextForInference: NoticeRuntimeContext = {
  ...INITIAL_NOTICE_CONTEXT,
  intent: 'notice',
};
