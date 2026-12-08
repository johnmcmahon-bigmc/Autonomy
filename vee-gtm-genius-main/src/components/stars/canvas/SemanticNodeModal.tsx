import { useState, useEffect } from 'react';
import type { Node } from '@xyflow/react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { X, Plus, Trash2, Bell, Info, ChevronRight } from "@/components/icons/ds";
import { PauseCircle } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import {
  IntelligenceIcon, AssetsIcon, DeliveryIcon, HumanInTheLoopIcon,
  DataIcon, RouterIcon, AggregatorIcon, ConditionsIcon,
  LoopIcon, WaitIcon, DataFormatterIcon,
} from './icons/FlowIcons';
import { VariablePicker } from './VariablePicker';
import { getAvailableVariables } from '@/lib/variableResolver';
import { cn } from '@/lib/utils';

// ─────────────────────────────────────────────────────────────────────────────
// NODE META
// ─────────────────────────────────────────────────────────────────────────────

const NODE_META = {
  intelligenceNode:  { label: 'THINK',            subtitle: 'AI-powered reasoning and content generation',   gradient: 'from-[#594CE8] to-[#594CE8]',   iconBg: 'bg-[#594CE8]/30',   Icon: IntelligenceIcon  },
  assetNode:         { label: 'Asset Generation', subtitle: 'Generate videos, slides, documents and more',    gradient: 'from-[#0D4BA8] to-[#0D4BA8]',        iconBg: 'bg-[#0D4BA8]/30',     Icon: AssetsIcon        },
  deliveryNode:      { label: 'Delivery',         subtitle: 'Send output to teams, tools and surfaces',      gradient: 'from-[#0D4BA8] to-[#594CE8]',   iconBg: 'bg-[#0D4BA8]/30',  Icon: DeliveryIcon      },
  gatekeeperNode:    { label: 'Gatekeeper',       subtitle: 'Human-in-the-loop review and approval gate',   gradient: 'from-[#594CE8] to-[#594CE8]',    iconBg: 'bg-[#594CE8]/30',   Icon: HumanInTheLoopIcon },
  dataSourceNode:    { label: 'Data Source',      subtitle: 'Fetch structured data from connected systems', gradient: 'from-[#0D4BA8] to-[#0D4BA8]',     iconBg: 'bg-[#0D4BA8]/30',    Icon: DataIcon          },
  routerNode:        { label: 'Router',           subtitle: 'Conditionally route flow to branches',         gradient: 'from-[#52c49d] to-[#52c49d]',    iconBg: 'bg-[#52c49d]/30', Icon: RouterIcon        },
  aggregatorNode:    { label: 'Aggregator',       subtitle: 'Merge outputs from multiple upstream nodes',   gradient: 'from-[#594CE8] to-[#594CE8]',   iconBg: 'bg-[#594CE8]/30',  Icon: AggregatorIcon    },
  conditionsNode:    { label: 'Conditions',       subtitle: 'Define multi-branch conditional logic',        gradient: 'from-[#c9201d] to-[#c9201d]',       iconBg: 'bg-[#c9201d]/30',    Icon: ConditionsIcon    },
  loopNode:          { label: 'Loop',             subtitle: 'Iterate over a list of items',                 gradient: 'from-[#52c49d] to-[#0D4BA8]',       iconBg: 'bg-[#52c49d]/30',    Icon: LoopIcon          },
  delayNode:         { label: 'Delay',            subtitle: 'Pause execution for a set period',             gradient: 'from-[#676597] to-[#676597]',      iconBg: 'bg-[#676597]/30',   Icon: WaitIcon          },
  dataFormatterNode: { label: 'Data Formatter',   subtitle: 'Transform and reshape data structures',       gradient: 'from-[#0D4BA8] to-[#0D4BA8]',       iconBg: 'bg-[#0D4BA8]/30',    Icon: DataFormatterIcon },
} as const;

type NodeType = keyof typeof NODE_META;

// ─────────────────────────────────────────────────────────────────────────────
// OUTPUT SCHEMA per node type
// ─────────────────────────────────────────────────────────────────────────────

const NODE_OUTPUT: Record<string, { field: string; type: string }[]> = {
  intelligenceNode:  [{ field: 'content', type: 'string' }, { field: 'model', type: 'string' }, { field: 'tokens_used', type: 'number' }],
  assetNode:         [{ field: 'assetUrl', type: 'string' }, { field: 'assetType', type: 'string' }, { field: 'thumbnail?', type: 'string' }],
  deliveryNode:      [{ field: 'status', type: "'delivered'|'queued'" }, { field: 'channel', type: 'string' }, { field: 'recipient?', type: 'string' }],
  gatekeeperNode:    [{ field: 'decision', type: "'approved'|'rejected'" }, { field: 'feedback?', type: 'string' }],
  dataSourceNode:    [{ field: 'issues', type: 'Issue[]' }, { field: 'projects', type: 'Project[]' }],
  routerNode:        [{ field: 'branch', type: "'true'|'false'" }, { field: 'condition_result', type: 'boolean' }],
  aggregatorNode:    [{ field: '[outputKey]', type: 'merged_object' }],
  conditionsNode:    [{ field: 'output', type: 'Record<string, unknown>' }],
  loopNode:          [{ field: 'output', type: 'Record<string, unknown>' }],
  delayNode:         [{ field: 'output', type: 'Record<string, unknown>' }],
  dataFormatterNode: [{ field: 'output', type: 'Record<string, unknown>' }],
};

const NODE_TIP: Record<string, string> = {
  intelligenceNode:  'Configure this THINK node by clicking it — add instruction and model in the dedicated THINK editor.',
  assetNode:         'Connect an Intelligence node upstream to feed AI-generated content directly into asset generation.',
  deliveryNode:      'You can chain multiple Delivery nodes to fan out to several destinations simultaneously.',
  gatekeeperNode:    'Use "Approve" autonomy to ensure a human reviews every output before it reaches customers or CRM.',
  dataSourceNode:    'Fetched data is available to all downstream nodes as typed variables you can reference with @.',
  routerNode:        'Use numeric comparisons like {{hubspot.deal.value}} >= 10000 to route high-value deals to a separate branch.',
  aggregatorNode:    'The aggregated output is accessible downstream via {{[outputKey]}} where outputKey is what you set here.',
  conditionsNode:    'Each branch creates a separate execution path. All branches run independently after the split.',
  loopNode:          'Keep loops small — large lists can increase execution time significantly. Use Max Iterations as a safety cap.',
  delayNode:         'Delays are useful for rate-limiting API calls or spacing out notifications.',
  dataFormatterNode: 'Chain multiple Data Formatter nodes to build a transformation pipeline step by step.',
};

// ─────────────────────────────────────────────────────────────────────────────
// PROPS
// ─────────────────────────────────────────────────────────────────────────────

interface SemanticNodeModalProps {
  node: Node | null;
  nodes: Node[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

// ─────────────────────────────────────────────────────────────────────────────
// SHARED PRIMITIVES
// ─────────────────────────────────────────────────────────────────────────────

function MetaLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none mb-2">
      {children}
    </p>
  );
}

function SectionDivider() {
  return <div className="border-t border-border/50 my-4" />;
}

function InfoBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2 rounded-ds-8 bg-muted/60 border border-border/60 px-3 py-2.5 text-xs text-foreground/70">
      <Info className="w-3.5 h-3.5 mt-0.5 shrink-0 text-muted-foreground" />
      <span>{children}</span>
    </div>
  );
}

interface SelectCardProps {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
  selectedClass?: string;
}
function SelectCard({ selected, onClick, children, className, selectedClass }: SelectCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-ds-8 border px-3 py-2 cursor-pointer text-xs flex flex-col gap-0.5 text-left transition-colors',
        selected ? selectedClass ?? 'border-[#594CE8]/60 bg-[#F5F3FF]/50 dark:bg-[#594CE8]/20' : 'border-border bg-background hover:border-border/80',
        className
      )}
    >
      {children}
    </button>
  );
}

function VarPill({ label }: { label: string }) {
  return (
    <span className="bg-muted/60 border border-border/60 rounded-md px-2 py-0.5 text-[10px] font-mono text-foreground/80">
      {label}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// RIGHT CONTEXT PANE
// ─────────────────────────────────────────────────────────────────────────────

function ContextPane({ nodeType, nodes }: { nodeType: string; nodes: Node[] }) {
  const dataSources = nodes
    .filter(n => n.type === 'dataSourceNode')
    .map(n => (n.data as Record<string, unknown>).source as string)
    .filter(Boolean);

  const variables = getAvailableVariables(dataSources, nodes);
  const outputs = NODE_OUTPUT[nodeType] ?? [{ field: 'output', type: 'Record<string, unknown>' }];
  const tip = NODE_TIP[nodeType] ?? '';

  const flowVars = ['{{upstream_output}}', '{{aggregated_context}}', '{{trigger.payload}}'];

  return (
    <div className="flex flex-col gap-5 px-5 py-5">
      {/* Available inputs */}
      <div>
        <MetaLabel>Available Inputs</MetaLabel>
        <div className="flex flex-wrap gap-1.5">
          {flowVars.map(v => <VarPill key={v} label={v} />)}
          {variables
            .filter(v => v.group !== 'Flow' && v.group !== 'Trigger')
            .map(v => <VarPill key={v.token} label={v.token} />)}
        </div>
        {variables.filter(v => v.group !== 'Flow' && v.group !== 'Trigger').length === 0 && (
          <p className="text-[10px] text-muted-foreground mt-1">Add a Data Source node to see additional variables.</p>
        )}
      </div>

      <SectionDivider />

      {/* Output schema */}
      <div>
        <MetaLabel>Output from this Node</MetaLabel>
        <div className="flex flex-col gap-1">
          {outputs.map(o => (
            <div key={o.field} className="flex items-center gap-2">
              <code className="text-[10px] font-mono bg-muted/60 border border-border/60 rounded px-1.5 py-0.5 text-foreground/80">
                {o.field}
              </code>
              <span className="text-[10px] text-muted-foreground">{o.type}</span>
            </div>
          ))}
        </div>
      </div>

      <SectionDivider />

      {/* Tip */}
      <div>
        <MetaLabel>Tip</MetaLabel>
        <p className="text-xs text-foreground/70 leading-relaxed">{tip}</p>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// LEFT CONFIG PANES per node type
// ─────────────────────────────────────────────────────────────────────────────

// --- INTELLIGENCE -----------------------------------------------------------

// Cost = flat credits per call (PRD §23.4 / §28). Stays in sync with the
// credit_rules table seed and aiTierForModel/creditsForTier in star-executor.
const INTELLIGENCE_MODELS = [
  { id: 'gpt-5.6-sol',             label: 'gpt-5.6-sol',             provider: 'OpenAI', cost: '40 credits' },
  { id: 'gpt-5.6-terra',           label: 'gpt-5.6-terra',           provider: 'OpenAI', cost: '10 credits' },
  { id: 'gpt-5.6-luna',            label: 'gpt-5.6-luna',            provider: 'OpenAI', cost: '2 credits'  },
  { id: 'claude-haiku-4-5-20251001', label: 'claude-haiku-4-5',      provider: 'Claude', cost: '2 credits'  },
  { id: 'claude-sonnet-4-6',       label: 'claude-sonnet-4-6',       provider: 'Claude', cost: '10 credits' },
  { id: 'claude-opus-4-7',         label: 'claude-opus-4-7',         provider: 'Claude', cost: '40 credits' },
  { id: 'gemini-3.1-flash-lite',   label: 'gemini-3.1-flash-lite',   provider: 'Gemini', cost: '2 credits'  },
  { id: 'gemini-3.6-flash',        label: 'gemini-3.6-flash',        provider: 'Gemini', cost: '10 credits' },
  { id: 'gemini-3.1-pro-preview',  label: 'gemini-3.1-pro-preview',  provider: 'Gemini', cost: '40 credits' },
] as const;

function IntelligencePane({
  data,
  onChange,
  variables,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
  variables: ReturnType<typeof getAvailableVariables>;
}) {
  return (
    <div className="flex flex-col gap-4 px-5 py-5">
      <div>
        <MetaLabel>Task Label</MetaLabel>
        <Input
          value={(data.label as string) ?? ''}
          onChange={e => onChange({ label: e.target.value })}
          placeholder="e.g. Generate battle card"
        />
      </div>

      <div>
        <MetaLabel>Model</MetaLabel>
        <div className="grid grid-cols-3 gap-2">
          {INTELLIGENCE_MODELS.map(m => (
            <SelectCard
              key={m.id}
              selected={(data.model as string) === m.id}
              onClick={() => onChange({ model: m.id })}
              selectedClass="border-[#594CE8]/60 bg-[#F5F3FF]/50 dark:bg-[#594CE8]/20"
            >
              <span className="font-semibold text-[11px] text-foreground truncate">{m.label}</span>
              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                {m.provider}
                <span className="ml-auto text-[#594CE8] dark:text-[#594CE8]">{m.cost}</span>
              </span>
            </SelectCard>
          ))}
        </div>
      </div>

      <div>
        <MetaLabel>System Prompt</MetaLabel>
        <VariablePicker
          value={(data.systemPrompt as string) ?? ''}
          onChange={v => onChange({ systemPrompt: v })}
          variables={variables}
          rows={4}
          placeholder="You are an expert GTM strategist…"
        />
      </div>

      <div>
        <MetaLabel>User Prompt</MetaLabel>
        <VariablePicker
          value={(data.userPrompt as string) ?? ''}
          onChange={v => onChange({ userPrompt: v })}
          variables={variables}
          rows={5}
          placeholder="Summarize {{upstream_output}} for the sales team…"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <MetaLabel>Temperature</MetaLabel>
          <span className="text-[11px] text-muted-foreground">
            {((data.temperature as number) ?? 0.7).toFixed(1)} — 0 = precise · 1 = creative
          </span>
        </div>
        <Slider
          min={0}
          max={1}
          step={0.1}
          value={[(data.temperature as number) ?? 0.7]}
          onValueChange={([v]) => onChange({ temperature: v })}
        />
      </div>
    </div>
  );
}

// --- ASSET ------------------------------------------------------------------

const ASSET_TYPES = ['Video', 'Slides', 'Document', 'Report', 'Image'] as const;
const ASSET_GENERATORS = ['HeyGen', 'Gamma', 'OpenAI', 'Claude', 'Gemini'] as const;
type AssetGenerator = typeof ASSET_GENERATORS[number];

function AssetPane({
  data,
  onChange,
  variables,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
  variables: ReturnType<typeof getAvailableVariables>;
}) {
  const tool = (data.tool as AssetGenerator) ?? 'HeyGen';

  return (
    <div className="flex flex-col gap-4 px-5 py-5">
      <div>
        <MetaLabel>Asset Type</MetaLabel>
        <div className="flex flex-wrap gap-2">
          {ASSET_TYPES.map(t => (
            <button
              key={t}
              type="button"
              onClick={() => onChange({ assetType: t })}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                (data.assetType as string) === t
                  ? 'bg-[#0D4BA8]/10 border-[#0D4BA8]/50 text-[#0D4BA8] dark:text-[#0D4BA8]'
                  : 'border-border bg-background text-foreground/70 hover:border-border/80'
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div>
        <MetaLabel>Generator</MetaLabel>
        <div className="grid grid-cols-3 gap-2">
          {ASSET_GENERATORS.map(g => (
            <SelectCard
              key={g}
              selected={tool === g}
              onClick={() => onChange({ tool: g })}
              selectedClass="border-[#0D4BA8]/60 bg-[#ECF5FF]/50 dark:bg-[#0D4BA8]/20"
            >
              <span className="font-semibold text-[11px]">{g}</span>
            </SelectCard>
          ))}
        </div>
      </div>

      <SectionDivider />

      {tool === 'HeyGen' && (
        <>
          <div>
            <MetaLabel>Avatar ID</MetaLabel>
            <Input
              value={(data.avatarId as string) ?? ''}
              onChange={e => onChange({ avatarId: e.target.value })}
              placeholder="heygen-avatar-id"
              className="font-mono text-xs"
            />
          </div>
          <div>
            <MetaLabel>Voice Tone</MetaLabel>
            <Select value={(data.voiceTone as string) ?? ''} onValueChange={v => onChange({ voiceTone: v })}>
              <SelectTrigger className="text-xs"><SelectValue placeholder="Select tone…" /></SelectTrigger>
              <SelectContent>
                {['Professional', 'Casual', 'Enthusiastic', 'Calm', 'Authoritative'].map(t => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <MetaLabel>Script / Prompt</MetaLabel>
            <VariablePicker value={(data.script as string) ?? ''} onChange={v => onChange({ script: v })} variables={variables} rows={4} placeholder="Write the script for your avatar video…" />
          </div>
        </>
      )}

      {tool === 'Gamma' && (
        <>
          <div>
            <MetaLabel>Template ID</MetaLabel>
            <Input value={(data.templateId as string) ?? ''} onChange={e => onChange({ templateId: e.target.value })} placeholder="gamma-template-id" className="font-mono text-xs" />
          </div>
          <div>
            <MetaLabel>Format</MetaLabel>
            <Select value={(data.format as string) ?? ''} onValueChange={v => onChange({ format: v })}>
              <SelectTrigger className="text-xs"><SelectValue placeholder="Select format…" /></SelectTrigger>
              <SelectContent>
                {['Presentation', 'Document', 'Webpage'].map(f => (
                  <SelectItem key={f} value={f}>{f}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <MetaLabel>Content Prompt</MetaLabel>
            <VariablePicker value={(data.contentPrompt as string) ?? ''} onChange={v => onChange({ contentPrompt: v })} variables={variables} rows={4} placeholder="Create a slide deck about {{upstream_output}}…" />
          </div>
        </>
      )}

      {(tool === 'OpenAI' || tool === 'Claude' || tool === 'Gemini') && (
        <>
          <div>
            <MetaLabel>System Prompt</MetaLabel>
            <VariablePicker value={(data.systemPrompt as string) ?? ''} onChange={v => onChange({ systemPrompt: v })} variables={variables} rows={3} placeholder="You are an expert content creator…" />
          </div>
          <div>
            <MetaLabel>User Prompt</MetaLabel>
            <VariablePicker value={(data.userPrompt as string) ?? ''} onChange={v => onChange({ userPrompt: v })} variables={variables} rows={4} placeholder="Generate a {{assetType}} about {{upstream_output}}…" />
          </div>
        </>
      )}

      <SectionDivider />

      <div>
        <MetaLabel>Label</MetaLabel>
        <Input value={(data.label as string) ?? ''} onChange={e => onChange({ label: e.target.value })} placeholder="e.g. Generate demo video" />
      </div>
    </div>
  );
}

// --- DELIVERY ---------------------------------------------------------------

type Channel = 'Slack' | 'Teams' | 'Email' | 'HubSpot' | 'Linear' | 'Jira' | 'Productboard' | 'ProdPad' | 'Notion' | 'Vee';

const CHANNELS: Channel[] = ['Slack', 'Teams', 'Email', 'HubSpot', 'Linear', 'Jira', 'Productboard', 'ProdPad', 'Notion', 'Vee'];

const VEE_SECTIONS = [
  'Sales Enablement', 'Battlecards', 'Positioning Canvas',
  'Messaging House', 'Personas', 'Launch Plans', 'ICP',
] as const;

function ChannelBadge({ channel }: { channel: Channel }) {
  const badges: Record<Channel, React.ReactNode> = {
    Slack:        <span className="w-5 h-5 rounded text-corp-violet-white text-[9px] font-bold flex items-center justify-center" style={{ background: '#594CE8' }}>S</span>,
    Teams:        <span className="w-5 h-5 rounded text-corp-violet-white text-[9px] font-bold flex items-center justify-center" style={{ background: '#594CE8' }}>T</span>,
    Email:        <span className="w-5 h-5 rounded bg-muted flex items-center justify-center"><svg className="w-3 h-3 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M4 4h16v16H4z"/><path d="M4 4l8 8 8-8"/></svg></span>,
    HubSpot:      <span className="w-5 h-5 rounded text-corp-violet-white text-[9px] font-bold flex items-center justify-center" style={{ background: '#594CE8' }}>H</span>,
    Linear:       <span className="w-5 h-5 rounded text-corp-violet-white text-[9px] font-bold flex items-center justify-center" style={{ background: '#594CE8' }}>L</span>,
    Jira:         <span className="w-5 h-5 rounded text-corp-violet-white text-[9px] font-bold flex items-center justify-center" style={{ background: '#0D4BA8' }}>J</span>,
    Productboard: <span className="w-5 h-5 rounded text-corp-violet-white text-[9px] font-bold flex items-center justify-center" style={{ background: '#594CE8' }}>P</span>,
    ProdPad:      <span className="w-5 h-5 rounded text-corp-violet-white text-[9px] font-bold flex items-center justify-center" style={{ background: '#46446C' }}>PP</span>,
    Notion:       <span className="w-5 h-5 rounded text-corp-violet-white text-[9px] font-bold flex items-center justify-center" style={{ background: '#000' }}>N</span>,
    Vee:          <span className="w-5 h-5 rounded bg-[#594CE8] flex items-center justify-center"><svg className="w-3 h-3 text-corp-violet-white" fill="currentColor" viewBox="0 0 24 24"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg></span>,
  };
  return <>{badges[channel]}</>;
}

function DeliveryPane({
  data,
  onChange,
  variables,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
  variables: ReturnType<typeof getAvailableVariables>;
}) {
  const channel = (data.channel as Channel) ?? 'Slack';
  const veeSelected = ((data.veeSections as string[]) ?? []);

  function toggleVeeSection(s: string) {
    const cur = (data.veeSections as string[]) ?? [];
    onChange({ veeSections: cur.includes(s) ? cur.filter(x => x !== s) : [...cur, s] });
  }

  return (
    <div className="flex flex-col gap-4 px-5 py-5">
      <div>
        <MetaLabel>Channel</MetaLabel>
        <div className="grid grid-cols-5 gap-2">
          {CHANNELS.map(c => (
            <button
              key={c}
              type="button"
              onClick={() => onChange({ channel: c })}
              className={cn(
                'rounded-ds-8 border flex flex-col items-center gap-1 py-2 px-1 text-[10px] font-medium transition-colors',
                channel === c
                  ? 'border-[#0D4BA8]/60 bg-[#ECF5FF]/50 dark:bg-[#0D4BA8]/20 text-[#0D4BA8] dark:text-[#0D4BA8]'
                  : 'border-border bg-background text-foreground/70 hover:border-border/80'
              )}
            >
              <ChannelBadge channel={c} />
              <span className="leading-tight text-center">{c}</span>
            </button>
          ))}
        </div>
      </div>

      <SectionDivider />

      {/* Channel-specific config */}
      {(channel === 'Slack' || channel === 'Teams') && (
        <div>
          <MetaLabel>Destination</MetaLabel>
          <Input value={(data.destination as string) ?? ''} onChange={e => onChange({ destination: e.target.value })} placeholder="#channel-name or @user" />
        </div>
      )}

      {channel === 'Email' && (
        <div>
          <MetaLabel>Recipients</MetaLabel>
          <Input value={(data.recipients as string) ?? ''} onChange={e => onChange({ recipients: e.target.value })} placeholder="user@company.com, another@company.com" />
        </div>
      )}

      {channel === 'HubSpot' && (
        <div>
          <MetaLabel>CRM Object</MetaLabel>
          <Select value={(data.hubspotObject as string) ?? ''} onValueChange={v => onChange({ hubspotObject: v })}>
            <SelectTrigger className="text-xs"><SelectValue placeholder="Select object…" /></SelectTrigger>
            <SelectContent>
               <SelectItem value="note_contact">{"Note to CRM — Contact ({{hubspot.contact.id}})"}</SelectItem>
               <SelectItem value="note_deal">{"Note to CRM — Deal ({{hubspot.deal.id}})"}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {channel === 'Linear' && (
        <div className="flex flex-col gap-3">
          <div>
            <MetaLabel>Action</MetaLabel>
            <Select value={(data.linearAction as string) ?? ''} onValueChange={v => onChange({ linearAction: v })}>
              <SelectTrigger className="text-xs"><SelectValue placeholder="Select action…" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="create_issue">Create Issue</SelectItem>
                <SelectItem value="comment">Add Comment</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <MetaLabel>Team / Project</MetaLabel>
            <Input value={(data.linearTeam as string) ?? ''} onChange={e => onChange({ linearTeam: e.target.value })} placeholder="Team or project name" />
          </div>
        </div>
      )}

      {channel === 'Jira' && (
        <div className="flex flex-col gap-3">
          <div>
            <MetaLabel>Action</MetaLabel>
            <Select value={(data.jiraAction as string) ?? ''} onValueChange={v => onChange({ jiraAction: v })}>
              <SelectTrigger className="text-xs"><SelectValue placeholder="Select action…" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="create_issue">Create Issue</SelectItem>
                <SelectItem value="comment">Add Comment</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <MetaLabel>Project Key</MetaLabel>
            <Input value={(data.jiraProject as string) ?? ''} onChange={e => onChange({ jiraProject: e.target.value })} placeholder="e.g. GTM" className="font-mono text-xs" />
          </div>
        </div>
      )}

      {channel === 'Notion' && (
        <div>
          <MetaLabel>Notion Page / Database</MetaLabel>
          <Input value={(data.notionTarget as string) ?? ''} onChange={e => onChange({ notionTarget: e.target.value })} placeholder="Notion page URL or database ID" />
        </div>
      )}

      {channel === 'Vee' && (
        <div className="flex flex-col gap-2">
          <MetaLabel>Vee Sections</MetaLabel>
          <div className="grid grid-cols-2 gap-1.5">
            {VEE_SECTIONS.map(s => (
              <div key={s} className="flex items-center gap-2">
                <Checkbox
                  id={`vee-${s}`}
                  checked={veeSelected.includes(s)}
                  onCheckedChange={() => toggleVeeSection(s)}
                />
                <Label htmlFor={`vee-${s}`} className="text-xs cursor-pointer">{s}</Label>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 mt-1">
            <Checkbox
              id="vee-content-library"
              checked={(data.veeContentLibrary as boolean) ?? false}
              onCheckedChange={v => onChange({ veeContentLibrary: !!v })}
            />
            <Label htmlFor="vee-content-library" className="text-xs cursor-pointer">Auto-register to Content Library</Label>
          </div>
        </div>
      )}

      {(channel === 'Productboard' || channel === 'ProdPad') && (
        <div>
          <MetaLabel>Feature / Note ID (optional)</MetaLabel>
          <Input value={(data.pbId as string) ?? ''} onChange={e => onChange({ pbId: e.target.value })} placeholder="Feature or note ID (optional)" />
        </div>
      )}

      <SectionDivider />

      <div>
        <MetaLabel>Message Body</MetaLabel>
        <VariablePicker
          value={(data.messageBody as string) ?? ''}
          onChange={v => onChange({ messageBody: v })}
          variables={variables}
          rows={5}
          placeholder="Write your message. Use @ to reference upstream data…"
        />
      </div>

      <div>
        <MetaLabel>Label</MetaLabel>
        <Input value={(data.label as string) ?? ''} onChange={e => onChange({ label: e.target.value })} placeholder="e.g. Notify Slack on deal close" />
      </div>
    </div>
  );
}

// --- GATEKEEPER -------------------------------------------------------------

const AUTONOMY_LEVELS = [
  { id: 'auto',    label: 'Auto',    desc: 'No human gate — proceeds automatically',        Icon: VeeCircleCheck },
  { id: 'notify',  label: 'Notify',  desc: 'Sends notification, proceeds without waiting',  Icon: Bell         },
  { id: 'approve', label: 'Approve', desc: 'Pauses and waits for explicit approval',         Icon: PauseCircle  },
] as const;

function GatekeeperPane({
  data,
  onChange,
  variables,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
  variables: ReturnType<typeof getAvailableVariables>;
}) {
  return (
    <div className="flex flex-col gap-4 px-5 py-5">
      <div>
        <MetaLabel>Autonomy Level</MetaLabel>
        <div className="flex gap-2">
          {AUTONOMY_LEVELS.map(({ id, label, desc, Icon }) => (
            <SelectCard
              key={id}
              selected={(data.autonomy as string) === id}
              onClick={() => onChange({ autonomy: id })}
              selectedClass="border-[#594CE8]/60 bg-[#F5F3FF]/50 dark:bg-[#594CE8]/20"
              className="flex-1"
            >
              <div className="flex items-center gap-1.5 mb-0.5">
                <Icon className="w-3.5 h-3.5 text-[#594CE8]" />
                <span className="font-semibold">{label}</span>
              </div>
              <span className="text-[10px] text-muted-foreground leading-snug">{desc}</span>
            </SelectCard>
          ))}
        </div>
      </div>

      <SectionDivider />

      <div>
        <MetaLabel>Rejection Feedback Loop</MetaLabel>
        <p className="text-xs text-foreground/70 mb-3 leading-relaxed">
          When feedback is provided below, a Rejected output handle appears. Connect it to an upstream Intelligence node to enable automatic revision.
        </p>
        <VariablePicker
          label="Rejection Feedback Prompt"
          value={(data.rejectionFeedback as string) ?? ''}
          onChange={v => onChange({ rejectionFeedback: v })}
          variables={variables}
          rows={4}
          placeholder="Describe what to revise when rejected. Use {{upstream_output}} to reference the rejected content…"
        />
      </div>

      <div className="rounded-ds-8 border border-border/60 bg-muted/40 px-3 py-2.5">
        <p className="text-[10px] font-semibold text-muted-foreground mb-1.5">Feedback loop flow</p>
        <div className="flex items-center gap-1.5 text-[11px] text-foreground/70 flex-wrap">
          <span className="bg-background border border-border/60 rounded px-1.5 py-0.5">Reviewer writes critique</span>
          <ChevronRight className="w-3 h-3 text-muted-foreground shrink-0" />
          <span className="bg-background border border-border/60 rounded px-1.5 py-0.5">Intelligence node receives rejection + critique</span>
          <ChevronRight className="w-3 h-3 text-muted-foreground shrink-0" />
          <span className="bg-background border border-border/60 rounded px-1.5 py-0.5">Revised output</span>
        </div>
      </div>
    </div>
  );
}

// --- DATA SOURCE (non-HubSpot) -----------------------------------------------

const NON_HUBSPOT_SOURCES = ['Linear', 'Productboard', 'Stripe', 'Slack', 'Notion', 'Vee'] as const;
type NonHubSpotSource = typeof NON_HUBSPOT_SOURCES[number];

const SOURCE_BADGES: Record<NonHubSpotSource, { bg: string; label: string }> = {
  Linear:       { bg: '#594CE8', label: 'L'  },
  Productboard: { bg: '#594CE8', label: 'P'  },
  Stripe:       { bg: '#594CE8', label: 'S'  },
  Slack:        { bg: '#594CE8', label: 'Sl' },
  Notion:       { bg: '#000',    label: 'N'  },
  Vee:          { bg: '#594CE8', label: 'V'  },
};

const LINEAR_STATUSES = ['Todo', 'In Progress', 'Done', 'Cancelled'] as const;

function DataSourcePane({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const source = (data.source as NonHubSpotSource | 'HubSpot') ?? 'Linear';

  function toggleStatus(s: string) {
    const cur = (data.linearStatuses as string[]) ?? [];
    onChange({ linearStatuses: cur.includes(s) ? cur.filter(x => x !== s) : [...cur, s] });
  }

  function toggleVeeSection(s: string) {
    const cur = (data.veeSections as string[]) ?? [];
    onChange({ veeSections: cur.includes(s) ? cur.filter(x => x !== s) : [...cur, s] });
  }

  return (
    <div className="flex flex-col gap-4 px-5 py-5">
      <div>
        <MetaLabel>Data Source</MetaLabel>
        <div className="grid grid-cols-2 gap-2">
          {NON_HUBSPOT_SOURCES.map(s => {
            const b = SOURCE_BADGES[s];
            return (
              <SelectCard
                key={s}
                selected={source === s}
                onClick={() => onChange({ source: s })}
                selectedClass="border-[#0D4BA8]/60 bg-[#ECF5FF]/50 dark:bg-[#0D4BA8]/20"
                className="flex-row items-center gap-2"
              >
                <span
                  className="w-5 h-5 rounded text-corp-violet-white text-[9px] font-bold flex items-center justify-center shrink-0"
                  style={{ background: b.bg }}
                >
                  {b.label}
                </span>
                <span className="font-medium">{s}</span>
              </SelectCard>
            );
          })}
        </div>
        {source === 'HubSpot' && (
          <InfoBox>
            HubSpot has a dedicated configuration modal. Click the node when source is set to HubSpot.
          </InfoBox>
        )}
      </div>

      <SectionDivider />

      {source === 'Linear' && (
        <>
          <div>
            <MetaLabel>Team</MetaLabel>
            <Select value={(data.linearTeam as string) ?? ''} onValueChange={v => onChange({ linearTeam: v })}>
              <SelectTrigger className="text-xs"><SelectValue placeholder="Select team…" /></SelectTrigger>
              <SelectContent>
                {['Engineering', 'Product', 'Design', 'All'].map(t => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <MetaLabel>Issue Status Filter</MetaLabel>
            <div className="flex flex-wrap gap-1.5">
              {LINEAR_STATUSES.map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => toggleStatus(s)}
                  className={cn(
                    'rounded-full border px-2.5 py-0.5 text-xs transition-colors',
                    ((data.linearStatuses as string[]) ?? []).includes(s)
                      ? 'bg-[#0D4BA8]/10 border-[#0D4BA8]/50 text-[#0D4BA8] dark:text-[#0D4BA8]'
                      : 'border-border text-foreground/70'
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div>
            <MetaLabel>Lookback</MetaLabel>
            <Select value={(data.lookback as string) ?? '30d'} onValueChange={v => onChange({ lookback: v })}>
              <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {['7d', '14d', '30d', '90d', '180d', '365d', 'all'].map(o => (
                  <SelectItem key={o} value={o}>{o === 'all' ? 'All time' : o}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </>
      )}

      {source === 'Productboard' && (
        <>
          <div>
            <MetaLabel>Object Type</MetaLabel>
            <Select value={(data.pbObjectType as string) ?? ''} onValueChange={v => onChange({ pbObjectType: v })}>
              <SelectTrigger className="text-xs"><SelectValue placeholder="Select type…" /></SelectTrigger>
              <SelectContent>
                {['Features', 'Notes', 'Objectives', 'All'].map(t => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <MetaLabel>Status Filter</MetaLabel>
            <Input value={(data.pbStatus as string) ?? ''} onChange={e => onChange({ pbStatus: e.target.value })} placeholder="e.g. In Progress, Shipped" />
          </div>
        </>
      )}

      {source === 'Stripe' && (
        <>
          <div>
            <MetaLabel>Object Type</MetaLabel>
            <Select value={(data.stripeObject as string) ?? ''} onValueChange={v => onChange({ stripeObject: v })}>
              <SelectTrigger className="text-xs"><SelectValue placeholder="Select type…" /></SelectTrigger>
              <SelectContent>
                {['Subscriptions', 'Invoices', 'Customers', 'Revenue'].map(t => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <MetaLabel>Date Range</MetaLabel>
            <Select value={(data.lookback as string) ?? '30d'} onValueChange={v => onChange({ lookback: v })}>
              <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {['7d', '14d', '30d', '90d', '180d', '365d', 'all'].map(o => (
                  <SelectItem key={o} value={o}>{o === 'all' ? 'All time' : o}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </>
      )}

      {source === 'Slack' && (
        <>
          <div>
            <MetaLabel>Channel Name</MetaLabel>
            <Input value={(data.slackChannel as string) ?? ''} onChange={e => onChange({ slackChannel: e.target.value })} placeholder="#channel-name" />
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <MetaLabel>Message Count</MetaLabel>
              <span className="text-[11px] text-muted-foreground">{(data.messageCount as number) ?? 50} messages</span>
            </div>
            <Slider
              min={10}
              max={500}
              step={10}
              value={[(data.messageCount as number) ?? 50]}
              onValueChange={([v]) => onChange({ messageCount: v })}
            />
          </div>
        </>
      )}

      {source === 'Notion' && (
        <>
          <div>
            <MetaLabel>Database URL</MetaLabel>
            <Input value={(data.notionDb as string) ?? ''} onChange={e => onChange({ notionDb: e.target.value })} placeholder="https://notion.so/…" />
          </div>
          <div>
            <MetaLabel>Filter Property</MetaLabel>
            <Input value={(data.notionFilter as string) ?? ''} onChange={e => onChange({ notionFilter: e.target.value })} placeholder="Status, Priority, etc." />
          </div>
        </>
      )}

      {source === 'Vee' && (
        <div>
          <MetaLabel>Vee Sections</MetaLabel>
          <div className="grid grid-cols-2 gap-1.5">
            {VEE_SECTIONS.map(s => (
              <div key={s} className="flex items-center gap-2">
                <Checkbox
                  id={`ds-vee-${s}`}
                  checked={((data.veeSections as string[]) ?? []).includes(s)}
                  onCheckedChange={() => toggleVeeSection(s)}
                />
                <Label htmlFor={`ds-vee-${s}`} className="text-xs cursor-pointer">{s}</Label>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Generic fallback for unsupported sources */}
      {!NON_HUBSPOT_SOURCES.includes(source as NonHubSpotSource) && source !== 'HubSpot' && (
        <>
          <div>
            <div className="flex items-center justify-between mb-2">
              <MetaLabel>Fetch Depth</MetaLabel>
              <span className="text-[11px] text-muted-foreground">{(data.fetchDepth as number) ?? 100}</span>
            </div>
            <Slider min={1} max={500} step={1} value={[(data.fetchDepth as number) ?? 100]} onValueChange={([v]) => onChange({ fetchDepth: v })} />
          </div>
          <div>
            <MetaLabel>Lookback</MetaLabel>
            <Select value={(data.lookback as string) ?? '30d'} onValueChange={v => onChange({ lookback: v })}>
              <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {['7d', '14d', '30d', '90d', '180d', '365d', 'all'].map(o => (
                  <SelectItem key={o} value={o}>{o === 'all' ? 'All time' : o}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </>
      )}
    </div>
  );
}

// --- ROUTER -----------------------------------------------------------------

const OPERATOR_CHEATSHEET = [
  { op: '>',        desc: 'greater than'       },
  { op: '<',        desc: 'less than'          },
  { op: '>=',       desc: 'greater or equal'   },
  { op: '<=',       desc: 'less or equal'      },
  { op: '===',      desc: 'exactly equals'     },
  { op: '!==',      desc: 'not equal'          },
  { op: 'includes', desc: 'string contains'    },
] as const;

function RouterPane({
  data,
  onChange,
  variables,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
  variables: ReturnType<typeof getAvailableVariables>;
}) {
  return (
    <div className="flex flex-col gap-4 px-5 py-5">
      <div>
        <MetaLabel>Label</MetaLabel>
        <Input value={(data.label as string) ?? ''} onChange={e => onChange({ label: e.target.value })} placeholder="e.g. High-value deal check" />
      </div>

      <div>
        <MetaLabel>Condition</MetaLabel>
        <p className="text-xs text-foreground/70 mb-2">Evaluates to true or false, routing to the corresponding branch.</p>
        <VariablePicker
          value={(data.condition as string) ?? ''}
          onChange={v => onChange({ condition: v })}
          variables={variables}
          rows={3}
          placeholder="{{hubspot.deal.value}} >= 10000"
        />
      </div>

      <div>
        <MetaLabel>Operator Reference</MetaLabel>
        <div className="rounded-ds-8 border border-border/60 overflow-hidden">
          <table className="w-full text-[11px]">
            <tbody>
              {OPERATOR_CHEATSHEET.map(({ op, desc }) => (
                <tr key={op} className="border-b border-border/40 last:border-0">
                  <td className="px-2.5 py-1.5 font-mono text-foreground/80 bg-muted/30 w-24">{op}</td>
                  <td className="px-2.5 py-1.5 text-muted-foreground">{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <MetaLabel>Branch Preview</MetaLabel>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-[#52c49d] shrink-0" />
            <span className="text-foreground/70">True branch</span>
            <ChevronRight className="w-3 h-3 text-muted-foreground" />
            <span className="text-muted-foreground text-[10px]">condition is truthy</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-[#c9201d] shrink-0" />
            <span className="text-foreground/70">False branch</span>
            <ChevronRight className="w-3 h-3 text-muted-foreground" />
            <span className="text-muted-foreground text-[10px]">condition is falsy</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// --- AGGREGATOR -------------------------------------------------------------

function AggregatorPane({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const outputKey = (data.outputKey as string) ?? 'aggregated_context';
  return (
    <div className="flex flex-col gap-4 px-5 py-5">
      <div>
        <MetaLabel>Label</MetaLabel>
        <Input value={(data.label as string) ?? ''} onChange={e => onChange({ label: e.target.value })} placeholder="e.g. Merge competitive intel" />
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <MetaLabel>Input Count</MetaLabel>
          <span className="text-[11px] text-muted-foreground">{(data.inputCount as number) ?? 2} inputs</span>
        </div>
        <Slider
          min={2}
          max={5}
          step={1}
          value={[(data.inputCount as number) ?? 2]}
          onValueChange={([v]) => onChange({ inputCount: v })}
        />
      </div>

      <div>
        <MetaLabel>Output Key</MetaLabel>
        <Input
          value={outputKey}
          onChange={e => onChange({ outputKey: e.target.value })}
          placeholder="aggregated_context"
          className="font-mono text-xs"
        />
      </div>

      <InfoBox>
        Reference downstream as <code className="font-mono bg-muted px-1 rounded text-[10px]">{`{{${outputKey || 'outputKey'}}}`}</code>
      </InfoBox>
    </div>
  );
}

// --- CONDITIONS -------------------------------------------------------------

interface Branch {
  id: string;
  label: string;
  condition: string;
}

function ConditionsPane({
  data,
  onChange,
  variables,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
  variables: ReturnType<typeof getAvailableVariables>;
}) {
  const branches: Branch[] = (data.branches as Branch[]) ?? [
    { id: '1', label: 'Branch 1', condition: '' },
    { id: '2', label: 'Branch 2', condition: '' },
  ];

  function updateBranch(id: string, patch: Partial<Branch>) {
    onChange({ branches: branches.map(b => b.id === id ? { ...b, ...patch } : b) });
  }

  function addBranch() {
    onChange({ branches: [...branches, { id: Date.now().toString(), label: `Branch ${branches.length + 1}`, condition: '' }] });
  }

  function removeBranch(id: string) {
    if (branches.length <= 2) return;
    onChange({ branches: branches.filter(b => b.id !== id) });
  }

  return (
    <div className="flex flex-col gap-4 px-5 py-5">
      <div>
        <MetaLabel>Label</MetaLabel>
        <Input value={(data.label as string) ?? ''} onChange={e => onChange({ label: e.target.value })} placeholder="e.g. Route by deal type" />
      </div>

      <div>
        <MetaLabel>Branches</MetaLabel>
        <p className="text-xs text-foreground/70 mb-3">Add conditions for each output branch.</p>
        <div className="flex flex-col gap-3">
          {branches.map((branch, idx) => (
            <div key={branch.id} className="rounded-ds-8 border border-border/60 p-3 flex flex-col gap-2 bg-muted/20">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold text-muted-foreground shrink-0">#{idx + 1}</span>
                <Input
                  value={branch.label}
                  onChange={e => updateBranch(branch.id, { label: e.target.value })}
                  placeholder="Branch label"
                  className="text-xs h-7"
                />
                <button
                  type="button"
                  onClick={() => removeBranch(branch.id)}
                  disabled={branches.length <= 2}
                  className="p-1 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <VariablePicker
                value={branch.condition}
                onChange={v => updateBranch(branch.id, { condition: v })}
                variables={variables}
                rows={2}
                placeholder="condition expression…"
              />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={addBranch}
          className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Branch
        </button>
      </div>
    </div>
  );
}

// --- LOOP -------------------------------------------------------------------

function LoopPane({
  data,
  onChange,
  variables,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
  variables: ReturnType<typeof getAvailableVariables>;
}) {
  return (
    <div className="flex flex-col gap-4 px-5 py-5">
      <div>
        <MetaLabel>Label</MetaLabel>
        <Input value={(data.label as string) ?? ''} onChange={e => onChange({ label: e.target.value })} placeholder="e.g. Loop over deals" />
      </div>

      <div>
        <MetaLabel>Input List</MetaLabel>
        <VariablePicker
          value={(data.inputList as string) ?? ''}
          onChange={v => onChange({ inputList: v })}
          variables={variables}
          rows={2}
          placeholder="{{hubspot.crm_deals}} — must be an array"
        />
      </div>

      <div>
        <MetaLabel>Iterator Variable</MetaLabel>
        <Input
          value={(data.iteratorVar as string) ?? 'item'}
          onChange={e => onChange({ iteratorVar: e.target.value })}
          placeholder="item"
          className="font-mono text-xs"
        />
        <p className="text-[10px] text-muted-foreground mt-1">
          Each item accessed as <code className="font-mono bg-muted px-1 rounded">{'{{item.field_name}}'}</code>
        </p>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <MetaLabel>Max Iterations</MetaLabel>
          <span className="text-[11px] text-muted-foreground">{(data.maxIterations as number) ?? 25}</span>
        </div>
        <Slider
          min={1}
          max={100}
          step={1}
          value={[(data.maxIterations as number) ?? 25]}
          onValueChange={([v]) => onChange({ maxIterations: v })}
        />
      </div>
    </div>
  );
}

// --- DELAY ------------------------------------------------------------------

function DelayPane({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  return (
    <div className="flex flex-col gap-4 px-5 py-5">
      <div>
        <MetaLabel>Delay Duration</MetaLabel>
        <div className="flex gap-2">
          <Input
            type="number"
            min={1}
            value={(data.delayAmount as number) ?? 5}
            onChange={e => onChange({ delayAmount: parseInt(e.target.value, 10) || 1 })}
            className="w-24 text-xs"
          />
          <Select value={(data.delayUnit as string) ?? 'minutes'} onValueChange={v => onChange({ delayUnit: v })}>
            <SelectTrigger className="text-xs flex-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="minutes">Minutes</SelectItem>
              <SelectItem value="hours">Hours</SelectItem>
              <SelectItem value="days">Days</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <MetaLabel>Label</MetaLabel>
        <Input value={(data.label as string) ?? ''} onChange={e => onChange({ label: e.target.value })} placeholder="e.g. Wait 24 hours before follow-up" />
      </div>

      <InfoBox>
        The workflow pauses here before continuing to the next node.
      </InfoBox>
    </div>
  );
}

// --- DATA FORMATTER ---------------------------------------------------------

const TRANSFORMATIONS = [
  'JSON Parse',
  'JSON Stringify',
  'Filter Array',
  'Map Array',
  'Extract Field',
  'Merge Objects',
  'Sort Array',
] as const;
type Transformation = typeof TRANSFORMATIONS[number];

const TRANSFORMATION_HELP: Record<Transformation, { input: string; output: string }> = {
  'JSON Parse':      { input: '"{\"key\":\"value\"}"',   output: '{ key: "value" }' },
  'JSON Stringify':  { input: '{ key: "value" }',         output: '"{\\"key\\":\\"value\\"}"' },
  'Filter Array':    { input: '[{…}, {…}]',               output: '[{…}] — items where expression is true' },
  'Map Array':       { input: '[{…}, {…}]',               output: '[mapped_value, …]' },
  'Extract Field':   { input: '{ deal: { value: 500 } }', output: '500' },
  'Merge Objects':   { input: '{ a: 1 }, { b: 2 }',       output: '{ a: 1, b: 2 }' },
  'Sort Array':      { input: '[{…}, {…}]',               output: '[{…}, {…}] — sorted by expression' },
};

function DataFormatterPane({
  data,
  onChange,
  variables,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
  variables: ReturnType<typeof getAvailableVariables>;
}) {
  const transformation = (data.transformation as Transformation) ?? 'Extract Field';
  const help = TRANSFORMATION_HELP[transformation];

  return (
    <div className="flex flex-col gap-4 px-5 py-5">
      <div>
        <MetaLabel>Label</MetaLabel>
        <Input value={(data.label as string) ?? ''} onChange={e => onChange({ label: e.target.value })} placeholder="e.g. Extract deal values" />
      </div>

      <div>
        <MetaLabel>Transformation</MetaLabel>
        <Select value={transformation} onValueChange={v => onChange({ transformation: v as Transformation })}>
          <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            {TRANSFORMATIONS.map(t => (
              <SelectItem key={t} value={t}>{t}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <MetaLabel>Input</MetaLabel>
        <VariablePicker
          value={(data.formatterInput as string) ?? ''}
          onChange={v => onChange({ formatterInput: v })}
          variables={variables}
          rows={2}
          placeholder="{{upstream_output}}"
        />
      </div>

      <div>
        <MetaLabel>Expression / Key</MetaLabel>
        <Input
          value={(data.expression as string) ?? ''}
          onChange={e => onChange({ expression: e.target.value })}
          placeholder="e.g. item.deal_value for Extract Field"
          className="font-mono text-xs"
        />
      </div>

      {help && (
        <div className="rounded-ds-8 border border-border/60 overflow-hidden text-[11px]">
          <div className="bg-muted/40 px-3 py-1.5 border-b border-border/40 font-semibold text-muted-foreground text-[10px] uppercase tracking-wide">
            {transformation} — expected format
          </div>
          <div className="px-3 py-2 flex flex-col gap-1">
            <div className="flex items-start gap-2">
              <span className="text-muted-foreground w-12 shrink-0">Input</span>
              <code className="font-mono text-foreground/80 text-[10px] bg-muted/60 rounded px-1.5 py-0.5">{help.input}</code>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-muted-foreground w-12 shrink-0">Output</span>
              <code className="font-mono text-foreground/80 text-[10px] bg-muted/60 rounded px-1.5 py-0.5">{help.output}</code>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN MODAL
// ─────────────────────────────────────────────────────────────────────────────

export function SemanticNodeModal({ node, nodes, open, onClose, onSave }: SemanticNodeModalProps) {
  const [localData, setLocalData] = useState<Record<string, unknown>>({});

  useEffect(() => {
    if (node) {
      setLocalData((node.data as Record<string, unknown>) ?? {});
    }
  }, [node]);

  if (!node) return null;

  const nodeType = (node.type ?? '') as NodeType;
  const meta = NODE_META[nodeType];

  if (!meta) return null;

  const { label, subtitle, gradient, iconBg, Icon } = meta;

  const dataSources = nodes
    .filter(n => n.type === 'dataSourceNode')
    .map(n => (n.data as Record<string, unknown>).source as string)
    .filter(Boolean);
  const variables = getAvailableVariables(dataSources, nodes);

  function patch(updates: Record<string, unknown>) {
    setLocalData(prev => ({ ...prev, ...updates }));
  }

  function handleSave() {
    onSave(node!.id, localData);
    onClose();
  }

  function renderConfigPane() {
    switch (nodeType) {
      case 'intelligenceNode':
        return <IntelligencePane data={localData} onChange={patch} variables={variables} />;
      case 'assetNode':
        return <AssetPane data={localData} onChange={patch} variables={variables} />;
      case 'deliveryNode':
        return <DeliveryPane data={localData} onChange={patch} variables={variables} />;
      case 'gatekeeperNode':
        return <GatekeeperPane data={localData} onChange={patch} variables={variables} />;
      case 'routerNode':
        return null; // handled by RouterNodeModal
      case 'aggregatorNode':
        return <AggregatorPane data={localData} onChange={patch} />;
      case 'conditionsNode':
        return <ConditionsPane data={localData} onChange={patch} variables={variables} />;
      case 'loopNode':
        return <LoopPane data={localData} onChange={patch} variables={variables} />;
      case 'delayNode':
        return <DelayPane data={localData} onChange={patch} />;
      case 'dataFormatterNode':
        return <DataFormatterPane data={localData} onChange={patch} variables={variables} />;
      default:
        return (
          <div className="px-5 py-5 text-sm text-muted-foreground">
            No configuration available for this node type.
          </div>
        );
    }
  }

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent hideCloseButton className="p-0 gap-0 max-w-4xl overflow-hidden rounded-ds-16">
        {/* ── Header ── */}
        <div className={cn('relative bg-gradient-to-r px-6 py-5 flex items-start gap-4', gradient)}>
          <div className={cn('rounded-ds-12 p-2.5 shrink-0', iconBg)}>
            <Icon className="w-5 h-5 text-corp-violet-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-bold text-corp-violet-white leading-tight">{label}</h2>
            <p className="text-sm text-corp-violet-white/70 mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-ds-8 p-1.5 text-corp-violet-white/70 hover:text-corp-violet-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── Body ── */}
        <div className="flex divide-x divide-border/50" style={{ maxHeight: '75vh' }}>
          {/* Left config pane */}
          <div className="flex-[3] overflow-y-auto">
            {renderConfigPane()}
          </div>

          {/* Right context pane */}
          <div className="flex-[2] overflow-y-auto bg-muted/20">
            <ContextPane nodeType={nodeType} nodes={nodes} />
          </div>
        </div>

        {/* ── Footer ── */}
        <div className="border-t border-border/60 px-6 py-4 flex items-center justify-end gap-3">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSave} className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-[999px]">
            Save Changes
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
