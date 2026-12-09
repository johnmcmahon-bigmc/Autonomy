import { useState, useEffect } from 'react';
import type { Node } from '@xyflow/react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { X, Bell, Hand, Mail, AlertCircle, Clock, User, MessageSquare, ChevronDown, Eye } from "@/components/icons/ds";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { HumanInTheLoopIcon, CustomBoltIcon } from './icons/FlowIcons';
import { ThinkPillEditor } from './ThinkPillEditor';
import { getNodeLogo } from '@/lib/integrationIcons';
import type { CanvasVariable } from '@/lib/variableResolver';
import type { Segment } from '@/types/thinkNode';
import { cn } from '@/lib/utils';

// ── Types ─────────────────────────────────────────────────────────────────────

type AutonomyLevel = 'auto' | 'notify' | 'approve';
type ReviewSurface = 'slack' | 'teams' | 'email';
type FallbackAction = 'auto_approve' | 'cancel_run';
type TimeoutUnit = 'hours' | 'days';

export interface GatekeeperConfig {
  autonomyLevel: AutonomyLevel;
  surface: ReviewSurface;
  slackChannel: string;
  slackGroup: string;
  teamsWebhook: string;
  emailRecipients: string;
  messageSegments: Segment[];
  timeoutValue: number;
  timeoutUnit: TimeoutUnit;
  fallbackAction: FallbackAction;
  rejectionBrief: string;
  rejectionFeedback: boolean;
  reviewCriteria: string;
}

interface GatekeeperNodeModalProps {
  node: Node | null;
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

// ── Gatekeeper tokens for the message composer ───────────────────────────────

const GATEKEEPER_TOKENS: CanvasVariable[] = [
  { group: 'System', label: 'Agent Name', token: '{{gatekeeper.agent_name}}', description: 'The name of the executing agent' },
  { group: 'System', label: 'Approval Context', token: '{{gatekeeper.approval_context}}', description: 'Summary of what needs approval' },
  { group: 'System', label: 'Timestamp', token: '{{gatekeeper.timestamp}}', description: 'Current date and time' },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

const MetaLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
    {children}
  </span>
);

// ── Collapsible Panel (accordion-style) ──────────────────────────────────────

function AccordionPanel({ icon, label, defaultOpen = false, children }: {
  icon: React.ReactNode;
  label: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="w-full flex items-center justify-between rounded-ds-12 border border-border/60 bg-white px-4 py-3 text-left hover:bg-muted/20 transition-colors"
        >
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">{icon}</span>
            <span className="text-sm font-semibold text-foreground">{label}</span>
          </div>
          <ChevronDown className={cn(
            'w-4 h-4 text-muted-foreground transition-transform duration-200',
            open && 'rotate-180',
          )} />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-3">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

const SLACK_CHANNELS = ['#product-enablement', '#gtm-alerts', '#leadership', '#sales', '#marketing', '#general'];

function defaultConfig(raw: Record<string, unknown>): GatekeeperConfig {
  return {
    autonomyLevel:    (raw.autonomyLevel as AutonomyLevel) ?? 'approve',
    surface:          (raw.surface as ReviewSurface) ?? 'slack',
    slackChannel:     (raw.slackChannel as string) ?? '#product-enablement',
    slackGroup:       (raw.slackGroup as string) ?? '',
    teamsWebhook:     (raw.teamsWebhook as string) ?? '',
    emailRecipients:  (raw.emailRecipients as string) ?? '',
    messageSegments:  (raw.messageSegments as Segment[]) ?? [{ type: 'text', value: 'Hi Team, ' }],
    timeoutValue:     (raw.timeoutValue as number) ?? 24,
    timeoutUnit:      (raw.timeoutUnit as TimeoutUnit) ?? 'hours',
    fallbackAction:   (raw.fallbackAction as FallbackAction) ?? 'cancel_run',
    rejectionBrief:   (raw.rejectionBrief as string) ?? '',
    rejectionFeedback:(raw.rejectionFeedback as boolean) ?? false,
    reviewCriteria:   (raw.reviewCriteria as string) ?? '',
  };
}

// ── Autonomy Tile ─────────────────────────────────────────────────────────────

interface TileProps {
  selected: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  description: string;
}

function AutonomyTile({ selected, onClick, icon, label, description }: TileProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex flex-col items-start gap-2 rounded-ds-12 border p-4 text-left transition-all w-full',
        selected
          ? 'border-[#594CE8] bg-[#F5F3FF] shadow-[0_0_0_1px_rgba(217,119,6,0.2)]'
          : 'border-border bg-white hover:border-[#594CE8]/30 hover:bg-[#F5F3FF]/30',
      )}
    >
      <div className={cn(
        'w-9 h-9 rounded-ds-12 flex items-center justify-center transition-colors',
        selected ? 'bg-[#594CE8]/10 text-[#594CE8]' : 'bg-muted/50 text-muted-foreground',
      )}>
        {icon}
      </div>
      <div>
        <p className={cn('text-sm font-bold transition-colors', selected ? 'text-[#594CE8]' : 'text-foreground')}>
          {label}
        </p>
        <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{description}</p>
      </div>
    </button>
  );
}

// ── Slack Logo ────────────────────────────────────────────────────────────────

function SlackLogo({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312zM18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312zM15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z" fill="#c9201d"/>
    </svg>
  );
}

// ── Page Info icon (shared Detail button icon) ────────────────────────────────

function PageInfoIcon({ size = 12 }: { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" width={size} height={size}>
      <path fill="currentColor" d="M17.75 20.5c-1.05 0-1.9375-.3625-2.6625-1.0875C14.3625 18.6875 14 17.8 14 16.75s.3625-1.9375 1.0875-2.6625C15.8125 13.3625 16.7 13 17.75 13s1.9375.3625 2.6625 1.0875C21.1375 14.8125 21.5 15.7 21.5 16.75s-.3625 1.9375-1.0875 2.6625C19.6875 20.1375 18.8 20.5 17.75 20.5Zm0-1.5c.63335 0 1.16665-.21665 1.6-.65.43335-.43335.65-.96665.65-1.6 0-.63335-.21665-1.16665-.65-1.6-.43335-.43335-.96665-.65-1.6-.65-.63335 0-1.16665.21665-1.6.65-.43335.43335-.65.96665-.65 1.6 0 .63335.21665 1.16665.65 1.6.43335.43335.96665.65 1.6.65ZM3 17.5v-1.5h9v1.5H3Zm3.25-6.5c-1.05 0-1.9375-.3625-2.6625-1.0875C2.8625 9.1875 2.5 8.3 2.5 7.25s.3625-1.9375 1.0875-2.6625C4.3125 3.8625 5.2 3.5 6.25 3.5s1.9375.3625 2.6625 1.0875C9.6375 5.3125 10 6.2 10 7.25s-.3625 1.9375-1.0875 2.6625C8.1875 10.6375 7.3 11 6.25 11Zm0-1.5c.63335 0 1.16665-.21665 1.6-.65.43335-.43335.65-.96665.65-1.6 0-.63335-.21665-1.16665-.65-1.6-.43335-.43335-.96665-.65-1.6-.65-.63335 0-1.16665.21665-1.6.65-.433335.43335-.65.96665-.65 1.6 0 .63335.216665 1.16665.65 1.6.43335.43335.96665.65 1.6.65ZM12 8V6.5h9V8H12Z" strokeWidth="0.5"/>
    </svg>
  );
}

// ── MS Teams Logo — uses the shared asset (same as DeliveryNode) ──────────────

function TeamsLogo({ size = 14 }: { size?: number }) {
  const src = getNodeLogo('Teams') ?? getNodeLogo('MS Teams') ?? '';
  return src
    ? <img src={src} alt="MS Teams" width={size} height={size} className="object-contain" />
    : null;
}

// ── Token List Item ───────────────────────────────────────────────────────────

function TokenItem({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground">{icon}</span>
        <span className="text-xs font-medium text-foreground">{label}</span>
      </div>
      <button
        type="button"
        className="w-5 h-5 flex items-center justify-center rounded-full border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
      >
        <span className="text-[11px] font-bold leading-none">+</span>
      </button>
    </div>
  );
}

// ── Main Modal ────────────────────────────────────────────────────────────────

export function GatekeeperNodeModal({ node, open, onClose, onSave }: GatekeeperNodeModalProps) {
  const raw = (node?.data ?? {}) as Record<string, unknown>;
  const [cfg, setCfg] = useState<GatekeeperConfig>(() => defaultConfig(raw));

  useEffect(() => {
    if (node) setCfg(defaultConfig(node.data as Record<string, unknown>));
  }, [node?.id]);

  const patch = <K extends keyof GatekeeperConfig>(key: K, value: GatekeeperConfig[K]) =>
    setCfg(prev => ({ ...prev, [key]: value }));

  function handleSave() {
    if (!node) return;
    onSave(node.id, {
      ...cfg,
      // keep the legacy field name for compatibility with existing GatekeeperNode renderer
      autonomyLevel: cfg.autonomyLevel,
      rejectionFeedback: cfg.rejectionFeedback,
    });
  }

  const showNotifyConfig = cfg.autonomyLevel === 'notify' || cfg.autonomyLevel === 'approve';
  const isApprove = cfg.autonomyLevel === 'approve';

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <DialogContent
        hideCloseButton
        className={cn(
          'sm:max-w-[1080px] p-0 gap-0 overflow-hidden rounded-ds-16 border-0',
          'bg-white',
          'shadow-[0_2px_4px_rgba(0,0,0,0.04),_0_8px_20px_rgba(0,0,0,0.08),_0_24px_56px_rgba(0,0,0,0.14)]',
        )}
      >
        <DialogTitle className="sr-only">Gatekeeper Node Configuration</DialogTitle>
        <DialogDescription className="sr-only">
          Configure autonomy level, notification surface, and approval settings for this Gatekeeper node.
        </DialogDescription>

        <div className="flex h-full">
          {/* ── Left: Main Form ─────────────────────────────────────────────── */}
          <div className="flex-1 flex flex-col min-w-0">

            {/* Header */}
            <div className="px-6 pt-5 pb-4 border-b border-border/30 relative shrink-0">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-ds-12 bg-white shadow-[0_2px_8px_rgba(0,0,0,0.10)] flex items-center justify-center shrink-0">
                  <span className="text-[#594CE8]">
                    <HumanInTheLoopIcon className="w-5 h-5" />
                  </span>
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  <p className="text-[15px] font-black text-foreground tracking-tight">Gatekeeper</p>
                  <span className="text-[10px] font-bold tracking-[0.12em] text-[#594CE8] bg-[#594CE8]/10 border border-[#594CE8]/25 rounded-full px-2 py-0.5 uppercase">
                    Governance
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 hidden sm:block">Govern autonomy and human-in-the-loop review</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="absolute right-4 top-4 w-7 h-7 rounded-full border border-border/60 bg-white flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors shadow-sm"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="overflow-y-auto flex-1" style={{ maxHeight: '72vh' }}>
              <div className="px-6 py-5 flex flex-col gap-6">

                {/* Review Criteria — what should the reviewer check */}
                <div className="rounded-ds-12 border border-border/60 bg-white p-4 flex flex-col gap-2">
                  <MetaLabel>Review Criteria</MetaLabel>
                  <p className="text-[11px] text-muted-foreground leading-snug mb-1">
                    Describe what the reviewer should check before approving. This appears in the Pending Review queue.
                  </p>
                  <textarea
                    value={cfg.reviewCriteria}
                    onChange={e => patch('reviewCriteria', e.target.value)}
                    onKeyDown={e => e.stopPropagation()}
                    placeholder={"e.g. Check the report covers:\n• Competitive landscape analysis\n• Market trends\n• Actionable recommendations"}
                    rows={4}
                    className="w-full rounded-ds-8 border border-border/60 bg-[#F8F8FF]/60 px-3 py-2 text-xs leading-relaxed resize-y focus:outline-none focus:ring-2 focus:ring-[#594CE8]/30 focus:border-[#594CE8] placeholder:text-muted-foreground/50"
                  />
                </div>

                {/* Autonomy Level */}
                <div>
                  <MetaLabel>Autonomy Level</MetaLabel>
                  <div className="grid grid-cols-3 gap-3 mt-2">
                    <AutonomyTile
                      selected={cfg.autonomyLevel === 'auto'}
                      onClick={() => patch('autonomyLevel', 'auto')}
                      icon={<CustomBoltIcon className="w-4 h-4" color="currentColor" />}
                      label="Auto"
                      description="Full autonomy — proceeds automatically."
                    />
                    <AutonomyTile
                      selected={cfg.autonomyLevel === 'notify'}
                      onClick={() => patch('autonomyLevel', 'notify')}
                      icon={<Bell className="w-4 h-4" />}
                      label="Notify"
                      description="Proceeds, then sends a summary."
                    />
                    <AutonomyTile
                      selected={cfg.autonomyLevel === 'approve'}
                      onClick={() => patch('autonomyLevel', 'approve')}
                      icon={<Hand className="w-4 h-4" />}
                      label="Approve"
                      description="Pauses and waits for human approval."
                    />
                  </div>
                </div>

                {/* Notification config — only shown for notify/approve */}
                {showNotifyConfig && (
                  <>
                    {/* Review Request Surface */}
                    <div>
                      <MetaLabel>Review Request Surface</MetaLabel>
                      <div className="grid grid-cols-3 gap-3 mt-2">
                        <AutonomyTile
                          selected={cfg.surface === 'slack'}
                          onClick={() => patch('surface', 'slack')}
                          icon={<img src="/lovable-uploads/slack-icon.svg" alt="Slack" className="w-4 h-4" />}
                          label="Slack"
                          description="Send review requests to a Slack channel."
                        />
                        <AutonomyTile
                          selected={cfg.surface === 'teams'}
                          onClick={() => patch('surface', 'teams')}
                          icon={<img src="/lovable-uploads/teams-icon.svg" alt="MS Teams" className="w-4 h-4" />}
                          label="MS Teams"
                          description="Send review requests via Microsoft Teams."
                        />
                        <AutonomyTile
                          selected={cfg.surface === 'email'}
                          onClick={() => patch('surface', 'email')}
                          icon={<Mail className="w-4 h-4" />}
                          label="Email"
                          description="Send review requests by email."
                        />
                      </div>
                    </div>

                    {/* Configuration — collapsible */}
                    <AccordionPanel
                      icon={cfg.surface === 'slack' ? <SlackLogo size={13} /> : cfg.surface === 'teams' ? <TeamsLogo size={13} /> : <Mail className="w-3.5 h-3.5" />}
                      label={`${cfg.surface === 'slack' ? 'Slack' : cfg.surface === 'teams' ? 'MS Teams' : 'Email'} Configuration`}
                    >
                      <div className="rounded-ds-12 border border-border/70 overflow-hidden">
                        {/* Config header */}
                        <div className="px-4 py-2.5 bg-muted/20 border-b border-border/50 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {cfg.surface === 'slack' && <SlackLogo size={13} />}
                            {cfg.surface === 'teams' && <TeamsLogo size={13} />}
                            {cfg.surface === 'email' && <Mail className="w-3.5 h-3.5 text-muted-foreground" />}
                            <span className="text-[11px] font-black tracking-[0.15em] text-[#918EB1] uppercase">
                              {cfg.surface === 'slack' ? 'Slack' : cfg.surface === 'teams' ? 'MS Teams' : 'Email'} Configuration
                            </span>
                          </div>
                          {(cfg.surface === 'slack' || cfg.surface === 'teams') && (
                            <div className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-[#52c49d] shrink-0" />
                              <span className="text-[10px] font-black uppercase tracking-[0.12em] text-[#676597]">Connected</span>
                              <a
                                href="/integrations"
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Manage integration"
                                className="w-5 h-5 flex items-center justify-center rounded border border-border/60 text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                              >
                                <PageInfoIcon size={11} />
                              </a>
                            </div>
                          )}
                        </div>

                        <div className="px-4 py-4 flex flex-col gap-4">
                          {cfg.surface === 'slack' && (
                            <>
                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <MetaLabel>Channel</MetaLabel>
                                  <div className="relative mt-1.5">
                                    <select
                                      value={cfg.slackChannel}
                                      onChange={e => patch('slackChannel', e.target.value)}
                                      className="w-full h-9 rounded-ds-8 border border-input bg-background px-3 pr-8 text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-ring"
                                    >
                                      {SLACK_CHANNELS.map(ch => (
                                        <option key={ch} value={ch}>{ch}</option>
                                      ))}
                                    </select>
                                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                                  </div>
                                </div>
                                <div>
                                  <MetaLabel>Notification Group</MetaLabel>
                                  <Input
                                    value={cfg.slackGroup}
                                    onChange={e => patch('slackGroup', e.target.value)}
                                    placeholder="@leadership"
                                    className="mt-1.5 h-9 text-sm"
                                  />
                                </div>
                              </div>
                            </>
                          )}

                          {/* MS Teams — uses org integration, no webhook needed */}
                          {cfg.surface === 'teams' && (
                            <div>
                              <MetaLabel>Channel (optional)</MetaLabel>
                              <Input
                                value={cfg.teamsWebhook}
                                onChange={e => patch('teamsWebhook', e.target.value)}
                                placeholder="General — leave blank to use your integration default"
                                className="mt-1.5 h-9 text-sm"
                              />
                              <p className="text-[10px] text-muted-foreground mt-1">
                                Specify a channel name to override your integration's default channel.
                              </p>
                            </div>
                          )}

                          {cfg.surface === 'email' && (
                            <div>
                              <MetaLabel>Recipients</MetaLabel>
                              <Input
                                value={cfg.emailRecipients}
                                onChange={e => patch('emailRecipients', e.target.value)}
                                placeholder="team@company.com, manager@company.com"
                                className="mt-1.5 h-9 text-sm"
                              />
                            </div>
                          )}

                          {/* Message Composer */}
                          <div>
                            <div className="flex items-center gap-1.5 mb-1.5">
                              <MessageSquare className="w-3 h-3 text-[#918EB1]" />
                              <MetaLabel>Message Content</MetaLabel>
                            </div>
                            <ThinkPillEditor
                              resetKey={node?.id}
                              segments={cfg.messageSegments}
                              onChange={segs => patch('messageSegments', segs)}
                              variables={GATEKEEPER_TOKENS}
                              placeholder="Type @ to insert tokens…"
                              rows={4}
                            />
                            <p className="text-[10px] text-muted-foreground mt-1.5">
                              Type <code className="bg-muted px-1 py-0.5 rounded text-[9px]">@</code> to insert a token (Agent Name, Approval Context, Timestamp).
                            </p>
                          </div>
                        </div>
                      </div>
                    </AccordionPanel>

                    {/* Approval Timeout — collapsible */}
                    <AccordionPanel
                      icon={<Clock className="w-3.5 h-3.5" />}
                      label="Approval Timeout"
                    >
                      <div className="grid grid-cols-2 gap-4 items-start">
                        <div>
                          <div className="h-6 flex items-center mb-2">
                            <MetaLabel>Approval Timeout</MetaLabel>
                          </div>
                          <div className="flex items-center gap-2">
                            <Input
                              type="number"
                              min={1}
                              max={999}
                              value={cfg.timeoutValue}
                              onChange={e => patch('timeoutValue', Math.max(1, parseInt(e.target.value) || 1))}
                              className="w-20 h-9 text-sm text-center font-bold"
                            />
                            <div className="relative flex-1">
                              <select
                                value={cfg.timeoutUnit}
                                onChange={e => patch('timeoutUnit', e.target.value as TimeoutUnit)}
                                className="w-full h-9 rounded-ds-8 border border-input bg-background px-3 pr-8 text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-ring"
                              >
                                <option value="hours">Hours</option>
                                <option value="days">Days</option>
                              </select>
                              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                            </div>
                          </div>
                        </div>

                        <div>
                          <div className="h-6 flex items-center mb-2">
                            <MetaLabel>Fallback Action</MetaLabel>
                          </div>
                          <div className="flex h-9 bg-muted/40 border border-border/40 rounded-ds-8 p-0.5 gap-0.5">
                            <button
                              type="button"
                              onClick={() => patch('fallbackAction', 'auto_approve')}
                              className={cn(
                                'flex-1 text-xs font-black tracking-[0.1em] rounded-md transition-all',
                                cfg.fallbackAction === 'auto_approve'
                                  ? 'bg-white text-[#676597] shadow-sm'
                                  : 'text-[#918EB1] hover:text-foreground',
                              )}
                            >
                              Auto-Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => patch('fallbackAction', 'cancel_run')}
                              className={cn(
                                'flex-1 text-xs font-black tracking-[0.1em] rounded-md transition-all',
                                cfg.fallbackAction === 'cancel_run'
                                  ? 'bg-white text-[#676597] shadow-sm'
                                  : 'text-[#918EB1] hover:text-foreground',
                              )}
                            >
                              Cancel Run
                            </button>
                          </div>
                        </div>
                      </div>
                    </AccordionPanel>
                  </>
                )}

                {/* Rejection Brief — collapsible */}
                <AccordionPanel
                  icon={<svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path fillRule="evenodd" clipRule="evenodd" d="M12.0001 2.75C17.1081 2.75 21.2501 6.891 21.2501 12C21.2501 17.108 17.1081 21.25 12.0001 21.25C6.89112 21.25 2.75012 17.108 2.75012 12C2.75012 6.891 6.89112 2.75 12.0001 2.75Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M11.9952 8.2041V12.6231" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M11.995 15.7959H12.005" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                  label="Rejection Brief"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cfg.rejectionFeedback}
                          onChange={e => patch('rejectionFeedback', e.target.checked)}
                          className="h-3.5 w-3.5 accent-[#594CE8]"
                        />
                        <span className="text-[11px] text-muted-foreground">Enable rejection feedback loop</span>
                      </label>
                    </div>
                    <textarea
                      value={cfg.rejectionBrief}
                      onChange={e => patch('rejectionBrief', e.target.value)}
                      placeholder="Describe what the agent should revise if the output is rejected…"
                      rows={3}
                      className="w-full rounded-ds-12 border border-input bg-background text-sm px-3 py-2.5 leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 placeholder:text-muted-foreground transition-colors"
                    />
                  </div>
                </AccordionPanel>

              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-border/30 bg-white/80 backdrop-blur-sm flex items-center justify-end gap-3 shrink-0">
              <Button variant="outline" size="sm" onClick={onClose} className="h-9 text-xs">
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold min-w-[130px] h-9 rounded-[999px] text-xs shadow-[0_2px_8px_rgba(89,76,232,0.3)]"
              >
                Save Node
              </Button>
            </div>
          </div>

          {/* ── Right: Trust Context Sidebar ────────────────────────────────── */}
          <div className="w-64 shrink-0 border-l border-border/30 bg-[#F8F8FF] flex flex-col gap-4 px-5 py-5 overflow-y-auto">

            {/* Trust Context */}
            <div>
              <div className="flex items-center gap-1.5 mb-3">
                <AlertCircle className="w-3.5 h-3.5 text-muted-foreground" />
                <MetaLabel>Trust Context</MetaLabel>
              </div>
              {showNotifyConfig ? (
                <div className="rounded-ds-12 border border-border/60 bg-white p-3">
                  <div className="flex items-center gap-1.5 mb-2">
                    <span className="w-2 h-2 rounded-full bg-[#52c49d] shrink-0" />
                    <span className="text-[10px] font-black tracking-[0.12em] text-foreground uppercase">Governance Active</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-snug">
                    This node creates a gated entry in the{' '}
                    <span className="font-semibold text-foreground">Act &gt; Human in the Loop</span>{' '}
                    dashboard.
                  </p>
                </div>
              ) : (
                <div className="rounded-ds-12 border border-border/60 bg-white p-3">
                  <div className="flex items-center gap-1.5 mb-2">
                    <span className="w-2 h-2 rounded-full bg-muted-foreground/40 shrink-0" />
                    <span className="text-[10px] font-black tracking-[0.12em] text-muted-foreground uppercase">Governance Inactive</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-snug">
                    Set autonomy to <span className="font-semibold text-foreground">Notify</span> or <span className="font-semibold text-foreground">Approve</span> to activate governance.
                  </p>
                </div>
              )}
            </div>

            {/* Available Data */}
            <div>
              <MetaLabel>Available Data</MetaLabel>
              <div className="mt-2">
                <TokenItem icon={<span className="text-[#594CE8]">✦</span>} label="Agent Name" />
                <TokenItem icon={<AlertCircle className="w-3.5 h-3.5" />} label="Approval Context" />
                <TokenItem icon={<Clock className="w-3.5 h-3.5" />} label="Timestamp" />
              </div>
            </div>

            {/* Behaviour Note — only for Approve */}
            {isApprove && (
              <div className="rounded-ds-12 border border-[#594CE8]/30 bg-[#F5F3FF] p-3">
                <div className="flex items-center gap-1.5 mb-2">
                  <AlertCircle className="w-3.5 h-3.5 text-[#594CE8]" />
                  <span className="text-[10px] font-black tracking-[0.12em] text-[#594CE8] uppercase">Behaviour Note</span>
                </div>
                <p className="text-[11px] text-[#594CE8] leading-snug">
                  Execution will halt until a user approves the payload via the notification sent to{' '}
                  {cfg.surface}.
                </p>
              </div>
            )}

            {/* Notify note */}
            {cfg.autonomyLevel === 'notify' && (
              <div className="rounded-ds-12 border border-[#E1DBFF] bg-[#ECF5FF] p-3">
                <div className="flex items-center gap-1.5 mb-2">
                  <Bell className="w-3.5 h-3.5 text-[#0D4BA8]" />
                  <span className="text-[10px] font-black tracking-[0.12em] text-[#0D4BA8] uppercase">Behaviour Note</span>
                </div>
                <p className="text-[11px] text-[#0D4BA8] leading-snug">
                  Flow executes automatically. A summary notification is sent after completion.
                </p>
              </div>
            )}

          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
