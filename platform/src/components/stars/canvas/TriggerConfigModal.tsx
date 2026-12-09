import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { Pencil, Plus, Info, Check, Search, ChevronDown, Copy, X, AlertCircle } from "@/components/icons/ds";
import { Loader2, CalendarCheck2, RefreshCcw, Wifi, FileJson } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { CustomBoltIcon, CustomCalendarIcon, WebhookIcon, CustomSparklesIcon } from './icons/FlowIcons';
import { getNodeLogo } from '@/lib/integrationIcons';
import { useCrmSchema, type CrmProperty } from '@/hooks/useCrmSchema';
import { supabase } from '@/integrations/supabase/client';
import { SelectedCornerBadge } from './SelectedCornerBadge';

// ─────────────────────────────────────────────────────────────────────────────
// Shared design primitives
// ─────────────────────────────────────────────────────────────────────────────

function MetaLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
      {children}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

type TriggerKind = 'system_change' | 'schedule' | 'webhook' | 'twilio';

export type FieldPropertyType = 'string' | 'number' | 'enumeration' | 'date' | 'datetime' | 'bool' | string;

interface Condition {
  label: string;              // human-readable display label
  fieldName: string;          // internal API name (for payload)
  propertyType: FieldPropertyType;
  options: string[];          // valid enum values (labels) for enumeration fields
  op: string;
  value: string | null;
  value2?: string | null;     // for 'is between'
}

interface SystemChangeConfig {
  system: string;
  objectType: string;
  field: string;              // human-readable label
  fieldName: string;          // internal API name
  fieldType: FieldPropertyType;
  fieldOptions: string[];     // valid labels for enumeration fields
  from: string;               // 'Any' default, editable
  changesTo: string;
  conditions: Condition[];
}

interface ScheduleConfig {
  frequency: string;
  day: string;
  time: string;
  timezone: string;
  nextRunLabel: string;
}

interface WebhookConfig {
  sourceName: string;
  endpointUrl: string;
}

type CompiledConfig =
  | { kind: 'system_change'; data: SystemChangeConfig }
  | { kind: 'schedule'; data: ScheduleConfig }
  | { kind: 'webhook'; data: WebhookConfig };

interface FieldPill { id: string; label: string }

interface TriggerConfigModalProps {
  open: boolean;
  initialData?: Record<string, any>;
  productId?: string | null;
  onClose: () => void;
  onSave: (data: Record<string, unknown>) => void;
}

// ─────────────────────────────────────────────────────────────────────────────
// Static option sets (used as fallbacks when live schema is unavailable)
// ─────────────────────────────────────────────────────────────────────────────

const OPT_SYSTEMS     = ['HubSpot', 'Pipedrive', 'Salesforce', 'Linear', 'Jira', 'ProdPad', 'Twilio'];
const OPT_OBJECTS     = ['Deal', 'Contact', 'Company', 'Issue', 'Ticket', 'Feature'];
const OPT_FIELDS      = ['Stage', 'Status', 'Owner', 'Priority', 'Pipeline', 'Close Date', 'Amount'];
const OPT_STAGES      = ['Closed Lost', 'Closed Won', 'Proposal Sent', 'Demo Scheduled', 'Qualification', 'In Progress', 'Decision Maker Bought-In', 'Open'];
const OPT_PIPELINES   = ['EMEA Enterprise', 'APAC Enterprise', 'AMER Enterprise', 'EMEA SMB', 'Global', 'Enterprise', 'Mid-Market'];
const OPT_DAYS        = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const OPT_FREQUENCIES = ['Daily', 'Weekly', 'Monthly'];
const OPT_TIMEZONES   = ['Europe / London', 'Europe / Paris', 'America / New York', 'America / Chicago', 'America / Los Angeles', 'Asia / Singapore', 'Asia / Tokyo', 'Australia / Sydney', 'UTC'];

const TYPE_CARDS = [
  {
    kind: 'system_change' as TriggerKind,
    icon: CustomBoltIcon,
    title: 'System Change',
    description: 'Triggered when data changes in a connected system',
    placeholder: 'e.g. When a deal in HubSpot is lost to a competitor with a value over £50K in the EMEA pipeline',
  },
  {
    kind: 'schedule' as TriggerKind,
    icon: CustomCalendarIcon,
    title: 'Schedule',
    description: 'Run a recurring GTM routine at a specific time',
    placeholder: 'e.g. Run this every Monday at 9am GMT',
  },
  {
    kind: 'webhook' as TriggerKind,
    icon: WebhookIcon,
    title: 'Webhook',
    description: 'External system sends Vee a custom JSON payload',
    placeholder: 'e.g. When Stripe sends us a refund alert webhook',
  },
];

const IDLE_PILLS: Record<TriggerKind, FieldPill[]> = {
  system_change: [
    { id: 'deal_name', label: 'Deal Name' },
    { id: 'value_usd', label: 'Value [USD]' },
    { id: 'loss_reason', label: 'Loss Reason' },
    { id: 'owner', label: 'Owner' },
    { id: 'close_date', label: 'Close Date' },
    { id: 'pipeline', label: 'Pipeline' },
    { id: 'stage', label: 'Stage' },
    { id: 'associated_company', label: 'Associated Company' },
    { id: 'competitor', label: 'Competitor' },
  ],
  schedule: [
    { id: 'run_id', label: 'Run ID' },
    { id: 'timestamp', label: 'Timestamp' },
    { id: 'scheduled_time', label: 'Scheduled Time' },
  ],
  webhook: [{ id: 'timestamp', label: 'Timestamp' }],
  twilio: [
    { id: 'from_number', label: 'From Number' },
    { id: 'body', label: 'Body' },
    { id: 'channel', label: 'Channel' },
    { id: 'message_sid', label: 'Message SID' },
    { id: 'media_urls', label: 'Media URLs' },
  ],
};

// ─────────────────────────────────────────────────────────────────────────────
// Type-aware helpers
// ─────────────────────────────────────────────────────────────────────────────

function getOperatorsForType(type: FieldPropertyType): string[] {
  switch (type) {
    case 'enumeration':
      return ['is', 'is not', 'is known', 'is unknown'];
    case 'number':
      return ['is equal to', 'is greater than', 'is less than', 'is between', 'is known', 'is unknown'];
    case 'date':
    case 'datetime':
      return ['is before', 'is after', 'is exactly', 'is in the last', 'is known', 'is unknown'];
    case 'bool':
      return ['is true', 'is false'];
    default:
      return ['is', 'is not', 'contains', 'does not contain', 'is known', 'is unknown', 'is between'];
  }
}

type TokenEditType = 'enum' | 'search' | 'value' | 'time' | 'date' | 'none';

function getValueEditType(propertyType: FieldPropertyType, op: string): TokenEditType {
  if (['is known', 'is unknown', 'is true', 'is false'].includes(op)) return 'none';
  switch (propertyType) {
    case 'enumeration': return 'search';
    case 'number':      return 'value';
    case 'date':
    case 'datetime':    return op === 'is in the last' ? 'value' : 'date';
    default:            return 'value';
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
}

function calcNextRunLabel(frequency: string, day: string, time: string): string {
  const dayIdx: Record<string, number> = {
    monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6, sunday: 0,
  };
  const today = new Date();
  const target = dayIdx[day.toLowerCase()] ?? 1;
  let diff = target - today.getDay();
  if (diff <= 0) diff += 7;
  const next = new Date(today);
  next.setDate(today.getDate() + diff);
  return `${next.toLocaleDateString('en-GB', { weekday: 'long' })}, ${ordinal(next.getDate())} ${next.toLocaleDateString('en-GB', { month: 'long' })} ${next.getFullYear()} at ${time}`;
}

function buildLabel(compiled: CompiledConfig): string {
  if (compiled.kind === 'system_change') {
    const d = compiled.data;
    return `${d.system} ${d.objectType} → ${d.changesTo}`;
  }
  if (compiled.kind === 'schedule') {
    const d = compiled.data;
    return `${d.frequency} · ${d.day} at ${d.time}`;
  }
  return `${compiled.data.sourceName} Webhook`;
}

// Resolve a human-readable label → CrmProperty (case-insensitive)
function resolveProp(label: string, props: CrmProperty[]): CrmProperty | null {
  const lower = label.toLowerCase();
  return props.find(p => p.label.toLowerCase() === lower || p.name.toLowerCase() === lower) ?? null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Compiler (NL → structured config)
// ─────────────────────────────────────────────────────────────────────────────

function compileTrigger(prompt: string, kind: TriggerKind): CompiledConfig {
  const lower = prompt.toLowerCase();

  if (kind === 'system_change') {
    const system =
      lower.includes('hubspot')    ? 'HubSpot'    :
      lower.includes('pipedrive')  ? 'Pipedrive'  :
      // Lightfield is the only source that also covers transcript-signal
      // triggers (competitor mentioned, churn language, expansion intent)
      // and meeting-lifecycle events (meeting completed, risk updated).
      // The system_change paradigm doesn't model those directly yet —
      // for now we map any Lightfield prompt to the standard object
      // lifecycle path and rely on STAR conditions downstream.
      lower.includes('lightfield') ? 'Lightfield' :
      lower.includes('linear')     ? 'Linear'     :
      lower.includes('jira')       ? 'Jira'       :
      lower.includes('prodpad')    ? 'ProdPad'    :
      lower.includes('salesforce') ? 'Salesforce' : 'HubSpot';

    const objectType =
      lower.includes('issue') || lower.includes('ticket') ? 'Issue' :
      lower.includes('contact') || lower.includes('person') ? 'Contact' :
      lower.includes('feature') ? 'Feature' :
      lower.includes('organization') || lower.includes('organisation') || lower.includes('company') || lower.includes('account') ? 'Company' :
      lower.includes('lead') ? 'Lead' :
      lower.includes('meeting') ? 'Meeting' :
      lower.includes('activity') ? 'Activity' : 'Deal';

    const field =
      lower.includes('priority') ? 'Priority' :
      lower.includes('owner') || lower.includes('assign') ? 'Owner' :
      lower.includes('status') ? 'Status' : 'Stage';

    const changesTo =
      lower.includes('closed won') || (lower.includes('won') && !lower.includes('lost')) ? 'Closed Won' :
      lower.includes('in progress') ? 'In Progress' :
      lower.includes('done') || lower.includes('complet') ? 'Done' : 'Closed Lost';

    const conditions: Condition[] = [];
    if (lower.includes('emea')) {
      conditions.push({ label: 'Pipeline', fieldName: 'pipeline', propertyType: 'enumeration', options: OPT_PIPELINES, op: 'is', value: 'EMEA Enterprise' });
    } else if (lower.includes('apac')) {
      conditions.push({ label: 'Pipeline', fieldName: 'pipeline', propertyType: 'enumeration', options: OPT_PIPELINES, op: 'is', value: 'APAC Enterprise' });
    } else if (lower.includes('enterprise')) {
      conditions.push({ label: 'Pipeline', fieldName: 'pipeline', propertyType: 'enumeration', options: OPT_PIPELINES, op: 'is', value: 'Enterprise' });
    }

    const valMatch = prompt.match(/[£$€](\d+)k/i) ?? prompt.match(/[£$€]([\d,]+)/i);
    if (valMatch) {
      const currency = prompt.includes('£') ? '£' : prompt.includes('€') ? '€' : '$';
      const raw = parseInt(valMatch[1].replace(',', ''));
      const num = lower.match(/[£$€]\d+k/i) ? raw * 1000 : raw;
      conditions.push({ label: 'Amount', fieldName: 'amount', propertyType: 'number', options: [], op: 'is greater than', value: `${currency}${num.toLocaleString()}` });
    }
    if (lower.includes('competitor')) {
      conditions.push({ label: 'Competitor Name', fieldName: 'competitor_name', propertyType: 'string', options: [], op: 'is known', value: null });
    }

    return {
      kind: 'system_change',
      data: {
        system, objectType,
        field,
        fieldName: field.toLowerCase().replace(/\s+/g, '_'),
        fieldType: 'enumeration',
        fieldOptions: OPT_STAGES,
        from: 'Any',
        changesTo,
        conditions,
      },
    };
  }

  if (kind === 'schedule') {
    const days = ['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];
    let day = 'Monday';
    for (const d of days) { if (lower.includes(d)) { day = d.charAt(0).toUpperCase() + d.slice(1); break; } }

    const frequency =
      lower.includes('daily') || lower.includes('every day') ? 'Daily' :
      lower.includes('monthly') || lower.includes('every month') ? 'Monthly' : 'Weekly';

    let time = '09:00';
    const tm = prompt.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i);
    if (tm) {
      let h = parseInt(tm[1]);
      const m = tm[2] ? parseInt(tm[2]) : 0;
      if (tm[3].toLowerCase() === 'pm' && h !== 12) h += 12;
      if (tm[3].toLowerCase() === 'am' && h === 12) h = 0;
      time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }

    const timezone =
      lower.includes('est') || lower.includes('new york') ? 'America / New York' :
      lower.includes('pst') || lower.includes('los angeles') ? 'America / Los Angeles' :
      lower.includes('cet') || lower.includes('paris') ? 'Europe / Paris' :
      lower.includes('utc') ? 'UTC' : 'Europe / London';

    return {
      kind: 'schedule',
      data: { frequency, day, time, timezone, nextRunLabel: calcNextRunLabel(frequency, day, time) },
    };
  }

  // Webhook
  const sourceName =
    lower.includes('stripe')    ? 'Stripe'    :
    lower.includes('pipedrive') ? 'Pipedrive' :
    lower.includes('typeform')  ? 'Typeform'  :
    lower.includes('segment')   ? 'Segment'   :
    lower.includes('intercom')  ? 'Intercom'  :
    lower.includes('zapier')    ? 'Zapier'    :
    lower.includes('make')      ? 'Make'      : 'Custom';

  return { kind: 'webhook', data: { sourceName, endpointUrl: `https://hooks.vee.ai/wh/${crypto.randomUUID()}` } };
}

// ─────────────────────────────────────────────────────────────────────────────
// LLM response → CompiledConfig mapper
// ─────────────────────────────────────────────────────────────────────────────

function mapLlmResponse(result: {
  trigger: {
    system: string; object: string; eventField: string;
    eventAction: string; eventFrom: string; eventValue: string;
  };
  filters: { logic: string; field: string; operator: string; value: string; value2?: string }[];
  predicted_suitcase: string[];
}): CompiledConfig {
  const t = result.trigger;

  const conditions: Condition[] = result.filters.map((f) => {
    const base: Condition = {
      label: f.field,
      fieldName: f.field.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
      propertyType: 'string',
      options: [],
      op: f.operator,
      value: f.value || null,
    };
    if (f.operator === 'is between' && f.value2) {
      return { ...base, value2: f.value2 };
    }
    return base;
  });

  return {
    kind: 'system_change',
    data: {
      system: t.system || 'HubSpot',
      objectType: t.object || 'Deal',
      field: t.eventField || 'Stage',
      fieldName: (t.eventField || 'stage').toLowerCase().replace(/[^a-z0-9]+/g, '_'),
      fieldType: 'enumeration',
      fieldOptions: OPT_STAGES,
      from: t.eventFrom || 'Any',
      changesTo: t.eventValue || '',
      conditions,
    },
  };
}

function autoSelectedPills(compiled: CompiledConfig, llmSuitcase?: string[]): Set<string> {
  if (compiled.kind === 'system_change') {
    const s = new Set(['deal_name', 'value_usd', 'loss_reason', 'stage']);
    compiled.data.conditions.forEach(c => {
      if (c.fieldName === 'pipeline') s.add('pipeline');
      if (c.fieldName === 'competitor_name') s.add('competitor');
      // Also add any condition fields from LLM
      if (c.fieldName) s.add(c.fieldName);
    });
    // Apply LLM-predicted suitcase fields (normalised to snake_case ids)
    if (llmSuitcase) {
      llmSuitcase.forEach(label => {
        const id = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
        s.add(id);
      });
    }
    return s;
  }
  if (compiled.kind === 'schedule') return new Set(['run_id', 'timestamp', 'scheduled_time']);
  return new Set(['timestamp']);
}

function buildNodeData(
  compiled: CompiledConfig,
  prompt: string,
  activePills: Set<string>,
  extraPills: string[],
): Record<string, unknown> {
  const base: Record<string, unknown> = {
    triggerPrompt: prompt,
    compiledConfig: compiled,
    contextPills: [...activePills, ...extraPills],
    label: buildLabel(compiled),
  };
  if (compiled.kind === 'system_change') {
    const d = compiled.data;
    return { ...base, triggerType: 'event', eventSource: d.system.toLowerCase(), sublabel: d.system.toLowerCase(), eventObjectType: d.objectType.toLowerCase(), eventCondition: 'status_changed_to', eventTargetValue: d.changesTo };
  }
  if (compiled.kind === 'schedule') {
    const d = compiled.data;
    return { ...base, triggerType: 'schedule', triggerFrequency: d.frequency.toLowerCase(), triggerDay: d.day.toLowerCase(), triggerTime: d.time, triggerTimezone: d.timezone.replace(' / ', '/') };
  }
  const d = compiled.data;
  return { ...base, triggerType: 'webhook', webhookSource: d.sourceName.toLowerCase(), sublabel: d.sourceName.toLowerCase(), webhookEndpoint: d.endpointUrl };
}

// ─────────────────────────────────────────────────────────────────────────────
// EditableToken — interactive token with contextual popover
// ─────────────────────────────────────────────────────────────────────────────

interface EditableTokenProps {
  value: string;
  editType: TokenEditType;
  options?: string[];
  onChange: (v: string) => void;
  variant?: 'default' | 'rose' | 'amber';
  logo?: string | null;
  logoAlt?: string;
  onRefresh?: () => void;
  refreshing?: boolean;
  placeholder?: string;
}

function EditableToken({
  value, editType, options = [], onChange, variant = 'default',
  logo, logoAlt, onRefresh, refreshing, placeholder,
}: EditableTokenProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [inputVal, setInputVal] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const [logoErr, setLogoErr] = useState(false);

  useEffect(() => {
    if (open) { setInputVal(value); setSearch(''); setTimeout(() => inputRef.current?.focus(), 60); }
  }, [open, value]);

  const filtered = useMemo(
    () => options.filter(o => o.toLowerCase().includes(search.toLowerCase())),
    [options, search]
  );

  const commit = (v: string) => { onChange(v); setOpen(false); };
  const commitInput = () => { if (inputVal.trim()) commit(inputVal.trim()); else setOpen(false); };

  const tokenBase = cn(
    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-ds-12 border font-medium text-xs cursor-pointer transition-all duration-100 select-none shadow-sm',
    variant === 'rose'
      ? 'border-[#E1DBFF] bg-[#F5F3FF] text-[#c9201d] hover:bg-[#F5F3FF] hover:border-[#c9201d]'
      : variant === 'amber'
      ? 'border-[#E1DBFF] bg-[#F5F3FF] text-[#594CE8] hover:bg-[#F5F3FF] hover:border-[#594CE8]'
      : 'border-[#594CE8]/20 bg-[#594CE8]/8 text-[#594CE8] hover:bg-[#594CE8]/12 hover:border-[#594CE8]/35',
    open && (variant === 'rose' ? 'ring-2 ring-[#c9201d]' : variant === 'amber' ? 'ring-2 ring-[#594CE8]' : 'ring-2 ring-[#594CE8]/30'),
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className={tokenBase}>
          {logo && !logoErr && (
            <img src={logo} alt={logoAlt ?? ''} className="h-3.5 w-3.5 object-contain shrink-0" onError={() => setLogoErr(true)} />
          )}
          {value}
          <ChevronDown className="h-3 w-3 opacity-50 ml-0.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="p-0 w-64 shadow-card" align="start" side="bottom">
        {/* Enum — simple list */}
        {editType === 'enum' && (
          <div className="max-h-52 overflow-y-auto py-1">
            {options.map(opt => (
              <button
                key={opt}
                onClick={() => commit(opt)}
                className={cn(
                  'flex items-center justify-between w-full px-3 py-2 text-xs hover:bg-muted transition-colors text-left',
                  opt === value && 'font-semibold text-[#594CE8]'
                )}
              >
                {opt}
                {opt === value && <Check className="h-3.5 w-3.5 text-[#594CE8] shrink-0" />}
              </button>
            ))}
          </div>
        )}

        {/* Search — type-ahead list with optional Refresh */}
        {editType === 'search' && (
          <>
            <div className="flex items-center gap-2 px-3 py-2 border-b border-border">
              <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <input
                ref={inputRef}
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={placeholder ?? 'Search…'}
                className="flex-1 text-xs outline-none bg-transparent placeholder:text-muted-foreground/50"
              />
              {onRefresh && (
                <button
                  onClick={(e) => { e.stopPropagation(); onRefresh(); }}
                  title="Refresh from CRM"
                  className="h-5 w-5 shrink-0 flex items-center justify-center rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                >
                  {refreshing
                    ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    : <RefreshCcw className="h-3.5 w-3.5" />
                  }
                </button>
              )}
            </div>
            <div className="max-h-52 overflow-y-auto py-1">
              {filtered.length === 0 ? (
                <p className="px-3 py-2 text-xs text-muted-foreground">No results</p>
              ) : filtered.map(opt => (
                <button
                  key={opt}
                  onClick={() => commit(opt)}
                  className={cn(
                    'flex items-center justify-between w-full px-3 py-2 text-xs hover:bg-muted transition-colors text-left',
                    opt === value && 'font-semibold text-[#594CE8]'
                  )}
                >
                  {opt}
                  {opt === value && <Check className="h-3.5 w-3.5 text-[#594CE8] shrink-0" />}
                </button>
              ))}
            </div>
          </>
        )}

        {/* Value — free text / numeric */}
        {editType === 'value' && (
          <div className="p-3 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Set value</p>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                value={inputVal}
                onChange={e => setInputVal(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') commitInput(); if (e.key === 'Escape') setOpen(false); }}
                placeholder={placeholder}
                className="flex-1 text-xs border border-border rounded-md px-2.5 py-1.5 outline-none focus:border-[#594CE8] focus:ring-1 focus:ring-[#594CE8]"
              />
              <button
                onClick={commitInput}
                className="h-8 w-8 shrink-0 flex items-center justify-center rounded-md bg-[#594CE8] text-corp-violet-white hover:bg-[#594CE8] transition-colors"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Date — native date picker */}
        {editType === 'date' && (
          <div className="p-3 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Select date</p>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                type="date"
                value={inputVal}
                onChange={e => setInputVal(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') commitInput(); if (e.key === 'Escape') setOpen(false); }}
                className="flex-1 text-xs border border-border rounded-md px-2.5 py-1.5 outline-none focus:border-[#594CE8]"
              />
              <button
                onClick={commitInput}
                className="h-8 w-8 shrink-0 flex items-center justify-center rounded-md bg-[#594CE8] text-corp-violet-white hover:bg-[#594CE8] transition-colors"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Time — HH:MM input */}
        {editType === 'time' && (
          <div className="p-3 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Set time</p>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                type="time"
                value={inputVal}
                onChange={e => setInputVal(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') commitInput(); if (e.key === 'Escape') setOpen(false); }}
                className="flex-1 text-xs border border-border rounded-md px-2.5 py-1.5 outline-none focus:border-[#594CE8]"
              />
              <button
                onClick={commitInput}
                className="h-8 w-8 shrink-0 flex items-center justify-center rounded-md bg-[#594CE8] text-corp-violet-white hover:bg-[#594CE8] transition-colors"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

function StaticToken({ label, variant = 'default' }: { label: string; variant?: 'default' | 'rose' | 'amber' }) {
  return (
    <span className={cn(
      'inline-flex items-center px-3 py-1.5 rounded-ds-12 border font-medium text-xs cursor-default shadow-sm',
      variant === 'rose'
        ? 'border-[#E1DBFF] bg-[#F5F3FF] text-[#c9201d]'
        : variant === 'amber'
        ? 'border-[#E1DBFF] bg-[#F5F3FF] text-[#594CE8]'
        : 'border-[#594CE8]/20 bg-[#594CE8]/8 text-[#594CE8]'
    )}>
      {label}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CompiledSystemChange
// ─────────────────────────────────────────────────────────────────────────────

interface SystemChangeActions {
  onUpdateSystem: (v: string) => void;
  onUpdateObjectType: (v: string) => void;
  onSelectField: (prop: CrmProperty | { label: string; name: string; type: string; options?: string[] }) => void;
  onUpdateFrom: (v: string) => void;
  onUpdateChangesTo: (v: string) => void;
  onUpdateCondition: (i: number, patch: Partial<Condition>) => void;
  onAddCondition: (prop?: CrmProperty) => void;
  onRemoveCondition: (i: number) => void;
  schemaProperties: CrmProperty[];
  schemaLoading: boolean;
  onRefreshSchema: () => void;
}

function CompiledSystemChange({ data, actions }: { data: SystemChangeConfig; actions: SystemChangeActions }) {
  const logo = getNodeLogo(data.system.toLowerCase());

  // Build searchable field lists from live schema (or fall back to static)
  const fieldLabels = actions.schemaProperties.length > 0
    ? actions.schemaProperties.map(p => p.label)
    : OPT_FIELDS;

  // Build value options for the changesTo token based on fieldType
  const changesOptions = data.fieldOptions.length > 0
    ? data.fieldOptions
    : (data.fieldType === 'enumeration' ? OPT_STAGES : []);

  const fromOptions = ['Any', ...changesOptions];

  // Add condition popover
  const [addCondOpen, setAddCondOpen] = useState(false);
  const [addCondSearch, setAddCondSearch] = useState('');
  const filteredCondProps = useMemo((): CrmProperty[] => {
    const src: CrmProperty[] = actions.schemaProperties.length > 0
      ? actions.schemaProperties
      : OPT_FIELDS.map(f => ({ name: f.toLowerCase().replace(/\s+/g, '_'), label: f, type: 'string', fieldType: 'text', options: undefined }));
    return src.filter(p => p.label.toLowerCase().includes(addCondSearch.toLowerCase()));
  }, [actions.schemaProperties, addCondSearch]);

  return (
    <div className="space-y-3">
      <div className="rounded-ds-12 border border-border/50 bg-white/60 p-4 space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.04),_0_4px_12px_rgba(0,0,0,0.04)]">

        {/* WHEN row */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <MetaLabel>When</MetaLabel>
          <EditableToken
            value={data.system}
            editType="search"
            options={OPT_SYSTEMS}
            onChange={actions.onUpdateSystem}
            logo={logo}
            logoAlt={data.system}
          />
          <EditableToken
            value={data.objectType}
            editType="enum"
            options={OPT_OBJECTS}
            onChange={actions.onUpdateObjectType}
          />
          {/* Field token — searches live schema */}
          <EditableToken
            value={data.field}
            editType="search"
            options={fieldLabels}
            onChange={(label) => {
              const prop = resolveProp(label, actions.schemaProperties);
              if (prop) {
                actions.onSelectField(prop);
              } else {
                actions.onSelectField({ label, name: label.toLowerCase().replace(/\s+/g, '_'), type: 'string' });
              }
            }}
            onRefresh={actions.onRefreshSchema}
            refreshing={actions.schemaLoading}
            placeholder="Search field…"
          />
          <MetaLabel>changes from</MetaLabel>
          <EditableToken
            value={data.from}
            editType={data.fieldType === 'enumeration' ? 'search' : 'value'}
            options={fromOptions}
            onChange={actions.onUpdateFrom}
            variant="amber"
            placeholder="Any"
          />
          <MetaLabel>to</MetaLabel>
          <EditableToken
            value={data.changesTo}
            editType={data.fieldType === 'enumeration' ? 'search' : 'value'}
            options={changesOptions}
            onChange={actions.onUpdateChangesTo}
            variant="rose"
          />
        </div>

        {/* Inlined conditions */}
        {data.conditions.map((c, i) => {
          const operators = getOperatorsForType(c.propertyType ?? 'string');
          const valEditType = getValueEditType(c.propertyType ?? 'string', c.op);
          const valueOptions = c.options ?? [];

          return (
            <div key={i} className="flex items-center gap-3 group">
              {/* Logic label column */}
              <div className="flex items-center gap-2 w-16 shrink-0">
                <div className={cn(
                  'w-[5px] h-[5px] rounded-full transition-colors duration-150 shrink-0',
                  'bg-[#C7C7DF] group-hover:bg-[#594CE8]',
                )} />
                <MetaLabel>{i === 0 ? 'WHERE' : 'AND'}</MetaLabel>
              </div>
              {/* Rule cell */}
              <div className={cn(
                'flex-1 flex flex-wrap items-center gap-2 px-3 py-2 rounded-ds-12',
                'border border-border/50 bg-white/70',
                'transition-all duration-150',
                'hover:bg-white hover:border-border hover:shadow-[0_2px_8px_rgba(0,0,0,0.06)]',
                'group-focus-within:bg-white group-focus-within:border-[#594CE8]/30 group-focus-within:shadow-[0_2px_12px_rgba(124,58,237,0.08)]',
              )}>
                {/* Field token */}
                <EditableToken
                  value={c.label}
                  editType="search"
                  options={actions.schemaProperties.length > 0 ? actions.schemaProperties.map(p => p.label) : OPT_FIELDS}
                  onChange={(label) => {
                    const prop = resolveProp(label, actions.schemaProperties);
                    actions.onUpdateCondition(i, {
                      label,
                      fieldName: prop?.name ?? label.toLowerCase().replace(/\s+/g, '_'),
                      propertyType: prop?.type ?? 'string',
                      options: prop?.options?.map(o => o.label) ?? [],
                    });
                  }}
                  onRefresh={actions.onRefreshSchema}
                  refreshing={actions.schemaLoading}
                />
                {/* Operator token */}
                <EditableToken
                  value={c.op}
                  editType="enum"
                  options={operators}
                  onChange={v => actions.onUpdateCondition(i, { op: v })}
                />
                {/* Value token(s) */}
                {valEditType !== 'none' && (
                  c.op === 'is between' ? (
                    <>
                      <EditableToken
                        value={c.value ?? ''}
                        editType="value"
                        onChange={v => actions.onUpdateCondition(i, { value: v })}
                        placeholder={c.propertyType === 'number' ? 'min…' : 'from…'}
                      />
                      <MetaLabel>and</MetaLabel>
                      <EditableToken
                        value={c.value2 ?? ''}
                        editType="value"
                        onChange={v => actions.onUpdateCondition(i, { value2: v })}
                        placeholder={c.propertyType === 'number' ? 'max…' : 'to…'}
                      />
                    </>
                  ) : (
                    <EditableToken
                      value={c.value ?? ''}
                      editType={valEditType}
                      options={valueOptions}
                      onChange={v => actions.onUpdateCondition(i, { value: v })}
                      placeholder={
                        valEditType === 'search' ? 'Select value…' :
                        valEditType === 'date'   ? 'Pick date…'    : 'Enter value…'
                      }
                    />
                  )
                )}
              </div>
              {/* Remove */}
              <button
                onClick={() => actions.onRemoveCondition(i)}
                className="opacity-0 group-hover:opacity-100 transition-opacity w-6 h-6 rounded-ds-8 flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/8"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          );
        })}

        {/* Add Rule */}
        <div className="flex items-center gap-3">
          <div className="w-[5px] h-[5px] rounded-full bg-border/40 ml-0" />
          <Popover open={addCondOpen} onOpenChange={setAddCondOpen}>
          <PopoverTrigger asChild>
            <button className="flex items-center gap-1.5 text-[10px] font-black tracking-[0.15em] uppercase text-[#918EB1] hover:text-[#594CE8] transition-colors ml-[18px]">
              <Plus className="h-3 w-3" />
              Add Rule
            </button>
          </PopoverTrigger>
          <PopoverContent className="p-0 w-64 shadow-card" align="start">
            <div className="flex items-center gap-2 px-3 py-2 border-b border-border">
              <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <input
                autoFocus
                value={addCondSearch}
                onChange={e => setAddCondSearch(e.target.value)}
                placeholder="Search field…"
                className="flex-1 text-xs outline-none bg-transparent placeholder:text-muted-foreground/50"
              />
              {actions.schemaLoading && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground shrink-0" />}
            </div>
            <div className="max-h-52 overflow-y-auto py-1">
              {filteredCondProps.length === 0 ? (
                <p className="px-3 py-2 text-xs text-muted-foreground">No fields found</p>
              ) : filteredCondProps.slice(0, 20).map((p) => (
                <button
                  key={p.name}
                  onClick={() => {
                    // Build a CrmProperty-shaped object for both live and static sources
                    const prop: CrmProperty = {
                      name: p.name,
                      label: p.label,
                      type: p.type ?? 'string',
                      fieldType: p.fieldType ?? 'text',
                      options: (p.options as CrmProperty['options']) ?? undefined,
                    };
                    actions.onAddCondition(prop);
                    setAddCondOpen(false);
                    setAddCondSearch('');
                  }}
                  className="flex items-center justify-between w-full px-3 py-2 text-xs hover:bg-muted transition-colors text-left gap-2"
                >
                  <span className="truncate">{p.label}</span>
                  <span className="text-[10px] text-muted-foreground bg-muted rounded px-1 shrink-0">
                    {String(p.type ?? '').slice(0, 4)}
                  </span>
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
        </div>
      </div>

      {/* Context payload note */}
      <div className="rounded-ds-12 border border-[#ECF5FF] bg-[#ECF5FF] p-4 flex gap-3">
        <Info className="h-4 w-4 text-[#0D4BA8] shrink-0 mt-0.5" />
        <div className="text-xs text-[#0D4BA8]">
          <span className="font-semibold">Context Payload</span>
          <p className="mt-0.5">
            {actions.schemaProperties.length > 0
              ? 'Vee has packed the most relevant fields below based on your trigger criteria. Toggle any field to include or exclude it from the payload sent to the next agent.'
              : 'Connect HubSpot to load live field options. You can still configure the trigger and payload fields manually below.'}
          </p>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CompiledSchedule
// ─────────────────────────────────────────────────────────────────────────────

interface ScheduleActions {
  onUpdateFrequency: (v: string) => void;
  onUpdateDay: (v: string) => void;
  onUpdateTime: (v: string) => void;
  onUpdateTimezone: (v: string) => void;
}

function CompiledSchedule({ data, actions }: { data: ScheduleConfig; actions: ScheduleActions }) {
  return (
    <div className="space-y-3">
      <div className="rounded-ds-12 border border-border/50 bg-white/60 p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04),_0_4px_12px_rgba(0,0,0,0.04)]">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <MetaLabel>Run</MetaLabel>
          <EditableToken value={data.frequency} editType="enum" options={OPT_FREQUENCIES} onChange={actions.onUpdateFrequency} />
          <MetaLabel>on</MetaLabel>
          <EditableToken value={data.day} editType="enum" options={OPT_DAYS} onChange={actions.onUpdateDay} />
          <MetaLabel>at</MetaLabel>
          <EditableToken value={data.time} editType="time" options={[]} onChange={actions.onUpdateTime} />
          <MetaLabel>in</MetaLabel>
          <EditableToken value={data.timezone} editType="enum" options={OPT_TIMEZONES} onChange={actions.onUpdateTimezone} />
        </div>
      </div>

      <div className="rounded-ds-12 border border-[#ECF5FF] bg-[#ECF5FF] p-4 flex gap-3">
        <CalendarCheck2 className="h-4 w-4 text-[#0D4BA8] shrink-0 mt-0.5" />
        <div className="text-xs text-[#0D4BA8]">
          <span className="font-semibold">Execution Schedule Confirmed</span>
          <p className="mt-0.5">
            This routine will next run on{' '}
            <span className="font-bold">{data.nextRunLabel}</span>.
            {' '}Vee will pass the scheduled timestamps in the payload below.
          </p>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// CompiledWebhook — Magic Catch UX
// ─────────────────────────────────────────────────────────────────────────────

const MOCK_PAYLOADS: Record<string, Record<string, unknown>> = {
  Stripe: { event: 'charge.refunded', id: 'ch_3Ow9X2Hj2eZvKYlo1', amount: 4999, currency: 'gbp', customer: 'cus_PmWs8BgGpvLKXY', reason: 'fraudulent', refund_id: 're_3Ow9X2Hj2eZvKYlo1', created: 1716912000 },
  Typeform: { form_id: 'sK7mVx', response_id: '01HZXV', submitted_at: '2025-01-15T09:00:00Z', score: 8, answers: { q1: 'Very satisfied', q2: 'Product gap' } },
  Intercom: { type: 'conversation.user.replied', conversation_id: '532891', user_email: 'alex@acme.com', body: 'Still getting the error in production' },
  Segment: { type: 'track', event: 'Trial Expired', userId: 'usr_8xBKw', properties: { plan: 'growth', days_used: 14 } },
  Custom: { event: 'custom.trigger', timestamp: Date.now(), payload: { source: 'custom', data: {} } },
};

interface WebhookWithCatchProps {
  data: WebhookConfig;
  onCatchPills: (pills: FieldPill[]) => void;
}

function CompiledWebhook({ data, onCatchPills }: WebhookWithCatchProps) {
  const [copied, setCopied] = useState(false);
  const [state, setState] = useState<'listening' | 'catching' | 'caught'>('listening');
  const [caughtPayload, setCaughtPayload] = useState<Record<string, unknown> | null>(null);
  const [logoErr, setLogoErr] = useState(false);
  const logo = getNodeLogo(data.sourceName.toLowerCase());

  const simulateCatch = () => {
    setState('catching');
    setTimeout(() => {
      const payload = MOCK_PAYLOADS[data.sourceName] ?? MOCK_PAYLOADS.Custom;
      setCaughtPayload(payload);
      setState('caught');
      // Auto-extract top-level keys as pills
      const pills = Object.keys(payload).map(k => ({ id: k, label: k }));
      onCatchPills(pills);
    }, 1200);
  };

  const payloadSnippet = caughtPayload
    ? JSON.stringify(caughtPayload, null, 2).split('\n').slice(0, 6).join('\n') + '\n  …'
    : '';

  return (
    <div className="space-y-3">
      <div className="rounded-ds-12 border border-border/50 bg-white/60 p-4 space-y-3 shadow-[0_1px_3px_rgba(0,0,0,0.04),_0_4px_12px_rgba(0,0,0,0.04)]">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <MetaLabel>When</MetaLabel>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#E1DBFF] bg-[#ECF5FF] text-[#0D4BA8] font-semibold">
            {logo && !logoErr ? <img src={logo} alt={data.sourceName} className="h-3.5 w-3.5 object-contain shrink-0" onError={() => setLogoErr(true)} /> : null}
            {data.sourceName}
          </span>
          <span className="text-muted-foreground text-xs">sends a webhook payload</span>
        </div>

        {/* Endpoint URL */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Your endpoint URL</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-[11px] font-mono bg-muted/50 rounded-md px-3 py-2 text-muted-foreground truncate">{data.endpointUrl}</code>
            <Button
              variant="outline" size="sm"
              className="text-xs shrink-0 h-8 gap-1"
              onClick={() => { navigator.clipboard.writeText(data.endpointUrl).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }); }}
            >
              <Copy className="h-3 w-3" />
              {copied ? 'Copied!' : 'Copy'}
            </Button>
          </div>
        </div>

        {/* Caught payload snippet */}
        {state === 'caught' && caughtPayload && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5">
              <FileJson className="h-3.5 w-3.5 text-[#52c49d]" />
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#52c49d]">Payload Preview</p>
            </div>
            <pre className="text-[11px] font-mono bg-muted/60 rounded-ds-8 px-3 py-2.5 text-muted-foreground overflow-x-auto max-h-28">{payloadSnippet}</pre>
          </div>
        )}
      </div>

      {/* Listening / Catching / Caught status */}
      {state === 'listening' && (
        <div className="rounded-ds-12 border border-[#ECF5FF] bg-[#ECF5FF] p-4 flex gap-3 items-start">
          <div className="h-4 w-4 shrink-0 mt-0.5 flex items-center justify-center">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0D4BA8] opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-[#0D4BA8]" />
            </span>
          </div>
          <div className="flex-1 text-xs text-[#0D4BA8] space-y-2">
            <div>
              <span className="font-semibold">Listening for Payload</span>
              <p className="mt-0.5 text-[#0D4BA8]/80">Send a test request to the endpoint URL above. Vee will catch the payload and auto-extract the available fields.</p>
            </div>
            <button
              onClick={simulateCatch}
              className="text-xs font-medium text-[#0D4BA8] border border-[#0D4BA8] bg-white hover:bg-[#ECF5FF] rounded-md px-3 py-1.5 transition-colors"
            >
              Simulate received payload →
            </button>
          </div>
        </div>
      )}

      {state === 'catching' && (
        <div className="rounded-ds-12 border border-[#ECF5FF] bg-[#ECF5FF] p-4 flex gap-3 items-center">
          <Loader2 className="h-4 w-4 text-[#0D4BA8] animate-spin shrink-0" />
          <span className="text-xs text-[#0D4BA8] font-semibold">Receiving payload…</span>
        </div>
      )}

      {state === 'caught' && (
        <div className="rounded-ds-12 border border-[#F5F3FF] bg-[#F5F3FF] p-4 flex gap-3">
          <VeeCircleCheck className="h-4 w-4 text-[#52c49d] shrink-0 mt-0.5" />
          <div className="text-xs text-[#52c49d]">
            <span className="font-semibold">Payload Caught</span>
            <p className="mt-0.5">
              Vee received a test payload from <strong>{data.sourceName}</strong> and has automatically extracted
              {' '}<strong>{caughtPayload ? Object.keys(caughtPayload).length : 0} fields</strong> into the context payload below.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────

export function TriggerConfigModal({ open, initialData, productId, onClose, onSave }: TriggerConfigModalProps) {
  const [kind, setKind] = useState<TriggerKind>('system_change');
  const [prompt, setPrompt] = useState('');
  const [compiling, setCompiling] = useState(false);
  const [compiled, setCompiled] = useState<CompiledConfig | null>(null);
  const [activePills, setActivePills] = useState<Set<string>>(new Set());
  const [extraPills, setExtraPills] = useState<FieldPill[]>([]);
  const [addingField, setAddingField] = useState(false);
  const [addFieldSearch, setAddFieldSearch] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const addFieldRef = useRef<HTMLInputElement>(null);

  // ── Live schema from CRM ─────────────────────────────────────────────────

  const schemaObjectType = useMemo(() => {
    if (compiled?.kind === 'system_change') return compiled.data.objectType.toLowerCase();
    return 'deal';
  }, [compiled]);

  const schemaProductId = useMemo(() => {
    if (!productId) return null;
    if (compiled?.kind === 'system_change' && compiled.data.system === 'HubSpot') return productId;
    return null;
  }, [productId, compiled]);

  const { properties: schemaProperties, isLoading: schemaLoading, refresh: refreshSchema } =
    useCrmSchema(schemaProductId, schemaObjectType);

  // ── Hydrate from saved node data ─────────────────────────────────────────

  useEffect(() => {
    if (!open || !initialData) return;
    const mapKind = (t: string): TriggerKind =>
      t === 'event' ? 'system_change' : t === 'schedule' ? 'schedule' : 'webhook';
    if (initialData.triggerType) setKind(mapKind(String(initialData.triggerType)));
    if (initialData.triggerPrompt) setPrompt(String(initialData.triggerPrompt));
    if (initialData.compiledConfig) {
      const savedConfig = initialData.compiledConfig as CompiledConfig;
      // Backfill new fields for backward compatibility
      if (savedConfig.kind === 'system_change') {
        const d = savedConfig.data as any;
        if (!d.from) d.from = 'Any';
        if (!d.fieldName) d.fieldName = d.field?.toLowerCase().replace(/\s+/g, '_') ?? '';
        if (!d.fieldType) d.fieldType = 'enumeration';
        if (!d.fieldOptions) d.fieldOptions = OPT_STAGES;
        // Backfill conditions
        d.conditions = (d.conditions ?? []).map((c: any) => ({
          fieldName: c.fieldName ?? c.label.toLowerCase().replace(/\s+/g, '_'),
          propertyType: c.propertyType ?? 'string',
          options: c.options ?? [],
          ...c,
        }));
      }
      setCompiled(savedConfig);
      const pills = (initialData.contextPills as string[] | undefined) ?? [];
      setActivePills(new Set(pills));
    }
  }, [open, initialData]);

  // ── Reset on kind change ─────────────────────────────────────────────────

  const handleKindChange = useCallback((k: TriggerKind) => {
    setKind(k); setPrompt(''); setCompiled(null);
    setActivePills(new Set()); setExtraPills([]); setAddingField(false); setAddFieldSearch('');
    setTimeout(() => textareaRef.current?.focus(), 80);
  }, []);

  useEffect(() => {
    if (open && !compiled && !compiling) setTimeout(() => textareaRef.current?.focus(), 80);
  }, [open, compiled, compiling]);

  useEffect(() => {
    if (addingField) setTimeout(() => addFieldRef.current?.focus(), 60);
  }, [addingField]);

  // ── Compile (LLM for system_change, local for schedule/webhook) ─────────

  const handleCompile = useCallback(async () => {
    if (!prompt.trim() || compiling) return;
    setCompiling(true);
    try {
      if (kind === 'system_change') {
        // Call the LLM compiler edge function
        const { data, error } = await supabase.functions.invoke('trigger-compile', {
          body: { prompt: prompt.trim(), kind },
        });

        if (error || !data?.result) {
          // Fallback to local regex compiler on any error
          console.warn('LLM compile failed, falling back to local compiler:', error);
          const fallback = compileTrigger(prompt, kind);
          setCompiled(fallback);
          setActivePills(autoSelectedPills(fallback));
        } else {
          const llmResult = data.result;
          const compiled = mapLlmResponse(llmResult);
          setCompiled(compiled);
          setActivePills(autoSelectedPills(compiled, llmResult.predicted_suitcase));
          // Add LLM-predicted suitcase fields as extra pills with human-readable labels
          if (llmResult.predicted_suitcase?.length) {
            const llmPills: FieldPill[] = llmResult.predicted_suitcase.map((label: string) => ({
              id: label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
              label,
            }));
            setExtraPills(prev => {
              const existing = new Set(prev.map(p => p.id));
              return [...prev, ...llmPills.filter(p => !existing.has(p.id))];
            });
          }
        }
      } else {
        // Schedule and Webhook: use deterministic local compiler
        const result = compileTrigger(prompt, kind);
        setCompiled(result);
        setActivePills(autoSelectedPills(result));
      }
    } finally {
      setCompiling(false);
    }
  }, [prompt, kind, compiling]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void handleCompile(); }
  }, [handleCompile]);

  const handleEditPrompt = useCallback(() => {
    setCompiled(null); setActivePills(new Set());
    setTimeout(() => textareaRef.current?.focus(), 80);
  }, []);

  // ── System Change updaters ───────────────────────────────────────────────

  const updateSC = useCallback((updater: (d: SystemChangeConfig) => SystemChangeConfig) => {
    setCompiled(prev => {
      if (!prev || prev.kind !== 'system_change') return prev;
      return { ...prev, data: updater(prev.data) };
    });
  }, []);

  const scActions: SystemChangeActions = useMemo(() => ({
    onUpdateSystem: (v) => updateSC(d => ({ ...d, system: v })),
    onUpdateObjectType: (v) => updateSC(d => ({ ...d, objectType: v })),
    onSelectField: (prop) => {
      updateSC(d => ({
        ...d,
        field: prop.label,
        fieldName: prop.name,
        fieldType: (prop.type ?? 'string') as FieldPropertyType,
        fieldOptions: Array.isArray((prop as CrmProperty).options)
          ? ((prop as CrmProperty).options ?? []).map(o => o.label)
          : ((prop as any).options ?? []),
      }));
    },
    onUpdateFrom: (v) => updateSC(d => ({ ...d, from: v })),
    onUpdateChangesTo: (v) => updateSC(d => ({ ...d, changesTo: v })),
    onUpdateCondition: (i, patch) => {
      updateSC(d => {
        const conditions = d.conditions.map((c, idx) => {
          if (idx !== i) return c;
          const updated = { ...c, ...patch };
          // is between: inject value2
          if (patch.op === 'is between' && c.op !== 'is between') {
            return { ...updated, value2: updated.value ?? '' };
          }
          // leaving is between: remove value2
          if (patch.op && patch.op !== 'is between' && c.op === 'is between') {
            const { value2: _, ...rest } = updated;
            return rest;
          }
          return updated;
        });
        return { ...d, conditions };
      });
    },
    onAddCondition: (prop) => {
      updateSC(d => ({
        ...d,
        conditions: [...d.conditions, {
          label: prop?.label ?? 'Pipeline',
          fieldName: prop?.name ?? 'pipeline',
          propertyType: (prop?.type ?? 'enumeration') as FieldPropertyType,
          options: prop?.options?.map(o => o.label) ?? OPT_PIPELINES,
          op: prop?.type === 'number' ? 'is greater than' : 'is',
          value: prop?.type === 'number' ? '0' : prop?.options?.[0]?.label ?? null,
        }],
      }));
    },
    onRemoveCondition: (i) => {
      updateSC(d => ({ ...d, conditions: d.conditions.filter((_, idx) => idx !== i) }));
    },
    schemaProperties,
    schemaLoading,
    onRefreshSchema: refreshSchema,
  }), [updateSC, schemaProperties, schemaLoading, refreshSchema]);

  // ── Schedule updaters ────────────────────────────────────────────────────

  const updateSched = useCallback((updater: (d: ScheduleConfig) => ScheduleConfig) => {
    setCompiled(prev => {
      if (!prev || prev.kind !== 'schedule') return prev;
      const updated = updater(prev.data);
      return { ...prev, data: { ...updated, nextRunLabel: calcNextRunLabel(updated.frequency, updated.day, updated.time) } };
    });
  }, []);

  const schedActions: ScheduleActions = useMemo(() => ({
    onUpdateFrequency: (v) => updateSched(d => ({ ...d, frequency: v })),
    onUpdateDay: (v) => updateSched(d => ({ ...d, day: v })),
    onUpdateTime: (v) => updateSched(d => ({ ...d, time: v })),
    onUpdateTimezone: (v) => updateSched(d => ({ ...d, timezone: v })),
  }), [updateSched]);

  // ── Webhook catch → auto-add pills ──────────────────────────────────────

  const handleWebhookCatchPills = useCallback((pills: FieldPill[]) => {
    setExtraPills(prev => {
      const existing = new Set(prev.map(p => p.id));
      const newPills = pills.filter(p => !existing.has(p.id));
      return [...prev, ...newPills];
    });
    setActivePills(prev => {
      const n = new Set(prev);
      pills.forEach(p => n.add(p.id));
      return n;
    });
  }, []);

  // ── Payload pills ────────────────────────────────────────────────────────

  const togglePill = useCallback((id: string) => {
    setActivePills(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }, []);

  // Build add-field search results: schema props + free text fallback
  const addFieldResults = useMemo(() => {
    if (!addFieldSearch.trim()) return [];
    const lower = addFieldSearch.toLowerCase();
    if (schemaProperties.length > 0) {
      return schemaProperties
        .filter(p => p.label.toLowerCase().includes(lower) || p.name.toLowerCase().includes(lower))
        .slice(0, 12)
        .map(p => ({ id: p.name, label: p.label }));
    }
    // Free-text entry when no schema
    return [{ id: addFieldSearch.trim().toLowerCase().replace(/\s+/g, '_'), label: addFieldSearch.trim() }];
  }, [addFieldSearch, schemaProperties]);

  const commitNewField = useCallback((pill: FieldPill) => {
    setExtraPills(prev => prev.some(p => p.id === pill.id) ? prev : [...prev, pill]);
    setActivePills(prev => new Set([...prev, pill.id]));
    setAddFieldSearch(''); setAddingField(false);
  }, []);

  // ── Save ─────────────────────────────────────────────────────────────────

  const handleSave = useCallback(() => {
    if (!compiled) return;
    onSave(buildNodeData(compiled, prompt, activePills, extraPills.map(p => p.id)));
  }, [compiled, prompt, activePills, extraPills, onSave]);

  // ── Pill list ─────────────────────────────────────────────────────────────

  const currentCard = TYPE_CARDS.find(c => c.kind === kind)!;
  const pills: FieldPill[] = useMemo(() => {
    const base = [...IDLE_PILLS[kind]];
    extraPills.forEach(ep => { if (!base.some(b => b.id === ep.id)) base.push(ep); });
    return base;
  }, [kind, extraPills]);

  // Add-field popover open state
  const [addFieldPopOpen, setAddFieldPopOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        overlayClassName="bg-[#594CE8]/[0.06] backdrop-blur-[6px]"
        className={cn(
          'sm:max-w-2xl p-0 gap-0 overflow-hidden rounded-ds-16 border-0',
          'bg-white',
          'shadow-[0_2px_4px_rgba(0,0,0,0.04),_0_8px_20px_rgba(0,0,0,0.08),_0_24px_56px_rgba(0,0,0,0.13)]',
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-border/30">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-ds-12 bg-[#594CE8]/10 border border-[#594CE8]/20 flex items-center justify-center shrink-0">
              <CustomBoltIcon className="h-5 w-5" color="#594CE8" />
            </div>
            <div>
              <DialogTitle className="text-sm font-semibold text-foreground leading-tight">Configure Trigger</DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Instruct Vee on when to run this STAR agent.</p>
            </div>
          </div>
        </div>

        <div className="px-6 py-5 space-y-5 max-h-[80vh] overflow-y-auto">

          {/* Type cards — DS §8.5 selected-card pattern.
              `relative overflow-hidden` is required so the corner badge
              tucks flush into the rounded corner. The Trigger modal
              retains its #594CE8 violet-purple accent (established for
              trigger surfaces) rather than the DS accent violet, so we
              pass the matching colour through to the badge. */}
          <div className="grid grid-cols-3 gap-3">
            {TYPE_CARDS.map(({ kind: k, icon: Icon, title, description }) => {
              const isSelected = kind === k;
              return (
                <button
                  key={k}
                  onClick={() => handleKindChange(k)}
                  className={cn(
                    'relative overflow-hidden rounded-ds-12 border p-4 text-left transition-all duration-150',
                    isSelected
                      ? 'border-[#594CE8]/50 bg-[#594CE8]/5 shadow-[0_2px_8px_rgba(124,58,237,0.12)]'
                      : 'border-border/60 bg-white hover:border-[#594CE8]/30 hover:shadow-sm shadow-[0_1px_3px_rgba(0,0,0,0.04)]'
                  )}
                >
                  {isSelected && <SelectedCornerBadge color="#594CE8" />}
                  <Icon className={cn('h-5 w-5 mb-2', isSelected ? 'text-[#594CE8]' : 'text-muted-foreground')} />
                  <p className={cn('text-xs font-semibold', isSelected ? 'text-[#594CE8]' : 'text-foreground')}>{title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{description}</p>
                </button>
              );
            })}
          </div>

          {/* Compiled success banner */}
          {compiled && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <VeeCircleCheck className="h-3.5 w-3.5 text-[#52c49d]" />
                <MetaLabel>Compiled Successfully</MetaLabel>
              </div>
              <button onClick={handleEditPrompt} className="flex items-center gap-1 text-[11px] font-normal text-[#594CE8] hover:text-[#594CE8] transition-colors">
                <Pencil className="h-3 w-3" style={{ strokeWidth: 1.5 }} />
                Edit Request
              </button>
            </div>
          )}

          {/* Textarea (idle) */}
          {!compiled && !compiling && (
            <div className="rounded-ds-12 border border-border/50 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04),_0_4px_12px_rgba(0,0,0,0.04)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <CustomSparklesIcon className="h-3.5 w-3.5" color="#594CE8" />
                  <MetaLabel>Describe Trigger</MetaLabel>
                </div>
                {prompt.trim() && (
                  <span className="text-[11px] text-muted-foreground">
                    Press <kbd className="px-1.5 py-0.5 rounded border border-border bg-muted text-[10px] font-mono">Enter</kbd> to generate
                  </span>
                )}
              </div>
              <textarea
                ref={textareaRef}
                value={prompt}
                onChange={e => setPrompt(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={currentCard.placeholder}
                rows={3}
                className="w-full resize-none text-xs text-foreground bg-transparent outline-none placeholder:text-muted-foreground/50 leading-relaxed"
              />
              <p className="text-[10px] text-muted-foreground">
                <kbd className="px-1 py-0.5 rounded border border-border text-[10px] font-mono bg-muted">Enter</kbd> to generate · <kbd className="px-1 py-0.5 rounded border border-border text-[10px] font-mono bg-muted">Shift+Enter</kbd> for new line
              </p>
            </div>
          )}

          {/* Compiling spinner */}
          {compiling && (
            <div className="flex items-center justify-center py-6 gap-3 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-[#594CE8]" />
              Compiling your trigger logic…
            </div>
          )}

          {/* Compiled output */}
          {compiled && !compiling && (
            <>
              {compiled.kind === 'system_change' && (
                <CompiledSystemChange data={compiled.data} actions={scActions} />
              )}
              {compiled.kind === 'schedule' && (
                <CompiledSchedule data={compiled.data} actions={schedActions} />
              )}
              {compiled.kind === 'webhook' && (
                <CompiledWebhook data={compiled.data} onCatchPills={handleWebhookCatchPills} />
              )}
            </>
          )}

          {/* Data Sent to Next Agent */}
          <div className="space-y-2.5 border-t border-border/30 pt-4">
            <div className="flex items-center justify-between">
              <MetaLabel>Data Sent to Next Agent</MetaLabel>
              <p className="text-[10px] text-muted-foreground">Variables passed to the Think node</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {pills.map(pill => {
                const isActive = activePills.has(pill.id);
                return (
                  <button
                    key={pill.id}
                    onClick={() => compiled && togglePill(pill.id)}
                    className={cn(
                      'px-3 py-1.5 rounded-full text-xs font-medium border transition-all duration-100',
                      compiled
                        ? isActive
                          ? 'border-[#594CE8] bg-[#594CE8]/[0.08] text-[#594CE8] cursor-pointer hover:bg-[#594CE8]/15'
                          : 'border-border bg-white text-muted-foreground cursor-pointer hover:border-[#594CE8]/40'
                        : 'border-border bg-white text-muted-foreground cursor-default'
                    )}
                  >
                    {pill.label}
                  </button>
                );
              })}

              {/* + Add Field */}
              {compiled && !addingField && (
                <Popover open={addFieldPopOpen} onOpenChange={setAddFieldPopOpen}>
                  <PopoverTrigger asChild>
                    <button className="px-3 py-1.5 rounded-full text-xs font-medium border border-dashed border-border text-muted-foreground hover:border-[#594CE8]/50 hover:text-[#594CE8] transition-all duration-100 flex items-center gap-1">
                      <Plus className="h-3 w-3" />
                      Add Field
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="p-0 w-64 shadow-card" align="start">
                    <div className="flex items-center gap-2 px-3 py-2 border-b border-border">
                      <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                      <input
                        autoFocus
                        ref={addFieldRef}
                        value={addFieldSearch}
                        onChange={e => setAddFieldSearch(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter' && addFieldSearch.trim()) {
                            const top = addFieldResults[0];
                            if (top) { commitNewField(top); setAddFieldPopOpen(false); }
                          }
                          if (e.key === 'Escape') { setAddFieldSearch(''); setAddFieldPopOpen(false); }
                        }}
                        placeholder={schemaProperties.length > 0 ? 'Search CRM properties…' : 'Field name…'}
                        className="flex-1 text-xs outline-none bg-transparent placeholder:text-muted-foreground/50"
                      />
                      {schemaLoading && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground shrink-0" />}
                    </div>
                    {addFieldSearch.trim() ? (
                      <div className="max-h-48 overflow-y-auto py-1">
                        {addFieldResults.length === 0 ? (
                          <p className="px-3 py-2 text-xs text-muted-foreground">No matches</p>
                        ) : addFieldResults.map(r => (
                          <button
                            key={r.id}
                            onClick={() => { commitNewField(r); setAddFieldPopOpen(false); }}
                            className="flex w-full items-center px-3 py-2 text-xs hover:bg-muted transition-colors text-left gap-2"
                          >
                            {r.label}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="px-3 py-3 text-xs text-muted-foreground">
                        {schemaProperties.length > 0
                          ? `${schemaProperties.length} properties loaded from CRM. Start typing to search.`
                          : 'Type a field name to add it.'}
                      </p>
                    )}
                  </PopoverContent>
                </Popover>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-border/30 bg-white/80 backdrop-blur-sm shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[#52c49d]" />
            <MetaLabel>Ready</MetaLabel>
          </div>
          <div className="flex items-center gap-2.5">
            <Button variant="ghost" onClick={onClose} className="text-muted-foreground text-xs h-9">Cancel</Button>
            <Button
              onClick={handleSave}
              disabled={!compiled}
              className="bg-primary hover:bg-primary/90 text-primary-foreground min-w-[120px] h-9 rounded-[999px] text-xs font-semibold shadow-[0_2px_8px_rgba(89,76,232,0.3)]"
            >
              Save Trigger
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
