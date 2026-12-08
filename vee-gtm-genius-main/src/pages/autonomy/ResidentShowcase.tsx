import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building, Calendar, Check, Clock, FileText, Flag, MapPin, Paperclip, Phone,
} from '@/components/icons/ds';
import {
  ResidentSurface,
  MessageBubble,
  ThreadRow,
  QuickReplies,
  DayDivider,
  AgentCard,
  CardHeader,
  ChecklistCard,
  OfficerCard,
  ProgressTimeline,
  ServiceCard,
  DocumentCard,
  PrimaryButton,
  InfoRow,
  StepList,
  SuccessCard,
  PaymentCard,
  GovUkPayButton,
  PaymentReceiptCard,
  PaymentHistoryList,
  RentBalanceCard,
  TenancyDetailsCard,
  ResidentActivityIndicator,
  CamdenMark,
  civicTheme,
  type Attachment,
  type QuickReply,
} from '@/components/resident';
import {
  getStageActions,
  getStagePrompt,
  inferActionId,
  INITIAL_CAMDEN_CONTEXT,
  resolveScenarioAction,
  type CamdenDemoContext,
  type DemoStage,
  type ScenarioAction,
} from '@/features/resident-demo/camdenScenarioWithNotice';
import {
  DEFAULT_INSPECTION_SLOT,
  DEFAULT_MOVE_OUT_DATE,
  DEFAULT_TENANCY_END_DATE,
  formatUkDate,
} from '@/features/resident-demo/noticeScenario';
import {
  takeUnseenEffects,
  type ResidentDemoEffect,
} from '@/features/resident-demo/simulatedEffects';

type Turn = {
  id: string;
  side: 'user' | 'agent';
  text: string;
  time?: string;
  attachments?: Attachment[];
};

const now = () => new Date().toISOString();
const delay = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
const DEFAULT_PROCESSING = ['Thinking', 'Analysing', 'Understanding'];

function actionIcon(actionId: string) {
  if (actionId.includes('damp') || actionId.includes('risk') || actionId.includes('health')) return <Flag className="h-4 w-4" />;
  if (actionId.includes('repair')) return <Building className="h-4 w-4" />;
  if (actionId.includes('notice') || actionId.includes('tenancy') || actionId.includes('case') || actionId.includes('status')) return <FileText className="h-4 w-4" />;
  if (actionId.includes('rent') || actionId.includes('pay') || actionId.includes('slot') || actionId.includes('appointment') || actionId.includes('date')) return <Calendar className="h-4 w-4" />;
  if (actionId.includes('person') || actionId.includes('human') || actionId.includes('officer') || actionId.includes('999') || actionId.includes('111')) return <Phone className="h-4 w-4" />;
  if (actionId.includes('upload')) return <Paperclip className="h-4 w-4" />;
  return <Check className="h-4 w-4" />;
}

function userFacingAction(action: ScenarioAction): string {
  const overrides: Record<string, string> = {
    intent_damp: 'There’s black mould spreading across my bathroom ceiling and my son has asthma.',
    intent_repair: 'I need to report a repair.',
    intent_case: 'I want to check an existing case.',
    intent_rent: 'I’d like to pay my rent.',
    intent_notice: 'I want to give notice and end my tenancy.',
    notice_submit: 'I confirm the information is correct and I want Camden to process this notice.',
    notice_simulate_action: 'Show me how the service asks for missing information.',
    continue_review: 'Continue to the duty-manager review.',
    pay_now: 'Pay £512.40 with GOV.UK Pay.',
  };
  return overrides[action.id] ?? action.label;
}

function inputClass() {
  return 'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-600 disabled:opacity-60';
}

function PropertyLookupCard({ onSubmit, disabled }: { onSubmit: (summary: string) => void; disabled: boolean }) {
  const [number, setNumber] = useState('12');
  const [postcode, setPostcode] = useState('NW1 8XT');
  const [surname, setSurname] = useState('Doe');
  return (
    <AgentCard>
      <CardHeader title="Find your property" />
      <p className="text-[13px] leading-relaxed text-slate-600">Enter the house or flat number, postcode and surname. These details are used only to locate the Camden housing record.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="text-xs font-semibold text-slate-700">House or flat number
          <input disabled={disabled} value={number} onChange={(e) => setNumber(e.target.value)} className={inputClass()} />
        </label>
        <label className="text-xs font-semibold text-slate-700">Postcode
          <input disabled={disabled} value={postcode} onChange={(e) => setPostcode(e.target.value)} className={`${inputClass()} uppercase`} />
        </label>
        <label className="text-xs font-semibold text-slate-700">Surname
          <input disabled={disabled} value={surname} onChange={(e) => setSurname(e.target.value)} className={inputClass()} />
        </label>
      </div>
      <div className="mt-4"><PrimaryButton disabled={disabled} onClick={() => onSubmit(`${number}, ${postcode}, ${surname}`)}>Find my property</PrimaryButton></div>
    </AgentCard>
  );
}

function ReporterDetailsCard({ onSubmit, disabled, notice = false }: { onSubmit: (summary: string) => void; disabled: boolean; notice?: boolean }) {
  const [name, setName] = useState('Alex Morgan');
  const [relationship, setRelationship] = useState('Family member');
  return (
    <AgentCard>
      <CardHeader title={notice ? 'Who is asking to end the tenancy?' : 'Who is making the report?'} />
      {notice && <p className="mb-4 text-[13px] leading-relaxed text-slate-600">A representative cannot automatically submit a Notice to Quit. Camden will review the authority to act before changing the tenancy.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-700">Your name
          <input disabled={disabled} value={name} onChange={(e) => setName(e.target.value)} className={inputClass()} />
        </label>
        <label className="text-xs font-semibold text-slate-700">Relationship to the resident
          <input disabled={disabled} value={relationship} onChange={(e) => setRelationship(e.target.value)} className={inputClass()} />
        </label>
      </div>
      <div className="mt-4"><PrimaryButton disabled={disabled} onClick={() => onSubmit(`${name}, ${relationship}`)}>Continue</PrimaryButton></div>
    </AgentCard>
  );
}

function CaseLookupCard({ onSubmit, disabled }: { onSubmit: (summary: string) => void; disabled: boolean }) {
  const [reference, setReference] = useState('CN-88421');
  const [postcode, setPostcode] = useState('NW1 8XT');
  return (
    <AgentCard>
      <CardHeader title="Find your case" />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-700">Case reference
          <input disabled={disabled} value={reference} onChange={(e) => setReference(e.target.value)} className={`${inputClass()} uppercase`} />
        </label>
        <label className="text-xs font-semibold text-slate-700">Postcode
          <input disabled={disabled} value={postcode} onChange={(e) => setPostcode(e.target.value)} className={`${inputClass()} uppercase`} />
        </label>
      </div>
      <div className="mt-4"><PrimaryButton disabled={disabled} onClick={() => onSubmit(`${reference}, ${postcode}`)}>Check case</PrimaryButton></div>
    </AgentCard>
  );
}

function SecurityCard({ onSubmit, disabled }: { onSubmit: () => void; disabled: boolean }) {
  const [digits, setDigits] = useState('4019');
  const [dob, setDob] = useState('');
  const ready = digits.length === 4 || Boolean(dob);
  return (
    <AgentCard>
      <CardHeader title="Secure account access" />
      <p className="text-[13px] leading-relaxed text-slate-600">Provide either the last four digits of your rent account or your date of birth.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-700">Last four digits
          <input disabled={disabled} maxLength={4} value={digits} onChange={(e) => setDigits(e.target.value.replace(/\D/g, ''))} className={inputClass()} />
        </label>
        <label className="text-xs font-semibold text-slate-700">Date of birth
          <input disabled={disabled} type="date" value={dob} onChange={(e) => setDob(e.target.value)} className={inputClass()} />
        </label>
      </div>
      <p className="mt-3 text-[12px] text-slate-500">Camden’s housing system verifies this securely. The values are not copied into the conversation transcript.</p>
      <div className="mt-4"><PrimaryButton disabled={disabled || !ready} onClick={onSubmit}>Continue securely</PrimaryButton></div>
    </AgentCard>
  );
}

function PhotoUploadCard({ onUpload, disabled }: { onUpload: (file: File) => void; disabled: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <AgentCard>
      <CardHeader title="Add a photograph" />
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onUpload(file);
          event.currentTarget.value = '';
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          const file = event.dataTransfer.files?.[0];
          if (file?.type.startsWith('image/')) onUpload(file);
        }}
        className="flex w-full flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-300 bg-emerald-50/60 px-5 py-8 text-center transition-colors hover:bg-emerald-50 disabled:opacity-50"
      >
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-emerald-700 shadow-sm"><Paperclip className="h-5 w-5" /></span>
        <span className="mt-3 text-sm font-bold text-slate-900">Choose a photo or drop it here</span>
        <span className="mt-1 text-xs text-slate-500">JPG, PNG or HEIC. The preview remains in this browser session.</span>
      </button>
    </AgentCard>
  );
}

function KeyReturnPlanCard({
  context,
  disabled,
  onSubmit,
}: {
  context: CamdenDemoContext;
  disabled: boolean;
  onSubmit: (summary: string, patch: Partial<CamdenDemoContext>) => void;
}) {
  const [method, setMethod] = useState(context.keyReturnMethod ?? 'Camden housing office');
  const [date, setDate] = useState(context.plannedKeyReturnDate ?? context.plannedMoveOutDate ?? DEFAULT_MOVE_OUT_DATE);
  const [missingKeys, setMissingKeys] = useState(context.missingKeys ?? false);
  const [reminder, setReminder] = useState(context.keyReturnReminder ?? 'SMS and secure chat');
  return (
    <AgentCard>
      <CardHeader title="Plan your key return" status="Planned, not received" tone="info" />
      <p className="text-[13px] leading-relaxed text-slate-600">This records the intended arrangement. Camden records actual key receipt later through the operational system. Returning keys does not by itself confirm that the tenancy has ended.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-700">Return method
          <select disabled={disabled} value={method} onChange={(e) => setMethod(e.target.value)} className={inputClass()}>
            <option>Camden housing office</option>
            <option>Booked handover appointment</option>
            <option>Managed key collection</option>
            <option>I need help arranging this</option>
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-700">Planned return date
          <input disabled={disabled} type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass()} />
        </label>
        <label className="text-xs font-semibold text-slate-700">Reminder method
          <select disabled={disabled} value={reminder} onChange={(e) => setReminder(e.target.value)} className={inputClass()}>
            <option>SMS and secure chat</option>
            <option>SMS only</option>
            <option>Secure chat only</option>
            <option>Phone call</option>
          </select>
        </label>
        <label className="flex items-center gap-2 self-end rounded-xl border border-slate-200 px-3 py-3 text-sm text-slate-700">
          <input disabled={disabled} type="checkbox" checked={missingKeys} onChange={(e) => setMissingKeys(e.target.checked)} />
          Some keys are missing
        </label>
      </div>
      <div className="mt-4"><PrimaryButton disabled={disabled || !date} onClick={() => onSubmit(
        `${method} on ${formatUkDate(date)}${missingKeys ? '; some keys are missing' : '; all keys expected'}`,
        { keyReturnMethod: method, plannedKeyReturnDate: date, missingKeys, keyReturnReminder: reminder },
      )}>Save key-return plan</PrimaryButton></div>
    </AgentCard>
  );
}

function ForwardingDetailsCard({
  context,
  disabled,
  onSubmit,
}: {
  context: CamdenDemoContext;
  disabled: boolean;
  onSubmit: (summary: string, patch: Partial<CamdenDemoContext>) => void;
}) {
  const [contact, setContact] = useState(context.forwardingContact ?? 'alex.morgan@example.com');
  const [channel, setChannel] = useState(context.forwardingChannel ?? 'Email and SMS');
  const [belongings, setBelongings] = useState(context.belongingsRemaining ?? false);
  const [meterReadings, setMeterReadings] = useState(context.meterReadingsPlanned ?? true);
  return (
    <AgentCard>
      <CardHeader title="After you move out" />
      <p className="text-[13px] leading-relaxed text-slate-600">Camden will use these details for notice, inspection and key-return updates. A reason for leaving is optional and is not required in this demonstration.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-700">Forwarding contact
          <input disabled={disabled} value={contact} onChange={(e) => setContact(e.target.value)} className={inputClass()} />
        </label>
        <label className="text-xs font-semibold text-slate-700">Preferred channel
          <select disabled={disabled} value={channel} onChange={(e) => setChannel(e.target.value)} className={inputClass()}>
            <option>Email and SMS</option>
            <option>SMS only</option>
            <option>Email only</option>
            <option>Phone call</option>
          </select>
        </label>
        <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-3 text-sm text-slate-700">
          <input disabled={disabled} type="checkbox" checked={belongings} onChange={(e) => setBelongings(e.target.checked)} />
          Belongings or waste may remain
        </label>
        <label className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-3 text-sm text-slate-700">
          <input disabled={disabled} type="checkbox" checked={meterReadings} onChange={(e) => setMeterReadings(e.target.checked)} />
          I plan to provide meter readings
        </label>
      </div>
      <div className="mt-4"><PrimaryButton disabled={disabled || !contact.trim()} onClick={() => onSubmit(
        `${channel} updates to ${contact}`,
        { forwardingContact: contact.trim(), forwardingChannel: channel, belongingsRemaining: belongings, meterReadingsPlanned: meterReadings },
      )}>Continue to review</PrimaryButton></div>
    </AgentCard>
  );
}

function NoticeDatePlanCard({ context }: { context: CamdenDemoContext }) {
  const moveOut = context.plannedMoveOutDate ?? DEFAULT_MOVE_OUT_DATE;
  const tenancyEnd = context.proposedTenancyEndDate ?? DEFAULT_TENANCY_END_DATE;
  return (
    <AgentCard>
      <CardHeader title="Your proposed dates" status={context.noticeReviewRequired ? 'Review may be required' : 'Policy checked'} tone={context.noticeReviewRequired ? 'warning' : 'success'} />
      <div className="space-y-4">
        <InfoRow icon={<Calendar className="h-4 w-4" />} label="You plan to move out" detail={formatUkDate(moveOut)} />
        <InfoRow icon={<Clock className="h-4 w-4" />} label="Proposed tenancy end" detail={formatUkDate(tenancyEnd)} />
        <InfoRow icon={<FileText className="h-4 w-4" />} label="Rent remains due until" detail={formatUkDate(tenancyEnd)} />
      </div>
      <p className="mt-4 rounded-xl bg-slate-50 px-3 py-3 text-[12px] leading-relaxed text-slate-600">Moving out, returning keys and ending the legal tenancy are separate events. Camden will keep the authoritative tenancy status in the housing management system.</p>
    </AgentCard>
  );
}

function NoticeSummaryCard({ context, title = 'Notice summary' }: { context: CamdenDemoContext; title?: string }) {
  return (
    <AgentCard>
      <CardHeader
        title={title}
        status={context.noticeReviewRequired ? 'Officer review' : context.noticeSubmitted ? 'Recorded' : 'Ready to submit'}
        tone={context.noticeReviewRequired ? 'warning' : 'success'}
      />
      <div className="space-y-4">
        <InfoRow icon={<MapPin className="h-4 w-4" />} label="12 Rowan House" detail="Camden Town, NW1 8XT" />
        <InfoRow icon={<FileText className="h-4 w-4" />} label={context.tenancyType} detail="Tenancy started 12 March 2022" />
        <InfoRow icon={<Calendar className="h-4 w-4" />} label="Expected move-out" detail={formatUkDate(context.plannedMoveOutDate)} />
        <InfoRow icon={<Clock className="h-4 w-4" />} label="Proposed tenancy end" detail={formatUkDate(context.proposedTenancyEndDate)} />
        <InfoRow
          icon={<Building className="h-4 w-4" />}
          label="Early access"
          detail={context.propertyVacantEarly
            ? context.earlyAccessConsent === true
              ? 'Allowed after the property is vacant and all keys are returned, subject to the authorised procedure'
              : context.earlyAccessConsent === false
                ? 'Not authorised before the tenancy end date'
                : 'Needs clarification'
            : 'Not expected; resident plans to remain until the end date'}
        />
        <InfoRow icon={<Calendar className="h-4 w-4" />} label="Pre-termination inspection" detail={context.inspectionConfirmed ? context.inspectionSlot : 'Not yet arranged'} />
        <InfoRow icon={<FileText className="h-4 w-4" />} label="Planned key return" detail={`${context.keyReturnMethod ?? 'Not yet provided'} · ${formatUkDate(context.plannedKeyReturnDate)}`} />
        <InfoRow icon={<Phone className="h-4 w-4" />} label="Contact after move-out" detail={`${context.forwardingChannel ?? 'Not yet provided'}${context.forwardingContact ? ` · ${context.forwardingContact}` : ''}`} />
        {context.noticeReviewRequired && <InfoRow icon={<Flag className="h-4 w-4" />} label="Review reason" detail={context.noticeReviewReason ?? 'A housing officer will confirm the route'} />}
      </div>
      {!context.noticeSubmitted && <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-[13px] font-medium leading-relaxed text-slate-800">I confirm that the information shown is correct and I want Camden to process this notice.</p>}
    </AgentCard>
  );
}

function ActionTray({
  actions,
  onAction,
  onUpload,
  disabled,
}: {
  actions: ScenarioAction[];
  onAction: (action: ScenarioAction) => void;
  onUpload: () => void;
  disabled: boolean;
}) {
  const replies: QuickReply[] = actions.map((action) => ({ label: action.label, icon: actionIcon(action.id) }));
  return (
    <QuickReplies
      layout="tray"
      replies={replies}
      onSelect={(label) => {
        if (disabled) return;
        const action = actions.find((candidate) => candidate.label === label);
        if (!action) return;
        if (action.id === 'upload_photo') onUpload();
        else onAction(action);
      }}
    />
  );
}

export default function ResidentShowcase() {
  const [stage, setStage] = useState<DemoStage>('welcome');
  const [context, setContext] = useState<CamdenDemoContext>(INITIAL_CAMDEN_CONTEXT);
  const [turns, setTurns] = useState<Turn[]>([
    { id: 'welcome', side: 'agent', text: getStagePrompt('welcome', INITIAL_CAMDEN_CONTEXT), time: now() },
  ]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [processingLabels, setProcessingLabels] = useState<string[]>(DEFAULT_PROCESSING);
  const [effectHistory, setEffectHistory] = useState<ResidentDemoEffect[]>([]);
  const trayUploadRef = useRef<HTMLInputElement>(null);
  const previewUrlsRef = useRef<string[]>([]);
  const transitionLockRef = useRef(false);
  const seenEffectsRef = useRef(new Set<string>());

  const actions = useMemo(() => getStageActions(stage, context), [stage, context]);

  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const appendTurn = (turn: Omit<Turn, 'id'>) => {
    setTurns((current) => [...current, { ...turn, id: crypto.randomUUID() }]);
  };

  const transition = async (
    text: string,
    actionId?: string,
    inputContext?: Partial<CamdenDemoContext>,
  ) => {
    const clean = text.trim();
    if (!clean || sending || transitionLockRef.current) return;
    transitionLockRef.current = true;
    appendTurn({ side: 'user', text: clean, time: now() });
    setDraft('');

    const workingContext = { ...context, ...inputContext };
    const resolvedAction = actionId ?? inferActionId(stage, clean, workingContext) ?? 'typed';
    const result = resolveScenarioAction(stage, resolvedAction, clean, workingContext);
    setProcessingLabels(result.processingLabels ?? DEFAULT_PROCESSING);
    setSending(true);

    try {
      await delay(result.delayMs ?? 900);
      const nextContext = { ...workingContext, ...result.context };
      const unseenEffects = takeUnseenEffects(result.effects, seenEffectsRef.current);
      if (unseenEffects.length) setEffectHistory((current) => [...current, ...unseenEffects]);
      setContext(nextContext);
      setStage(result.next);
      appendTurn({ side: 'agent', text: result.prompt || getStagePrompt(result.next, nextContext), time: now() });
    } finally {
      setSending(false);
      transitionLockRef.current = false;
    }
  };

  const handleAction = (action: ScenarioAction) => {
    if (action.id === 'open_111') window.open('https://111.nhs.uk/', '_blank', 'noopener,noreferrer');
    transition(userFacingAction(action), action.id);
  };

  const handleFile = async (file: File) => {
    if (sending || transitionLockRef.current) return;
    const previewUrl = URL.createObjectURL(file);
    previewUrlsRef.current.push(previewUrl);
    appendTurn({
      side: 'user',
      text: 'Here you go.',
      time: now(),
      attachments: [{ label: file.name, kind: 'photo', previewUrl, meta: `${Math.max(1, Math.round(file.size / 1024))} KB` }],
    });
    setDraft('');

    if (stage !== 'photo') {
      setSending(true);
      setProcessingLabels(['Uploading', 'Checking the file', 'Adding it to your case']);
      await delay(900);
      appendTurn({ side: 'agent', text: 'Thanks. I’ve added that photograph to the current conversation and case evidence.', time: now() });
      setSending(false);
      return;
    }

    setSending(true);
    setProcessingLabels(['Uploading', 'Analysing the photograph', 'Understanding the affected area']);
    await delay(1250);
    const nextContext = { ...context, photoName: file.name };
    setContext(nextContext);
    setStage('damp_location');
    appendTurn({ side: 'agent', text: getStagePrompt('damp_location', nextContext), time: now() });
    setSending(false);
  };

  const restart = () => {
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrlsRef.current = [];
    transitionLockRef.current = false;
    seenEffectsRef.current.clear();
    setEffectHistory([]);
    setStage('welcome');
    setContext(INITIAL_CAMDEN_CONTEXT);
    setTurns([{ id: crypto.randomUUID(), side: 'agent', text: getStagePrompt('welcome', INITIAL_CAMDEN_CONTEXT), time: now() }]);
    setDraft('');
    setSending(false);
    setProcessingLabels(DEFAULT_PROCESSING);
  };

  const currentPanel = (() => {
    if (sending) return null;
    switch (stage) {
      case 'notice_intro':
        return (
          <AgentCard>
            <CardHeader title="Ending your tenancy" status="Nothing submitted" tone="info" />
            <StepList steps={[
              { title: 'Verify your tenancy', detail: 'Camden checks that you are authorised to change the tenancy.' },
              { title: 'Confirm the dates', detail: 'Your move-out date and legal tenancy end date are shown separately.' },
              { title: 'Plan ahead', detail: 'Arrange an inspection, access and how you expect to return the keys.' },
              { title: 'Review and submit once', detail: 'The same information creates the housing-system notice and property preparation plan.' },
            ]} />
          </AgentCard>
        );
      case 'property_lookup':
        return <PropertyLookupCard disabled={sending} onSubmit={(value) => transition(value, 'property_lookup_submitted')} />;
      case 'address_confirm':
        return (
          <AgentCard>
            <CardHeader title="Property match" status="Matched" tone="success" />
            <InfoRow icon={<MapPin className="h-4 w-4" />} label="12 Rowan House" detail="Camden Town, NW1 8XT" />
          </AgentCard>
        );
      case 'security':
        return <SecurityCard disabled={sending} onSubmit={() => transition('Security details provided.', 'security_submitted')} />;
      case 'notice_tenancy_confirm':
        return (
          <AgentCard>
            <CardHeader title="Tenancy found" status="Securely verified" tone="success" />
            <div className="space-y-4">
              <InfoRow icon={<MapPin className="h-4 w-4" />} label="12 Rowan House" detail="Camden Town, NW1 8XT" />
              <InfoRow icon={<FileText className="h-4 w-4" />} label="Secure tenancy" detail="Started 12 March 2022 · weekly rent" />
              <InfoRow icon={<Check className="h-4 w-4" />} label="Named tenant" detail="Alex Doe · sole-tenant demo route" />
            </div>
            <p className="mt-4 text-[12px] leading-relaxed text-slate-500">Final dates and obligations are checked against Camden’s published tenancy procedure before submission.</p>
          </AgentCard>
        );
      case 'notice_representative_details':
        return <ReporterDetailsCard notice disabled={sending} onSubmit={(value) => transition(value, 'notice_representative_submitted', { representativeDetails: value })} />;
      case 'notice_exception_check':
        return (
          <AgentCard>
            <CardHeader title="Confirm the type of move" />
            <p className="text-sm leading-relaxed text-slate-600">Camden has retrieved the tenancy details. Choose the option that describes the move so the correct policy route is used.</p>
          </AgentCard>
        );
      case 'notice_exception_review':
        return (
          <AgentCard>
            <CardHeader title="Officer review required" status="Not automatically submitted" tone="warning" />
            <InfoRow icon={<Flag className="h-4 w-4" />} label="Reason" detail={context.noticeReviewReason ?? 'The tenancy route needs clarification'} />
            <p className="mt-4 text-[13px] leading-relaxed text-slate-600">The assistant does not make a legal decision about joint tenancies, transfers, representatives or disputed dates.</p>
          </AgentCard>
        );
      case 'notice_dates':
        return <NoticeDatePlanCard context={context} />;
      case 'notice_early_vacancy':
        return (
          <AgentCard>
            <CardHeader title="When the property will be empty" />
            <p className="text-sm leading-relaxed text-slate-600">Vacancy is recorded separately from the planned move-out date, key return and legal tenancy end.</p>
          </AgentCard>
        );
      case 'notice_access_authority':
        return (
          <AgentCard>
            <CardHeader title="Access after you leave" status="Separate consent" tone="info" />
            <p className="text-sm leading-relaxed text-slate-600">Returning the keys and allowing access may help Camden inspect or begin authorised work earlier. It does not itself end the tenancy or authorise every category of work.</p>
          </AgentCard>
        );
      case 'notice_inspection_offer':
        return (
          <AgentCard>
            <CardHeader title="Pre-termination inspection" status="Recommended" tone="success" />
            <div className="space-y-4">
              <InfoRow icon={<Calendar className="h-4 w-4" />} label={DEFAULT_INSPECTION_SLOT} detail="Void surveyor · approximately 60 minutes" />
              <InfoRow icon={<Building className="h-4 w-4" />} label="Plan before the property is empty" detail="Condition, likely work, possible recharges and compliance planning" />
            </div>
          </AgentCard>
        );
      case 'notice_inspection_options':
        return <AgentCard><CardHeader title="Alternative inspection appointments" /><p className="text-sm text-slate-600">Available appointments are pinned to the action tray below.</p></AgentCard>;
      case 'notice_inspection_access':
        return <AgentCard><CardHeader title="Inspection access support" /><p className="text-sm text-slate-600">The instruction will be attached to the appointment and shown to the surveyor before the visit.</p></AgentCard>;
      case 'notice_key_return':
        return <KeyReturnPlanCard context={context} disabled={sending} onSubmit={(summary, patch) => transition(summary, 'notice_key_return_submitted', patch)} />;
      case 'notice_forwarding':
        return <ForwardingDetailsCard context={context} disabled={sending} onSubmit={(summary, patch) => transition(summary, 'notice_forwarding_submitted', patch)} />;
      case 'notice_review':
        return <NoticeSummaryCard context={context} />;
      case 'notice_submitted':
        return (
          <>
            <SuccessCard
              title={context.noticeReviewRequired ? 'Notice details sent for review' : 'Notice recorded'}
              subtitle={`${context.noticeReference} · proposed tenancy end ${formatUkDate(context.proposedTenancyEndDate)}`}
            />
            <NoticeSummaryCard context={context} title="Your recorded notice" />
            <ChecklistCard title="Coordinated automatically" items={[
              'Notice recorded in the Housing Management System',
              'Property case created in Made Tech Voids: Coming Up',
              context.inspectionConfirmed ? 'Inspection appointment confirmed' : 'Inspection remains to be arranged',
              'Notice and key-return reminders scheduled',
            ]} />
            <AgentCard>
              <CardHeader title="What happens next" status="Same reference" tone="info" />
              <p className="text-[13px] leading-relaxed text-slate-600">Camden will use system events to update the property plan. You can return here to change an appointment, update move-out arrangements or respond to a request for more information.</p>
              <p className="mt-3 text-[12px] text-slate-500">Simulated connector effects completed: {effectHistory.length}</p>
            </AgentCard>
          </>
        );
      case 'notice_progress': {
        const withdrawn = context.noticeStatus === 'withdrawn';
        return (
          <>
            <AgentCard>
              <CardHeader title={`Notice ${context.noticeReference}`} status={withdrawn ? 'Withdrawal requested' : context.noticeActionRequired ? 'Action needed' : 'On track'} tone={withdrawn || context.noticeActionRequired ? 'warning' : 'success'} />
              <ProgressTimeline steps={[
                { label: 'Notice received', detail: context.noticeReceivedAt ? new Date(context.noticeReceivedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'Recorded', state: 'done' },
                { label: 'Pre-termination inspection', detail: context.inspectionConfirmed ? context.inspectionSlot : 'Not yet arranged', state: context.inspectionConfirmed ? 'current' : 'pending' },
                { label: 'Move-out and keys', detail: `${formatUkDate(context.plannedMoveOutDate)} · actual key receipt comes from Camden`, state: 'pending' },
                { label: 'Tenancy closure', detail: `Proposed ${formatUkDate(context.proposedTenancyEndDate)} · confirmed by the HMS`, state: 'pending' },
                { label: 'Final confirmation', detail: withdrawn ? 'Withdrawal is being reviewed' : 'Sent after the authoritative tenancy event', state: 'pending' },
              ]} />
            </AgentCard>
            <AgentCard>
              <CardHeader title="Your current plan" />
              <div className="space-y-4">
                <InfoRow icon={<Calendar className="h-4 w-4" />} label="Move-out" detail={formatUkDate(context.plannedMoveOutDate)} />
                <InfoRow icon={<FileText className="h-4 w-4" />} label="Key return" detail={`${context.keyReturnMethod ?? 'Not arranged'} · ${formatUkDate(context.plannedKeyReturnDate)}`} />
                <InfoRow icon={<Phone className="h-4 w-4" />} label="Updates" detail={context.forwardingChannel ?? context.keyReturnReminder ?? 'Secure chat'} />
              </div>
            </AgentCard>
          </>
        );
      }
      case 'notice_action_required':
        return (
          <AgentCard>
            <CardHeader title="Action needed" status="Workflow waiting" tone="warning" />
            <p className="text-sm leading-relaxed text-slate-700">The surveyor needs to know how to gain access if nobody answers. Choose an instruction below. The response will resume the existing workflow under reference {context.noticeReference}.</p>
          </AgentCard>
        );
      case 'notice_withdraw_review':
        return (
          <AgentCard>
            <CardHeader title="Review a withdrawal request" status="Notice remains open" tone="warning" />
            <p className="text-sm leading-relaxed text-slate-700">Camden must confirm the tenancy position before treating the notice as withdrawn. This action updates {context.noticeReference}; it does not create another notice.</p>
          </AgentCard>
        );
      case 'notice_withdrawn':
        return <SuccessCard title="Withdrawal request recorded" subtitle={`${context.noticeReference} remains the single reference for Camden’s confirmation.`} />;
      case 'health_emergency':
      case 'health_uncertain':
        return (
          <AgentCard>
            <CardHeader title="Health support" />
            <ServiceCard name="NHS 111" tags="Health advice when it is not a 999 emergency" logoSrc="/brands/nhs-logo.svg" actionLabel="Open" onView={() => window.open('https://111.nhs.uk/', '_blank', 'noopener,noreferrer')} />
          </AgentCard>
        );
      case 'reporter_details':
        return <ReporterDetailsCard disabled={sending} onSubmit={(value) => transition(value, 'reporter_submitted')} />;
      case 'photo':
        return <PhotoUploadCard disabled={sending} onUpload={handleFile} />;
      case 'case_created':
        return (
          <>
            <AgentCard>
              <CardHeader title="Repair case opened" tone={context.route === 'emergency' ? 'warning' : 'success'} status={context.route === 'emergency' ? 'Emergency route review' : 'Duty-manager review'} />
              <div className="space-y-4">
                <InfoRow icon={<FileText className="h-4 w-4" />} label={`Reference ${context.caseReference ?? 'CN-88421'}`} detail="Damp and mould · 12 Rowan House, Camden Town" />
                <InfoRow icon={<Flag className="h-4 w-4" />} label={`Priority: ${context.route}`} detail="Priority reflects the health, extent, history and property-risk answers" />
                <InfoRow icon={<Clock className="h-4 w-4" />} label="Next update due within 2 hours" detail={`Updates by ${context.contactPreference ?? 'secure chat'}`} />
              </div>
            </AgentCard>
            <ChecklistCard title="Evidence recorded" items={[
              'Awareness time recorded',
              context.photoName ? 'Photograph attached' : 'No photograph supplied',
              'Health information recorded',
              'Affected rooms and extent recorded',
              'Previous repair history recorded',
              'Duty manager alerted',
            ]} />
          </>
        );
      case 'appointment_offer':
        return (
          <>
            <OfficerCard name="Priya Shah" role="Duty Repairs Manager" online badge="Verified Camden officer" note={`I reviewed the report${context.photoName ? ' and photograph' : ''}. The ${context.route} route is appropriate based on the evidence provided.`} />
            <AgentCard>
              <CardHeader title={context.route === 'emergency' ? 'Emergency action confirmed' : 'Inspection available'} tone={context.route === 'emergency' ? 'warning' : 'success'} status={context.route === 'emergency' ? '24-hour route' : 'Available today'} />
              <InfoRow icon={<Clock className="h-4 w-4" />} label="Inspection: Today, 3pm–5pm" detail={context.route === 'emergency' ? 'Immediate safety assessment and make-safe action if required' : 'Survey and diagnosis visit'} />
            </AgentCard>
          </>
        );
      case 'appointment_options':
        return <AgentCard><CardHeader title="Alternative appointments" /><p className="text-sm text-slate-600">The available times are pinned to the bottom of the screen.</p></AgentCard>;
      case 'appointment_access':
        return <AgentCard><CardHeader title="Access support" /><p className="text-sm text-slate-600">The access instruction will be shown to the inspector before the visit.</p></AgentCard>;
      case 'case_progress':
        return (
          <>
            {context.appointmentConfirmed && <SuccessCard title="Inspection confirmed" subtitle={`${context.appointmentSlot}. An SMS reminder will be sent before the visit.`} />}
            <AgentCard>
              <CardHeader title="Your case timeline" tone="info" status="On track" />
              <ProgressTimeline steps={[
                { label: 'Report received', detail: 'Today, 09:03', state: 'done' },
                { label: 'Inspection', detail: context.appointmentSlot ?? 'Being arranged', state: context.appointmentConfirmed ? 'current' : 'pending' },
                { label: 'Treatment works', detail: 'Within the applicable legal period', state: 'pending' },
                { label: 'Resolved and signed off', state: 'pending' },
              ]} />
            </AgentCard>
            <AgentCard>
              <CardHeader title="Documents for your case" />
              <div className="space-y-2">
                <DocumentCard name="Awaab’s Law — your rights.pdf" meta="PDF · 1.2 MB" onDownload={() => undefined} />
                <DocumentCard name="Inspection appointment.ics" meta="Calendar · 1 KB" onDownload={() => undefined} />
              </div>
            </AgentCard>
          </>
        );
      case 'case_status':
        return (
          <AgentCard>
            <CardHeader title={`Case ${context.caseReference ?? 'CN-88421'}`} tone="info" status="On track" />
            <ProgressTimeline steps={[
              { label: 'Report received', detail: 'Today, 09:03', state: 'done' },
              { label: context.intent === 'repair' ? 'Repair visit' : 'Inspection', detail: context.appointmentSlot ?? 'Duty-manager review underway', state: 'current' },
              { label: 'Work completed', detail: 'Pending visit outcome', state: 'pending' },
              { label: 'Resident confirmation and sign-off', state: 'pending' },
            ]} />
          </AgentCard>
        );
      case 'human_handoff':
        return <OfficerCard name="Camden Housing Team" role={context.intent === 'notice' ? 'Tenancy and move-out support' : 'Resident support'} online badge="Handoff requested" note="The officer receives the conversation summary, reference and gathered information before joining, so you will not need to repeat everything." />;
      case 'repair_emergency':
        return (
          <AgentCard>
            <CardHeader title="Emergency repair route" tone="warning" status="Urgent" />
            <div className="space-y-4">
              <InfoRow icon={<Flag className="h-4 w-4" />} label="Immediate danger recorded" detail="The repair has been escalated for emergency handling" />
              <InfoRow icon={<Phone className="h-4 w-4" />} label="Emergency repairs available" detail="Choose Speak to emergency repairs below for a human handoff" />
            </div>
          </AgentCard>
        );
      case 'repair_complete':
        return <SuccessCard title="Repair appointment confirmed" subtitle={`${context.repairType ?? 'Repair'} · ${context.appointmentSlot ?? 'Selected appointment'}`} />;
      case 'case_lookup':
        return <CaseLookupCard disabled={sending} onSubmit={(value) => transition(value, 'case_lookup_submitted')} />;
      case 'payment':
        return (
          <PaymentCard
            title="Rent due — July 2026"
            amount="£512.40"
            caption="Due 28 July 2026"
            status="Due soon"
            statusTone="warning"
            lines={[{ label: 'Weekly rent', value: '£118.00' }, { label: 'Service charge', value: '£10.60' }, { label: 'Weeks in period', value: '4' }]}
            action={<GovUkPayButton amount="£512.40" onPay={() => transition('Pay £512.40 with GOV.UK Pay.', 'pay_now')} />}
          />
        );
      case 'account_menu':
        return context.paymentComplete ? (
          <>
            <PaymentReceiptCard amount="£512.40" reference="PAY-99213" paidAt="21 Jul 2026, 9:11am" />
            <PaymentHistoryList records={[{ date: 'June 2026', amount: '£512.40' }, { date: 'May 2026', amount: '£512.40' }, { date: 'April 2026', amount: '£512.40' }]} />
          </>
        ) : null;
      case 'balance':
        return <RentBalanceCard balance="£32.48" dueDate="1 Aug 2026" upToDate history={[385, 300, 250, 210, 150, 96, 32]} />;
      case 'payment_history':
        return <PaymentHistoryList records={[{ date: '21 Jul 2026', amount: '£512.40' }, { date: '23 Jun 2026', amount: '£512.40' }, { date: '25 May 2026', amount: '£498.20' }]} />;
      case 'tenancy':
        return <TenancyDetailsCard intro="Here is your current tenancy agreement." documentName="Tenancy_Agreement.pdf" documentMeta="PDF · 1.2 MB" rows={[{ label: 'Tenancy start date', value: '12 Mar 2022' }, { label: 'Tenancy type', value: 'Secure tenancy' }, { label: 'Property', value: '12 Rowan House, NW1 8XT' }]} />;
      case 'complete':
        return <SuccessCard title={context.intent === 'notice' ? 'Housing services ready' : 'Secure session complete'} subtitle={context.intent === 'notice' ? 'Your notice state and changes have been saved under one reference.' : 'Your case and account updates have been saved.'} />;
      default:
        return null;
    }
  })();

  return (
    <>
      <input
        ref={trayUploadRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) handleFile(file);
          event.currentTarget.value = '';
        }}
      />
      <ResidentSurface
        serviceName="Housing"
        caseReference={context.noticeReference ?? context.caseReference}
        online
        theme={civicTheme}
        onRestart={restart}

        actions={actions.length > 0 ? <ActionTray actions={actions} onAction={handleAction} onUpload={() => trayUploadRef.current?.click()} disabled={sending} /> : undefined}
        composerValue={draft}
        onComposerChange={setDraft}
        onSend={() => transition(draft)}
        onAttach={handleFile}
        composerDisabled={sending}
        autoScrollKey={`${turns.length}-${sending}-${stage}`}
      >
        <DayDivider label="Today" />
        {turns.map((turn) => (
          <MessageBubble
            key={turn.id}
            side={turn.side}
            time={turn.time}
            read={turn.side === 'user'}
            attachments={turn.attachments}
            avatar={turn.side === 'agent' ? <CamdenMark size={32} /> : undefined}
          >
            {turn.text}
          </MessageBubble>
        ))}
        {sending && <ThreadRow side="agent" avatar={<CamdenMark size={32} />}><ResidentActivityIndicator labels={processingLabels} /></ThreadRow>}
        {currentPanel}
      </ResidentSurface>
    </>
  );
}
