export type ResidentDemoEffect =
  | { type: 'hms.find_tenancy' }
  | { type: 'hms.get_tenancy_summary' }
  | { type: 'hms.create_notice_to_quit'; noticeReference: string }
  | { type: 'hms.update_notice_to_quit'; noticeReference: string }
  | { type: 'hms.withdraw_notice_to_quit'; noticeReference: string }
  | { type: 'voids.create_case'; noticeReference: string; stage: 'coming_up' }
  | { type: 'voids.update_case'; noticeReference: string }
  | { type: 'scheduler.get_availability' }
  | { type: 'scheduler.reserve_inspection'; slot: string }
  | { type: 'scheduler.reschedule_inspection'; slot: string }
  | { type: 'notify.send_confirmation'; noticeReference: string }
  | { type: 'notify.schedule_reminder'; noticeReference: string; reminder: 'inspection' | 'key_return' }
  | { type: 'notify.send_update'; noticeReference: string };

export function simulatedEffectKey(effect: ResidentDemoEffect): string {
  switch (effect.type) {
    case 'hms.create_notice_to_quit':
    case 'hms.update_notice_to_quit':
    case 'hms.withdraw_notice_to_quit':
    case 'voids.update_case':
    case 'notify.send_confirmation':
    case 'notify.send_update':
      return `${effect.type}:${effect.noticeReference}`;
    case 'voids.create_case':
      return `${effect.type}:${effect.noticeReference}:${effect.stage}`;
    case 'scheduler.reserve_inspection':
    case 'scheduler.reschedule_inspection':
      return `${effect.type}:${effect.slot}`;
    case 'notify.schedule_reminder':
      return `${effect.type}:${effect.noticeReference}:${effect.reminder}`;
    default:
      return effect.type;
  }
}

export function takeUnseenEffects(
  effects: ResidentDemoEffect[] | undefined,
  seen: Set<string>,
): ResidentDemoEffect[] {
  if (!effects?.length) return [];

  return effects.filter((effect) => {
    const key = simulatedEffectKey(effect);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
