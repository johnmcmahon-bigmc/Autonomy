import { useEffect, useState, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Database, Cpu, Send, ArrowRight, Check } from "@/components/icons/ds";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { STAR_TEMPLATES } from './StarTemplates';
import { directionShortLabels, directionColors } from './starUtils';
import type { StarDirection, StarTriggerType, StarAutonomyLevel, ActionChainStep, StarTemplate } from '@/types/stars';

// Direction-aware context options
const CONTEXT_OPTIONS_BY_DIRECTION: Record<StarDirection, { id: string; label: string; description: string }[]> = {
  sales_to_product: [
    { id: 'crm_deals', label: 'CRM Deal Data', description: 'Win/loss reasons, deal stages, revenue' },
    { id: 'closed_lost', label: 'Closed-Lost Reasons', description: 'Why deals were lost' },
    { id: 'competitors', label: 'Competitor Mentions', description: 'Competitors cited in lost deals' },
    { id: 'personas', label: 'Buyer Personas', description: 'Who was involved in deals' },
    { id: 'objections', label: 'Sales Objections', description: 'Common objections from prospects' },
  ],
  product_to_sales: [
    { id: 'releases', label: 'Recent Releases', description: 'New features and updates' },
    { id: 'features', label: 'Feature Details', description: 'Capabilities and specs' },
    { id: 'positioning', label: 'Positioning', description: 'Value props and differentiators' },
    { id: 'personas', label: 'Target Personas', description: 'Who benefits from this' },
    { id: 'competitors', label: 'Competitive Context', description: 'How this compares' },
    { id: 'messaging', label: 'Messaging', description: 'Approved talking points' },
  ],
  marketing_to_product: [
    { id: 'competitors', label: 'Competitor Intel', description: 'Market moves and signals' },
    { id: 'market_trends', label: 'Market Trends', description: 'SEO, content, and market data' },
    { id: 'content_performance', label: 'Content Performance', description: 'What content resonates' },
    { id: 'personas', label: 'Audience Insights', description: 'Engagement by persona' },
  ],
  product_to_marketing: [
    { id: 'releases', label: 'Releases & Roadmap', description: 'What\'s shipping' },
    { id: 'features', label: 'Feature Details', description: 'Technical capabilities' },
    { id: 'positioning', label: 'Positioning', description: 'Strategic narrative' },
    { id: 'personas', label: 'Target Personas', description: 'Priority audiences' },
    { id: 'messaging', label: 'Messaging House', description: 'Core messaging framework' },
  ],
  cross_functional: [
    { id: 'personas', label: 'Buyer Personas', description: 'Key personas' },
    { id: 'competitors', label: 'Competitors', description: 'Competitive landscape' },
    { id: 'positioning', label: 'Positioning', description: 'Value propositions' },
    { id: 'features', label: 'Features', description: 'Product capabilities' },
    { id: 'releases', label: 'Releases', description: 'Recent launches' },
    { id: 'messaging', label: 'Messaging', description: 'Core messaging' },
  ],
};

// Content generation actions (what to produce)
const CONTENT_ACTIONS_BY_DIRECTION: Record<StarDirection, ActionChainStep[]> = {
  sales_to_product: [
    { type: 'summarize', label: 'Summarize themes & patterns' },
    { type: 'ai_generate', label: 'Generate product insight brief' },
    { type: 'ai_generate', label: 'Create feature request summary' },
  ],
  product_to_sales: [
    { type: 'ai_generate', label: 'Generate sales talking points' },
    { type: 'ai_generate', label: 'Create sales enablement pack' },
    { type: 'update_battlecards', label: 'Update battlecards' },
    { type: 'ai_generate', label: 'Generate objection handlers' },
  ],
  marketing_to_product: [
    { type: 'summarize', label: 'Summarize competitor changes' },
    { type: 'update_battlecards', label: 'Refresh battlecards' },
    { type: 'ai_generate', label: 'Generate positioning update' },
  ],
  product_to_marketing: [
    { type: 'ai_generate', label: 'Generate launch brief' },
    { type: 'ai_generate', label: 'Create content brief' },
    { type: 'ai_generate', label: 'Draft press release' },
  ],
  cross_functional: [
    { type: 'ai_generate', label: 'Generate alignment brief' },
    { type: 'summarize', label: 'Summarize key themes' },
    { type: 'update_battlecards', label: 'Update battlecards' },
  ],
};

// Delivery channel options with descriptions
const DELIVERY_CHANNELS = [
  { id: 'slack', label: 'Slack', description: 'Post to a Slack channel' },
  { id: 'email', label: 'Email', description: 'Send via email digest' },
  { id: 'notion', label: 'Notion', description: 'Create a Notion page' },
  { id: 'productboard', label: 'Productboard', description: 'Push as a note/insight' },
];

const STEP_META = [
  { label: 'Template' },
  { label: 'Basics' },
  { label: 'Trigger' },
  { label: 'Context' },
  { label: 'Actions' },
  { label: 'Delivery' },
];

interface StarFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: {
    name: string;
    description?: string;
    direction: StarDirection;
    trigger_type: StarTriggerType;
    trigger_config?: Record<string, unknown>;
    context_scope?: string[];
    action_chain?: ActionChainStep[];
    autonomy_level: StarAutonomyLevel;
    delivery_channels?: string[];
  }) => void;
  isSubmitting?: boolean;
  initialTemplate?: StarTemplate | null;
}

export function StarFormDialog({ open, onOpenChange, onSubmit, isSubmitting, initialTemplate }: StarFormDialogProps) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [direction, setDirection] = useState<StarDirection>('cross_functional');
  const [triggerType, setTriggerType] = useState<StarTriggerType>('manual');
  const [triggerConfig, setTriggerConfig] = useState<Record<string, unknown>>({});
  const [contextScope, setContextScope] = useState<string[]>([]);
  const [actionChain, setActionChain] = useState<ActionChainStep[]>([]);
  const [autonomyLevel, setAutonomyLevel] = useState<StarAutonomyLevel>('approve');
  const [deliveryChannels, setDeliveryChannels] = useState<string[]>([]);

  const applyTemplate = (template: StarTemplate) => {
    setName(template.name);
    setDescription(template.description);
    setDirection(template.direction);
    setTriggerType(template.trigger_type);
    setTriggerConfig(template.trigger_config);
    setContextScope(template.context_scope);
    setActionChain(template.action_chain);
    setAutonomyLevel(template.autonomy_level);
    setDeliveryChannels(template.delivery_channels);
    setStep(1);
  };

  const reset = () => {
    setStep(0); setName(''); setDescription(''); setDirection('cross_functional');
    setTriggerType('manual'); setTriggerConfig({}); setContextScope([]);
    setActionChain([]); setAutonomyLevel('approve'); setDeliveryChannels([]);
  };

  // Auto-apply when an initial template is provided so the empty-state's
  // "Recommended agents" cards drop the user straight into Step 1 (Basics).
  useEffect(() => {
    if (open && initialTemplate) {
      applyTemplate(initialTemplate);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialTemplate]);

  // When direction changes, reset context and actions that may no longer apply
  const handleDirectionChange = (newDirection: StarDirection) => {
    setDirection(newDirection);
    // Keep only context IDs that exist in the new direction's options
    const validIds = CONTEXT_OPTIONS_BY_DIRECTION[newDirection].map(o => o.id);
    setContextScope(prev => prev.filter(id => validIds.includes(id)));
    // Keep only actions that exist in the new direction
    const validLabels = CONTENT_ACTIONS_BY_DIRECTION[newDirection].map(a => a.label);
    setActionChain(prev => prev.filter(a => validLabels.includes(a.label)));
  };

  const handleSubmit = () => {
    onSubmit({
      name, description, direction,
      trigger_type: triggerType,
      trigger_config: triggerConfig,
      context_scope: contextScope,
      action_chain: actionChain,
      autonomy_level: autonomyLevel,
      delivery_channels: deliveryChannels,
    });
    reset();
  };

  const toggleContext = (id: string) => setContextScope(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]);
  const toggleAction = (action: ActionChainStep) => {
    setActionChain(prev => {
      const exists = prev.find(a => a.label === action.label);
      return exists ? prev.filter(a => a.label !== action.label) : [...prev, action];
    });
  };
  const toggleDelivery = (ch: string) => setDeliveryChannels(prev => prev.includes(ch) ? prev.filter(c => c !== ch) : [...prev, ch]);

  const contextOptions = CONTEXT_OPTIONS_BY_DIRECTION[direction];
  const contentActions = CONTENT_ACTIONS_BY_DIRECTION[direction];

  const steps = [
    // Step 0: Template or blank
    <div key="templates" className="space-y-4">
      <p className="text-sm text-muted-foreground">Start from a template or create from scratch.</p>
      <div className="grid gap-3">
        {STAR_TEMPLATES.map((t, i) => (
          <button
            key={i}
            onClick={() => applyTemplate(t)}
            className="text-left rounded-ds-12 border border-border/40 bg-card p-5 space-y-2 hover:border-primary/30 hover:shadow-card transition-all duration-200"
          >
            <p className="font-semibold text-foreground text-sm leading-tight">{t.name}</p>
            <p className="text-xs text-muted-foreground line-clamp-2 min-h-[2rem]">{t.description}</p>
            <div className="flex items-center gap-1.5 pt-1">
              <Badge variant="outline" className={cn('text-[10px] h-5 px-2 py-0 font-medium', directionColors[t.direction])}>
                {directionShortLabels[t.direction] || t.direction}
              </Badge>
              <Badge variant="secondary" className="text-[10px] h-5 px-2 py-0 capitalize">
                {t.trigger_type}
              </Badge>
            </div>
          </button>
        ))}
      </div>
      <Button variant="outline" className="w-full" onClick={() => setStep(1)}>
        Start from scratch
      </Button>
    </div>,

    // Step 1: Name, description, direction
    <div key="basics" className="space-y-4">
      <div><Label>Name</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Release → Sales Enablement" /></div>
      <div><Label>Description</Label><Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="What does this STAR do?" rows={2} /></div>
      <div>
        <Label>Direction</Label>
        <Select value={direction} onValueChange={v => handleDirectionChange(v as StarDirection)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="product_to_sales">Product → Sales</SelectItem>
            <SelectItem value="sales_to_product">Sales → Product</SelectItem>
            <SelectItem value="marketing_to_product">Marketing → Product</SelectItem>
            <SelectItem value="product_to_marketing">Product → Marketing</SelectItem>
            <SelectItem value="cross_functional">Cross-functional</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>,

    // Step 2: Trigger
    <div key="trigger" className="space-y-4">
      <div>
        <Label>Trigger Type</Label>
        <Select value={triggerType} onValueChange={v => { setTriggerType(v as StarTriggerType); setTriggerConfig({}); }}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="schedule">Schedule — time-based heartbeat</SelectItem>
            <SelectItem value="webhook">Webhook — receive external push</SelectItem>
            <SelectItem value="event">Event — native integration watcher</SelectItem>
            <SelectItem value="manual">Manual — human-triggered run</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* ── Schedule ── */}
      {triggerType === 'schedule' && (
        <div className="space-y-3 pt-1 border-t border-border/40">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Frequency</Label>
              <Select value={(triggerConfig.frequency as string) ?? 'weekly'} onValueChange={v => setTriggerConfig({ ...triggerConfig, frequency: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="custom">Custom (Cron)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Time</Label>
              <Input type="time" value={(triggerConfig.time as string) ?? '09:00'} onChange={e => setTriggerConfig({ ...triggerConfig, time: e.target.value })} />
            </div>
          </div>
          {((triggerConfig.frequency as string) ?? 'weekly') === 'weekly' && (
            <div>
              <Label>Day of week</Label>
              <Select value={(triggerConfig.day as string) ?? 'monday'} onValueChange={v => setTriggerConfig({ ...triggerConfig, day: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['monday','tuesday','wednesday','thursday','friday'].map(d => (
                    <SelectItem key={d} value={d}>{d.charAt(0).toUpperCase() + d.slice(1)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {(triggerConfig.frequency as string) === 'custom' && (
            <div>
              <Label>Cron Expression</Label>
              <Input className="font-mono" value={(triggerConfig.cron as string) ?? ''} onChange={e => setTriggerConfig({ ...triggerConfig, cron: e.target.value })} placeholder="0 9 * * 1" />
              <p className="text-xs text-muted-foreground mt-1">Format: minute hour day month weekday</p>
            </div>
          )}
          <div>
            <Label>Timezone</Label>
            <Select value={(triggerConfig.timezone as string) ?? 'Europe/London'} onValueChange={v => setTriggerConfig({ ...triggerConfig, timezone: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Europe/London">Europe / London</SelectItem>
                <SelectItem value="Europe/Paris">Europe / Paris</SelectItem>
                <SelectItem value="America/New_York">America / New York</SelectItem>
                <SelectItem value="America/Los_Angeles">America / Los Angeles</SelectItem>
                <SelectItem value="UTC">UTC</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* ── Webhook ── */}
      {triggerType === 'webhook' && (
        <div className="space-y-3 pt-1 border-t border-border/40">
          <div>
            <Label>Source System</Label>
            <Select value={(triggerConfig.source as string) ?? ''} onValueChange={v => setTriggerConfig({ ...triggerConfig, source: v })}>
              <SelectTrigger><SelectValue placeholder="Select source…" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="stripe">Stripe</SelectItem>
                <SelectItem value="typeform">Typeform</SelectItem>
                <SelectItem value="zapier">Zapier</SelectItem>
                <SelectItem value="make">Make</SelectItem>
                <SelectItem value="segment">Segment</SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="rounded-md bg-muted/30 border border-border/50 p-3 space-y-1">
            <p className="text-xs font-medium">Webhook endpoint</p>
            <p className="text-xs text-muted-foreground">A unique endpoint URL will be generated when you save this STAR. Configure payload field mapping in the canvas editor.</p>
          </div>
        </div>
      )}

      {/* ── Event ── */}
      {triggerType === 'event' && (
        <div className="space-y-3 pt-1 border-t border-border/40">
          <div>
            <Label>Source System</Label>
            <Select value={(triggerConfig.source as string) ?? ''} onValueChange={v => setTriggerConfig({ ...triggerConfig, source: v })}>
              <SelectTrigger><SelectValue placeholder="Select source…" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="hubspot">HubSpot</SelectItem>
                <SelectItem value="linear">Linear</SelectItem>
                <SelectItem value="jira">Jira</SelectItem>
                <SelectItem value="prodpad">ProdPad</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Object Type</Label>
            <Input value={(triggerConfig.object_type as string) ?? ''} onChange={e => setTriggerConfig({ ...triggerConfig, object_type: e.target.value })} placeholder="deal, issue, roadmap_item" />
          </div>
          <div>
            <Label>Condition</Label>
            <Select value={(triggerConfig.condition as string) ?? 'status_changed_to'} onValueChange={v => setTriggerConfig({ ...triggerConfig, condition: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="status_changed_to">Status changed to</SelectItem>
                <SelectItem value="property_updated">Property updated</SelectItem>
                <SelectItem value="created">Created</SelectItem>
                <SelectItem value="deleted">Deleted</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {['status_changed_to', 'property_updated', undefined, ''].includes(triggerConfig.condition as string) && (
            <div>
              <Label>Target Value</Label>
              <Input value={(triggerConfig.target_value as string) ?? ''} onChange={e => setTriggerConfig({ ...triggerConfig, target_value: e.target.value })} placeholder="Closed Lost" />
            </div>
          )}
        </div>
      )}

      {/* ── Manual ── (no source system per PRD) */}
      {triggerType === 'manual' && (
        <div className="space-y-3 pt-1 border-t border-border/40">
          <div>
            <Label>Button Label</Label>
            <Input value={(triggerConfig.button_label as string) ?? 'Run STAR'} onChange={e => setTriggerConfig({ ...triggerConfig, button_label: e.target.value })} placeholder="Run STAR" />
          </div>
          <div className="rounded-md bg-muted/30 border border-border/50 p-3">
            <p className="text-xs text-muted-foreground">Input fields (e.g. deal_id, reason_code) can be defined in the canvas editor after creation.</p>
          </div>
        </div>
      )}
    </div>,

    // Step 3: Context scope (direction-aware)
    <div key="context" className="space-y-4">
      <Label>Data Sources</Label>
      <p className="text-xs text-muted-foreground">Which data should the agent pull when this STAR fires?</p>
      <div className="grid gap-2">
        {contextOptions.map(opt => (
          <label key={opt.id} className="flex items-start gap-3 cursor-pointer rounded-ds-8 border border-border/40 p-3 hover:bg-muted/30 transition-colors">
            <Checkbox checked={contextScope.includes(opt.id)} onCheckedChange={() => toggleContext(opt.id)} className="mt-0.5" />
            <div>
              <span className="text-sm font-medium">{opt.label}</span>
              <p className="text-xs text-muted-foreground">{opt.description}</p>
            </div>
          </label>
        ))}
      </div>
    </div>,

    // Step 4: Content generation (what to produce)
    <div key="content" className="space-y-5">
      <div>
        <Label>What to Generate</Label>
        <p className="text-xs text-muted-foreground mb-2">Select the content this STAR should produce.</p>
        <div className="flex flex-wrap gap-2">
          {contentActions.map((a, i) => {
            const selected = actionChain.find(ac => ac.label === a.label);
            return (
              <Badge
                key={i}
                variant={selected ? 'default' : 'outline'}
                className="cursor-pointer transition-colors"
                onClick={() => toggleAction(a)}
              >
                {a.label}
              </Badge>
            );
          })}
        </div>
      </div>
      <div>
        <Label>Autonomy Level</Label>
        <Select value={autonomyLevel} onValueChange={v => setAutonomyLevel(v as StarAutonomyLevel)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">Auto — Execute without approval</SelectItem>
            <SelectItem value="notify">Notify — Execute and inform</SelectItem>
            <SelectItem value="approve">Approve — Wait for human approval</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>,

    // Step 5: Delivery channels (where to send)
    <div key="delivery" className="space-y-5">
      <div>
        <Label>Delivery Channels</Label>
        <p className="text-xs text-muted-foreground mb-2">Where should the output be delivered?</p>
        <div className="grid gap-2">
          {DELIVERY_CHANNELS.map(ch => (
            <label key={ch.id} className="flex items-start gap-3 cursor-pointer rounded-ds-8 border border-border/40 p-3 hover:bg-muted/30 transition-colors">
              <Checkbox checked={deliveryChannels.includes(ch.id)} onCheckedChange={() => toggleDelivery(ch.id)} className="mt-0.5" />
              <div>
                <span className="text-sm font-medium capitalize">{ch.label}</span>
                <p className="text-xs text-muted-foreground">{ch.description}</p>
              </div>
            </label>
          ))}
        </div>
      </div>
    </div>,
  ];

  const isLastStep = step === steps.length - 1;
  const canAdvance = step === 0 || (step >= 1 && !!name.trim());

  // Build mini flow preview
  const flowSteps = useMemo(() => {
    const steps: { icon: React.ReactNode; label: string; active: boolean }[] = [];
    steps.push({ icon: <CustomBoltIcon className="h-3 w-3" color="currentColor" />, label: triggerType, active: step >= 2 });
    if (contextScope.length > 0) {
      steps.push({ icon: <Database className="h-3 w-3" />, label: `${contextScope.length} sources`, active: true });
    }
    if (actionChain.length > 0) {
      steps.push({ icon: <Cpu className="h-3 w-3" />, label: `${actionChain.length} action${actionChain.length > 1 ? 's' : ''}`, active: true });
    }
    if (deliveryChannels.length > 0) {
      steps.push({ icon: <Send className="h-3 w-3" />, label: deliveryChannels.join(', '), active: true });
    }
    return steps;
  }, [triggerType, contextScope, actionChain, deliveryChannels, step]);

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-lg bg-background border-border">
        <DialogHeader>
          <DialogTitle>{step === 0 ? 'Create a STAR' : STEP_META[step].label}</DialogTitle>
          <DialogDescription>
            {step === 0 ? 'Choose a template or start from scratch.' : 'Configure your Strategic Team Alignment Routine.'}
          </DialogDescription>
        </DialogHeader>

        {/* Visual step progress indicator (shown after template selection) */}
        {step > 0 && (
          <div className="flex items-center justify-between px-1 py-2">
            {STEP_META.slice(1).map((meta, idx) => {
              const stepNum = idx + 1;
              const isCompleted = step > stepNum;
              const isCurrent = step === stepNum;
              return (
                <div key={stepNum} className="flex items-center flex-1">
                  <div className="flex flex-col items-center gap-1">
                    <div className={cn(
                      'h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-semibold border transition-colors',
                      isCompleted
                        ? 'bg-primary border-primary text-primary-foreground'
                        : isCurrent
                          ? 'border-primary text-primary bg-primary/10'
                          : 'border-border/50 text-muted-foreground bg-transparent'
                    )}>
                      {isCompleted ? <Check className="h-3 w-3" /> : stepNum}
                    </div>
                    <span className={cn(
                      'text-[9px] font-medium hidden sm:block',
                      isCurrent ? 'text-foreground' : 'text-muted-foreground'
                    )}>
                      {meta.label}
                    </span>
                  </div>
                  {idx < STEP_META.slice(1).length - 1 && (
                    <div className={cn(
                      'flex-1 h-px mx-1 mb-3 transition-colors',
                      step > stepNum ? 'bg-primary' : 'bg-border/50'
                    )} />
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="py-2">{steps[step]}</div>

        {/* Mini flow preview */}
        {step >= 1 && (
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-ds-8 bg-muted/30 border border-border/50 overflow-x-auto">
            {flowSteps.map((fs, i) => (
              <div key={i} className="flex items-center gap-1.5 shrink-0">
                {i > 0 && <ArrowRight className="h-3 w-3 text-muted-foreground/50" />}
                <div className={`flex items-center gap-1 text-[11px] px-2 py-1 rounded-md border ${
                  fs.active
                    ? 'bg-primary/10 border-primary/20 text-primary'
                    : 'bg-muted/50 border-border/50 text-muted-foreground'
                }`}>
                  {fs.icon}
                  <span className="capitalize">{fs.label}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {step > 0 && (
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setStep(s => s - 1)}>Back</Button>
            {isLastStep ? (
              <Button onClick={handleSubmit} disabled={!name.trim() || isSubmitting}>
                {isSubmitting ? 'Creating…' : 'Create STAR'}
              </Button>
            ) : (
              <Button onClick={() => setStep(s => s + 1)} disabled={!canAdvance}>Next</Button>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
