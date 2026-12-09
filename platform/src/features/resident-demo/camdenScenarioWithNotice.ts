import {
  getStageActions as getBaseStageActions,
  getStagePrompt as getBaseStagePrompt,
  inferActionId as inferBaseActionId,
  INITIAL_CAMDEN_CONTEXT as BASE_INITIAL_CONTEXT,
  resolveScenarioAction as resolveBaseScenarioAction,
  type CamdenDemoContext as BaseCamdenDemoContext,
  type DemoStage as BaseDemoStage,
  type HazardRoute,
  type ResidentIntent as BaseResidentIntent,
  type ScenarioAction,
  type ScenarioTransition as BaseScenarioTransition,
} from './camdenScenario';
import {
  getNoticeStageActions,
  getNoticeStagePrompt,
  inferNoticeActionId,
  INITIAL_NOTICE_CONTEXT,
  isNoticeStage,
  resolveNoticeAction,
  type NoticeContext,
  type NoticeStage,
} from './noticeScenario';
import type { ResidentDemoEffect } from './simulatedEffects';

export type ResidentIntent = Exclude<BaseResidentIntent, null> | 'notice' | null;
export type DemoStage = BaseDemoStage | NoticeStage;

export interface CamdenDemoContext extends Omit<BaseCamdenDemoContext, 'intent'>, NoticeContext {
  intent: ResidentIntent;
}

export interface ScenarioTransition extends Omit<BaseScenarioTransition, 'next' | 'context'> {
  next: DemoStage;
  context?: Partial<CamdenDemoContext>;
  effects?: ResidentDemoEffect[];
}

export type { HazardRoute, ScenarioAction };

export const INITIAL_CAMDEN_CONTEXT: CamdenDemoContext = {
  ...BASE_INITIAL_CONTEXT,
  ...INITIAL_NOTICE_CONTEXT,
  intent: null,
};

function baseContext(context: CamdenDemoContext): BaseCamdenDemoContext {
  return context as unknown as BaseCamdenDemoContext;
}

function withFallbackPrompt(result: ScenarioTransition, context: CamdenDemoContext): ScenarioTransition {
  if (result.prompt || isNoticeStage(result.next)) return result;
  return {
    ...result,
    prompt: getBaseStagePrompt(result.next as BaseDemoStage, baseContext({ ...context, ...result.context })),
  };
}

export function getStagePrompt(stage: DemoStage, context: CamdenDemoContext): string {
  if (stage === 'welcome') {
    return 'Hello, I’m the Camden Housing assistant. You can report a problem, give notice to end your tenancy, check an existing case, make a payment or securely view your tenancy. What can I help with today?';
  }
  if (stage === 'security' && context.intent === 'notice') {
    return 'Giving notice changes your tenancy, so I need one additional security check before I show the tenancy details or submit anything.';
  }
  if (isNoticeStage(stage)) return getNoticeStagePrompt(stage, context);
  return getBaseStagePrompt(stage as BaseDemoStage, baseContext(context));
}

export function getStageActions(stage: DemoStage, context: CamdenDemoContext): ScenarioAction[] {
  if (stage === 'welcome') {
    return [
      { id: 'intent_repair', label: 'Report a repair' },
      { id: 'intent_damp', label: 'Report damp or mould' },
      { id: 'intent_notice', label: 'Give notice to quit' },
      { id: 'intent_rent', label: 'Pay rent' },
    ];
  }
  if (isNoticeStage(stage)) return getNoticeStageActions(stage, context);
  return getBaseStageActions(stage as BaseDemoStage);
}

export function resolveScenarioAction(
  stage: DemoStage,
  actionId: string,
  text: string,
  context: CamdenDemoContext,
): ScenarioTransition {
  if (isNoticeStage(stage)) {
    return withFallbackPrompt(resolveNoticeAction(stage, actionId, text, context) as ScenarioTransition, context);
  }

  if (stage === 'welcome' && (actionId === 'intent_notice' || actionId === 'intent_notice_info')) {
    const patch: Partial<CamdenDemoContext> = {
      intent: 'notice',
      noticeExplanationShown: actionId === 'intent_notice_info',
    };
    const nextContext = { ...context, ...patch };
    return {
      next: 'notice_intro',
      context: patch,
      prompt: getNoticeStagePrompt('notice_intro', nextContext),
      processingLabels: actionId === 'intent_notice_info'
        ? ['Understanding your question', 'Preparing the move-out guidance']
        : ['Understanding', 'Preparing the notice process'],
      delayMs: 700,
    };
  }

  if (stage === 'property_lookup' && context.intent === 'notice') {
    const result = resolveBaseScenarioAction(
      stage,
      actionId,
      text,
      baseContext(context),
    ) as unknown as ScenarioTransition;
    return {
      ...result,
      effects: [{ type: 'hms.find_tenancy' }],
    };
  }

  if (stage === 'address_confirm' && context.intent === 'notice') {
    if (actionId === 'address_no') {
      return {
        next: 'property_lookup',
        prompt: getBaseStagePrompt('property_lookup', baseContext(context)),
        processingLabels: ['Clearing the previous match'],
      };
    }
    if (actionId === 'address_other') {
      const patch: Partial<CamdenDemoContext> = {
        representativeRoute: true,
        noticeReviewRequired: true,
        noticeReviewReason: 'Representative authority must be reviewed',
      };
      return {
        next: 'notice_representative_details',
        context: patch,
        prompt: getNoticeStagePrompt('notice_representative_details', { ...context, ...patch }),
        processingLabels: ['Protecting the tenant record'],
      };
    }
    return {
      next: 'security',
      prompt: getStagePrompt('security', context),
      processingLabels: ['Confirming the property', 'Preparing secure tenancy access'],
    };
  }

  if (stage === 'security' && context.intent === 'notice') {
    const patch: Partial<CamdenDemoContext> = { accountVerified: true };
    return {
      next: 'notice_tenancy_confirm',
      context: patch,
      prompt: getNoticeStagePrompt('notice_tenancy_confirm', { ...context, ...patch }),
      processingLabels: ['Verifying securely', 'Retrieving the tenancy summary'],
      delayMs: 1100,
      effects: [{ type: 'hms.get_tenancy_summary' }],
    };
  }

  if (stage === 'human_handoff' && context.intent === 'notice' && actionId === 'handoff_back') {
    const next: DemoStage = context.noticeSubmitted ? 'notice_progress' : 'notice_intro';
    return {
      next,
      prompt: getStagePrompt(next, context),
      processingLabels: ['Returning to your notice'],
    };
  }

  const result = resolveBaseScenarioAction(
    stage as BaseDemoStage,
    actionId,
    text,
    baseContext(context),
  ) as unknown as ScenarioTransition;
  return result;
}

export function inferActionId(stage: DemoStage, text: string, context: CamdenDemoContext): string | undefined {
  const value = text.toLowerCase();
  const includes = (...terms: string[]) => terms.some((term) => value.includes(term));

  if (stage === 'welcome') {
    const noticeLanguage = includes(
      'give notice',
      'notice to quit',
      'end my tenancy',
      'end the tenancy',
      'moving out',
      'move out',
      'leaving my council',
      'leave my flat',
      'hand my keys',
      'return my keys',
    );
    if (noticeLanguage) {
      return includes('how', 'what happens', 'explain', 'information') ? 'intent_notice_info' : 'intent_notice';
    }
    if (includes('mould', 'mold', 'damp')) return 'intent_damp';
    if (includes('pay', 'rent')) return 'intent_rent';
    if (includes('case', 'status', 'track')) return 'intent_case';
    return 'intent_repair';
  }

  if (isNoticeStage(stage)) return inferNoticeActionId(stage, text);
  return inferBaseActionId(stage as BaseDemoStage, text);
}
