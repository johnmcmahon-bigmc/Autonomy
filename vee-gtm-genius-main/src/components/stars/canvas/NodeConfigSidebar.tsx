import type { Node } from '@xyflow/react';
import { X, Plus, Trash2 } from "@/components/icons/ds";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Slider } from '@/components/ui/slider';
import { VariablePicker } from './VariablePicker';
import { getAvailableVariables } from '@/lib/variableResolver';
import { ROUTE_COLORS, type AnyRouterBranch, type RouterBranch } from '@/types/routerNode';

// ── Derive context-object output variables per trigger type + config ──────────
function getTriggerOutputVariables(d: Record<string, any>): { key: string; type: string }[] {
  const type = d.triggerType as string;
  if (type === 'schedule') {
    return [
      { key: 'run_id', type: 'uuid' },
      { key: 'timestamp', type: 'iso_string' },
      { key: 'scheduled_at', type: 'iso_string' },
    ];
  }
  if (type === 'event') {
    const source = (d.eventSource ?? d.sublabel ?? '') as string;
    if (source === 'hubspot') {
      return [
        { key: 'deal_id', type: 'string' },
        { key: 'deal_name', type: 'string' },
        { key: 'deal_value', type: 'number' },
        { key: 'loss_reason', type: 'string' },
        { key: 'close_date', type: 'iso_string' },
        { key: 'owner', type: 'string' },
      ];
    }
    if (source === 'linear' || source === 'jira') {
      return [
        { key: 'issue_id', type: 'string' },
        { key: 'issue_title', type: 'string' },
        { key: 'status', type: 'string' },
        { key: 'assignee', type: 'string' },
        { key: 'priority', type: 'string' },
      ];
    }
    if (source === 'prodpad') {
      return [
        { key: 'feature_id', type: 'string' },
        { key: 'feature_name', type: 'string' },
        { key: 'status', type: 'string' },
        { key: 'votes', type: 'number' },
      ];
    }
    if (source === 'twilio') {
      return [
        { key: 'from_number', type: 'string' },
        { key: 'to_number', type: 'string' },
        { key: 'body', type: 'string' },
        { key: 'channel', type: 'string' },
        { key: 'message_sid', type: 'string' },
        { key: 'timestamp', type: 'iso_string' },
        { key: 'media_urls', type: 'array' },
      ];
    }
    return [
      { key: 'event_id', type: 'string' },
      { key: 'event_type', type: 'string' },
      { key: 'source', type: 'string' },
      { key: 'timestamp', type: 'iso_string' },
    ];
  }
  if (type === 'webhook') {
    const map = (d.webhookPayloadMap as { key: string; type: string }[]) ?? [];
    if (map.length === 0) return [{ key: 'payload', type: 'object' }, { key: 'timestamp', type: 'iso_string' }];
    return [{ key: 'timestamp', type: 'iso_string' }, ...map.filter(e => e.key).map(e => ({ key: e.key, type: e.type }))];
  }
  if (type === 'manual') {
    const schema = (d.manualInputSchema as { name: string; type: string }[]) ?? [];
    return [
      { key: 'run_id', type: 'uuid' },
      { key: 'triggered_by', type: 'string' },
      ...schema.filter(f => f.name).map(f => ({ key: f.name, type: f.type })),
    ];
  }
  return [];
}

const VEE_SECTIONS = [
  { id: 'sales_enablement', label: 'Sales Enablement' },
  { id: 'battlecards', label: 'Battlecards' },
  { id: 'positioning', label: 'Positioning Canvas' },
  { id: 'messaging', label: 'Messaging House' },
  { id: 'personas', label: 'Personas' },
  { id: 'launch_plans', label: 'Launch Plans' },
  { id: 'icp', label: 'ICP' },
];

interface NodeConfigSidebarProps {
  node: Node | null;
  nodes: Node[];
  onClose: () => void;
  onUpdate: (id: string, data: Record<string, unknown>) => void;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

export function NodeConfigSidebar({ node, nodes, onClose, onUpdate }: NodeConfigSidebarProps) {
  if (!node) return null;

  const d = node.data as Record<string, any>;

  const handleChange = (key: string, value: unknown) => {
    onUpdate(node.id, { ...d, [key]: value });
  };

  // Derive available variable tokens from data source nodes on the canvas
  const dataSources = nodes
    .filter((n) => n.type === 'dataSourceNode')
    .map((n) => (n.data as Record<string, any>).source as string)
    .filter(Boolean);
  const variables = getAvailableVariables(dataSources, nodes);

  return (
    <div className="w-[320px] border-l border-border bg-card h-full overflow-y-auto">
      <div className="flex items-center justify-between p-4 border-b border-border">
        <h3 className="text-sm font-semibold text-foreground">Configure Node</h3>
        <Button variant="ghost" size="sm" onClick={onClose} className="h-7 w-7 p-0">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="p-4 space-y-4">

        {/* ── TRIGGER ───────────────────────────────────────────── */}
        {node.type === 'triggerNode' && (
          <>
            <Field label="Trigger Type">
              <Select value={d.triggerType} onValueChange={(v) => handleChange('triggerType', v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="schedule">Schedule (Cron)</SelectItem>
                  <SelectItem value="webhook">Webhook</SelectItem>
                  <SelectItem value="event">Event</SelectItem>
                  <SelectItem value="manual">Manual</SelectItem>
                </SelectContent>
              </Select>
            </Field>

            {/* ─── Schedule ─── */}
            {d.triggerType === 'schedule' && (
              <div className="pt-2 border-t border-border/50 space-y-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Schedule config</p>
                <Field label="Frequency">
                  <Select value={d.triggerFrequency ?? 'weekly'} onValueChange={(v) => handleChange('triggerFrequency', v)}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="custom">Custom (Cron)</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                {(d.triggerFrequency ?? 'weekly') === 'weekly' && (
                  <Field label="Day of week">
                    <Select value={d.triggerDay ?? 'monday'} onValueChange={(v) => handleChange('triggerDay', v)}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {['monday','tuesday','wednesday','thursday','friday','saturday','sunday'].map(day => (
                          <SelectItem key={day} value={day}>{day.charAt(0).toUpperCase() + day.slice(1)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
                {(d.triggerFrequency ?? 'weekly') === 'monthly' && (
                  <Field label="Day of month">
                    <Select value={String(d.triggerMonthDay ?? '1')} onValueChange={(v) => handleChange('triggerMonthDay', v)}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 28 }, (_, i) => String(i + 1)).map(n => (
                          <SelectItem key={n} value={n}>Day {n}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
                {(d.triggerFrequency ?? 'weekly') === 'custom' && (
                  <Field label="Cron expression">
                    <Input
                      className="h-8 text-xs font-mono"
                      value={d.triggerCron ?? ''}
                      onChange={(e) => handleChange('triggerCron', e.target.value)}
                      placeholder="0 9 * * 1"
                    />
                    <p className="text-[10px] text-muted-foreground mt-1">Format: min hour day month weekday</p>
                  </Field>
                )}
                <Field label="Time">
                  <Input
                    type="time"
                    className="h-8 text-xs"
                    value={d.triggerTime ?? '09:00'}
                    onChange={(e) => handleChange('triggerTime', e.target.value)}
                  />
                </Field>
                <Field label="Timezone">
                  <Select value={d.triggerTimezone ?? 'Europe/London'} onValueChange={(v) => handleChange('triggerTimezone', v)}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Europe/London">Europe / London</SelectItem>
                      <SelectItem value="Europe/Paris">Europe / Paris</SelectItem>
                      <SelectItem value="America/New_York">America / New York</SelectItem>
                      <SelectItem value="America/Chicago">America / Chicago</SelectItem>
                      <SelectItem value="America/Los_Angeles">America / Los Angeles</SelectItem>
                      <SelectItem value="Asia/Singapore">Asia / Singapore</SelectItem>
                      <SelectItem value="Asia/Tokyo">Asia / Tokyo</SelectItem>
                      <SelectItem value="Australia/Sydney">Australia / Sydney</SelectItem>
                      <SelectItem value="UTC">UTC</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            )}

            {/* ─── Webhook ─── */}
            {d.triggerType === 'webhook' && (
              <div className="pt-2 border-t border-border/50 space-y-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Webhook config</p>
                <Field label="Source system">
                  <Select
                    value={d.webhookSource ?? ''}
                    onValueChange={(v) => { handleChange('webhookSource', v); handleChange('sublabel', v); }}
                  >
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select source…" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="stripe">Stripe</SelectItem>
                      <SelectItem value="typeform">Typeform</SelectItem>
                      <SelectItem value="zapier">Zapier</SelectItem>
                      <SelectItem value="make">Make</SelectItem>
                      <SelectItem value="segment">Segment</SelectItem>
                      <SelectItem value="custom">Custom</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Endpoint URL">
                  <div className="flex gap-1.5">
                    <Input
                      readOnly
                      className="h-8 text-[10px] font-mono flex-1 bg-muted/30"
                      value={d.webhookEndpoint ?? ''}
                      placeholder="Click Generate →"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 text-xs shrink-0"
                      onClick={() => handleChange('webhookEndpoint', `https://vee.ai/wh/${crypto.randomUUID()}`)}
                    >
                      Generate
                    </Button>
                  </div>
                  {d.webhookEndpoint && (
                    <button
                      className="text-[10px] text-primary hover:underline mt-1"
                      onClick={() => navigator.clipboard.writeText(d.webhookEndpoint as string)}
                    >
                      Copy URL
                    </button>
                  )}
                </Field>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Payload mapping</Label>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 text-[10px] px-2"
                      onClick={() => {
                        const current = (d.webhookPayloadMap as { key: string; type: string }[]) ?? [];
                        handleChange('webhookPayloadMap', [...current, { key: '', type: 'string' }]);
                      }}
                    >
                      <Plus className="h-3 w-3 mr-1" /> Add field
                    </Button>
                  </div>
                  {((d.webhookPayloadMap as { key: string; type: string }[]) ?? []).map((entry, idx) => (
                    <div key={idx} className="flex gap-1.5 items-center">
                      <Input
                        className="h-7 text-[10px] font-mono flex-1"
                        value={entry.key}
                        placeholder="json.key"
                        onChange={(e) => {
                          const updated = [...(d.webhookPayloadMap as { key: string; type: string }[])];
                          updated[idx] = { ...updated[idx], key: e.target.value };
                          handleChange('webhookPayloadMap', updated);
                        }}
                      />
                      <Select
                        value={entry.type}
                        onValueChange={(v) => {
                          const updated = [...(d.webhookPayloadMap as { key: string; type: string }[])];
                          updated[idx] = { ...updated[idx], type: v };
                          handleChange('webhookPayloadMap', updated);
                        }}
                      >
                        <SelectTrigger className="h-7 text-[10px] w-20"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="string">string</SelectItem>
                          <SelectItem value="number">number</SelectItem>
                          <SelectItem value="boolean">boolean</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          const updated = (d.webhookPayloadMap as { key: string; type: string }[]).filter((_, i) => i !== idx);
                          handleChange('webhookPayloadMap', updated);
                        }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                  {(!d.webhookPayloadMap || (d.webhookPayloadMap as any[]).length === 0) && (
                    <p className="text-[10px] text-muted-foreground italic">No fields mapped yet. Add fields or use "Listen for Payload".</p>
                  )}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full h-8 text-xs"
                  onClick={() => handleChange('webhookListening', true)}
                >
                  Listen for Payload
                </Button>
              </div>
            )}

            {/* ─── Event ─── */}
            {d.triggerType === 'event' && (
              <div className="pt-2 border-t border-border/50 space-y-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Event config</p>
                <Field label="Source system">
                  <Select
                    value={d.eventSource ?? d.sublabel ?? ''}
                    onValueChange={(v) => { handleChange('eventSource', v); handleChange('sublabel', v); }}
                  >
                    <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select source…" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hubspot">HubSpot</SelectItem>
                      <SelectItem value="linear">Linear</SelectItem>
                      <SelectItem value="jira">Jira</SelectItem>
                      <SelectItem value="prodpad">ProdPad</SelectItem>
                      <SelectItem value="twilio">Twilio (SMS/WhatsApp)</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                {(d.eventSource ?? d.sublabel) === 'twilio' ? (
                  <>
                    <Field label="Channel">
                      <Select value={d.twilioChannel ?? '*'} onValueChange={(v) => handleChange('twilioChannel', v)}>
                        <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="*">All (SMS + WhatsApp)</SelectItem>
                          <SelectItem value="sms">SMS Only</SelectItem>
                          <SelectItem value="whatsapp">WhatsApp Only</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="From number filter (optional)">
                      <Input
                        className="h-8 text-xs font-mono"
                        value={d.twilioFromFilter ?? ''}
                        onChange={(e) => handleChange('twilioFromFilter', e.target.value)}
                        placeholder="+447700900000"
                      />
                      <p className="text-[10px] text-muted-foreground mt-1">Leave blank to trigger on all inbound messages.</p>
                    </Field>
                  </>
                ) : (
                  <>
                    <Field label="Object type">
                      <Input
                        className="h-8 text-xs"
                        value={d.eventObjectType ?? ''}
                        onChange={(e) => handleChange('eventObjectType', e.target.value)}
                        placeholder="deal, issue, roadmap_item"
                      />
                    </Field>
                    <Field label="Condition">
                      <Select value={d.eventCondition ?? 'status_changed_to'} onValueChange={(v) => handleChange('eventCondition', v)}>
                        <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="status_changed_to">Status changed to</SelectItem>
                          <SelectItem value="property_updated">Property updated</SelectItem>
                          <SelectItem value="created">Created</SelectItem>
                          <SelectItem value="deleted">Deleted</SelectItem>
                          <SelectItem value="assigned_to">Assigned to</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    {['status_changed_to', 'property_updated', 'assigned_to', undefined].includes(d.eventCondition) && (
                      <Field label="Target value">
                        <Input
                          className="h-8 text-xs"
                          value={d.eventTargetValue ?? ''}
                          onChange={(e) => handleChange('eventTargetValue', e.target.value)}
                          placeholder="Closed Lost"
                        />
                      </Field>
                    )}
                  </>
                )}
              </div>
            )}

            {/* ─── Manual ─── (no source system per PRD) */}
            {d.triggerType === 'manual' && (
              <div className="pt-2 border-t border-border/50 space-y-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Manual config</p>
                <Field label="Button label">
                  <Input
                    className="h-8 text-xs"
                    value={d.manualButtonLabel ?? 'Run STAR'}
                    onChange={(e) => handleChange('manualButtonLabel', e.target.value)}
                    placeholder="Run STAR"
                  />
                </Field>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Input fields</Label>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 text-[10px] px-2"
                      onClick={() => {
                        const current = (d.manualInputSchema as { name: string; type: string }[]) ?? [];
                        handleChange('manualInputSchema', [...current, { name: '', type: 'string' }]);
                      }}
                    >
                      <Plus className="h-3 w-3 mr-1" /> Add field
                    </Button>
                  </div>
                  {((d.manualInputSchema as { name: string; type: string }[]) ?? []).map((field, idx) => (
                    <div key={idx} className="flex gap-1.5 items-center">
                      <Input
                        className="h-7 text-[10px] flex-1"
                        value={field.name}
                        placeholder="deal_id"
                        onChange={(e) => {
                          const updated = [...(d.manualInputSchema as { name: string; type: string }[])];
                          updated[idx] = { ...updated[idx], name: e.target.value };
                          handleChange('manualInputSchema', updated);
                        }}
                      />
                      <Select
                        value={field.type}
                        onValueChange={(v) => {
                          const updated = [...(d.manualInputSchema as { name: string; type: string }[])];
                          updated[idx] = { ...updated[idx], type: v };
                          handleChange('manualInputSchema', updated);
                        }}
                      >
                        <SelectTrigger className="h-7 text-[10px] w-20"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="string">string</SelectItem>
                          <SelectItem value="number">number</SelectItem>
                          <SelectItem value="boolean">boolean</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          const updated = (d.manualInputSchema as { name: string; type: string }[]).filter((_, i) => i !== idx);
                          handleChange('manualInputSchema', updated);
                        }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                  {(!d.manualInputSchema || (d.manualInputSchema as any[]).length === 0) && (
                    <p className="text-[10px] text-muted-foreground italic">No input fields defined.</p>
                  )}
                </div>
              </div>
            )}

            {/* ─── Context Object — output variables passed downstream ─── */}
            {(() => {
              const vars = getTriggerOutputVariables(d);
              if (!vars.length) return null;
              return (
                <div className="pt-2 border-t border-border/50 space-y-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Context object</p>
                  <p className="text-[10px] text-muted-foreground leading-snug">
                    Structured payload passed to downstream Synthesize nodes.
                  </p>
                  <div className="rounded-md bg-muted/30 border border-border/50 p-2 space-y-1">
                    {vars.map(({ key, type }) => (
                      <div key={key} className="flex items-center gap-2">
                        <code className="text-[10px] text-primary font-mono">{`{{trigger.${key}}}`}</code>
                        <span className="text-[10px] text-muted-foreground ml-auto">{type}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </>
        )}

        {/* ── DATA SOURCE ───────────────────────────────────────── */}
        {node.type === 'dataSourceNode' && (
          <>
            <Field label="System">
              <Select value={d.source} onValueChange={(v) => handleChange('source', v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="HubSpot">HubSpot</SelectItem>
                  <SelectItem value="Linear">Linear</SelectItem>
                  <SelectItem value="Productboard">Productboard</SelectItem>
                  <SelectItem value="Stripe">Stripe</SelectItem>
                  <SelectItem value="Slack">Slack</SelectItem>
                  <SelectItem value="Vee">Vee</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            {/* HubSpot with query config: read-only summary */}
            {d.source === 'HubSpot' && d.queryConfig ? (
              <div className="space-y-3 pt-1 border-t border-border/50">
                <div className="bg-muted/50 border border-border rounded-ds-8 p-3 space-y-1.5">
                  <p className="text-[10px] text-muted-foreground">Object</p>
                  <p className="text-xs font-semibold text-foreground capitalize">{d.queryConfig.object}</p>
                  <p className="text-[10px] text-muted-foreground mt-1">Conditions: {d.queryConfig.conditions?.length ?? 0}</p>
                  <p className="text-[10px] text-muted-foreground">Depth: {d.queryConfig.depth} · {d.queryConfig.lookback}</p>
                </div>
                <p className="text-[10px] text-muted-foreground">Click the node to open the full configuration modal.</p>
              </div>
            ) : (
              <>
                <Field label="Data Objects">
                  <p className="text-[11px] text-muted-foreground">
                    {(d.objects ?? []).join(', ') || 'None selected'}
                  </p>
                </Field>
                <div className="pt-1 border-t border-border/50 space-y-4">
                  <Field label="Fetch Depth">
                    <div className="flex items-center gap-3">
                      <Slider
                        min={1}
                        max={500}
                        step={1}
                        value={[d.fetchDepth ?? 100]}
                        onValueChange={([v]) => handleChange('fetchDepth', v)}
                        className="flex-1"
                      />
                      <span className="text-xs text-muted-foreground w-8 text-right">{d.fetchDepth ?? 100}</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground">Max records to pull per fetch</p>
                  </Field>
                  <Field label="Lookback Period">
                    <Select value={d.lookbackPeriod ?? '30d'} onValueChange={(v) => handleChange('lookbackPeriod', v)}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="7d">Last 7 days</SelectItem>
                        <SelectItem value="14d">Last 14 days</SelectItem>
                        <SelectItem value="30d">Last 30 days</SelectItem>
                        <SelectItem value="90d">Last 90 days</SelectItem>
                        <SelectItem value="180d">Last 6 months</SelectItem>
                        <SelectItem value="365d">Last 12 months</SelectItem>
                        <SelectItem value="all">All time</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
              </>
            )}
          </>
        )}

        {/* ── INTELLIGENCE (AI Tool) ─────────────────────────────── */}
        {node.type === 'intelligenceNode' && (
          <>
            <Field label="Task Label">
              <Input className="h-8 text-xs" value={d.label ?? ''} onChange={(e) => handleChange('label', e.target.value)} />
            </Field>
            <Field label="Model">
              <Select value={d.model ?? 'gpt-4o'} onValueChange={(v) => handleChange('model', v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="gpt-5">OpenAI GPT-5</SelectItem>
                  <SelectItem value="gpt-5-mini">OpenAI GPT-5 Mini</SelectItem>
                  <SelectItem value="claude-haiku-3-5">Claude Haiku 3.5</SelectItem>
                  <SelectItem value="claude-sonnet-4-6">Claude Sonnet 4.6</SelectItem>
                  <SelectItem value="claude-opus-4-6">Claude Opus 4.6</SelectItem>
                  <SelectItem value="gemini-2.5-flash">Gemini 2.5 Flash</SelectItem>
                  <SelectItem value="gemini-2.5-pro">Gemini 2.5 Pro</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <div className="pt-1 border-t border-border/50 space-y-4">
              <VariablePicker
                label="System Prompt"
                value={d.systemPrompt ?? ''}
                onChange={(v) => handleChange('systemPrompt', v)}
                variables={variables}
                rows={4}
                placeholder="You are an expert GTM strategist…"
              />
              <VariablePicker
                label="User Prompt"
                value={d.promptTemplate ?? ''}
                onChange={(v) => handleChange('promptTemplate', v)}
                variables={variables}
                rows={5}
                placeholder={'Use {{upstream_output}} to reference previous output.\n\nExample:\nAnalyse the following deals:\n\n{{hubspot.crm_deals}}'}
              />
              <Field label={`Temperature: ${(d.temperature ?? 0.7).toFixed(1)}`}>
                <Slider
                  min={0}
                  max={1}
                  step={0.1}
                  value={[d.temperature ?? 0.7]}
                  onValueChange={([v]) => handleChange('temperature', v)}
                />
                <p className="text-[10px] text-muted-foreground mt-1">0 = precise · 1 = creative</p>
              </Field>
            </div>
          </>
        )}

        {/* ── ASSET NODE ────────────────────────────────────────── */}
        {node.type === 'assetNode' && (
          <>
            <Field label="Asset Type">
              <Select value={d.assetType ?? 'document'} onValueChange={(v) => handleChange('assetType', v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="video">Video</SelectItem>
                  <SelectItem value="slides">Slides / Presentation</SelectItem>
                  <SelectItem value="document">Document</SelectItem>
                  <SelectItem value="report">Report</SelectItem>
                  <SelectItem value="image">Image</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Generator Tool">
              <Select value={d.tool ?? 'openai'} onValueChange={(v) => handleChange('tool', v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="heygen">HeyGen</SelectItem>
                  <SelectItem value="gamma">Gamma</SelectItem>
                  <SelectItem value="openai">OpenAI</SelectItem>
                  <SelectItem value="claude">Claude</SelectItem>
                  <SelectItem value="gemini">Gemini</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Label">
              <Input className="h-8 text-xs" value={d.label ?? ''} onChange={(e) => handleChange('label', e.target.value)} />
            </Field>

            {/* Gamma-specific settings */}
            {d.tool === 'gamma' && (
              <div className="pt-1 border-t border-border/50 space-y-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Gamma Settings</p>
                <Field label="Template ID">
                  <Input
                    className="h-8 text-xs font-mono"
                    value={d.gammaTemplateId ?? ''}
                    onChange={(e) => handleChange('gammaTemplateId', e.target.value)}
                    placeholder="gamma-template-id"
                  />
                </Field>
                <Field label="Presentation Format">
                  <Select value={d.gammaFormat ?? 'presentation'} onValueChange={(v) => handleChange('gammaFormat', v)}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="presentation">Presentation</SelectItem>
                      <SelectItem value="document">Document</SelectItem>
                      <SelectItem value="webpage">Webpage</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <VariablePicker
                  label="Content Prompt"
                  value={d.promptTemplate ?? ''}
                  onChange={(v) => handleChange('promptTemplate', v)}
                  variables={variables}
                  rows={4}
                  placeholder="Use {{upstream_output}} to pass in research…"
                />
              </div>
            )}

            {/* HeyGen-specific settings */}
            {d.tool === 'heygen' && (
              <div className="pt-1 border-t border-border/50 space-y-4">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">HeyGen Settings</p>
                <Field label="Avatar ID">
                  <Input
                    className="h-8 text-xs font-mono"
                    value={d.heygenAvatarId ?? ''}
                    onChange={(e) => handleChange('heygenAvatarId', e.target.value)}
                    placeholder="avatar_xxx"
                  />
                </Field>
                <Field label="Voice Tone">
                  <Select value={d.heygenVoiceTone ?? 'professional'} onValueChange={(v) => handleChange('heygenVoiceTone', v)}>
                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="professional">Professional</SelectItem>
                      <SelectItem value="casual">Casual</SelectItem>
                      <SelectItem value="enthusiastic">Enthusiastic</SelectItem>
                      <SelectItem value="calm">Calm</SelectItem>
                      <SelectItem value="authoritative">Authoritative</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <VariablePicker
                  label="Script / Prompt"
                  value={d.promptTemplate ?? ''}
                  onChange={(v) => handleChange('promptTemplate', v)}
                  variables={variables}
                  rows={4}
                  placeholder="Script for the avatar. Use {{upstream_output}} to reference prior AI output…"
                />
              </div>
            )}

            {/* OpenAI / Claude / Gemini asset settings */}
            {['openai', 'claude', 'gemini'].includes(d.tool ?? 'openai') && (
              <div className="pt-1 border-t border-border/50 space-y-4">
                <VariablePicker
                  label="System Prompt"
                  value={d.systemPrompt ?? ''}
                  onChange={(v) => handleChange('systemPrompt', v)}
                  variables={variables}
                  rows={3}
                  placeholder="You are an expert content creator…"
                />
                <VariablePicker
                  label="User Prompt"
                  value={d.promptTemplate ?? ''}
                  onChange={(v) => handleChange('promptTemplate', v)}
                  variables={variables}
                  rows={4}
                  placeholder="Use {{upstream_output}} to reference prior output…"
                />
              </div>
            )}
          </>
        )}

        {/* ── ROUTER ───────────────────────────────────────────── */}
        {node.type === 'routerNode' && (
          <>
            <Field label="Label">
              <Input className="h-8 text-xs" value={d.label ?? ''} onChange={(e) => handleChange('label', e.target.value)} placeholder="Router Logic" />
            </Field>
            <div className="pt-2 border-t border-border/50">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Branches</p>
              {((d.branches as AnyRouterBranch[]) ?? []).map((b, i) => (
                <div key={b.id} className="flex items-center gap-2 py-0.5">
                  <div
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ background: ROUTE_COLORS[i % ROUTE_COLORS.length] }}
                  />
                  <span className="text-xs truncate">{b.handleLabel || '(unnamed)'}</span>
                  {!b.isOtherwise && (
                    <span className="text-[10px] text-muted-foreground shrink-0 ml-auto">
                      {(b as RouterBranch).conditions.length} cond.
                    </span>
                  )}
                </div>
              ))}
              <p className="text-[10px] text-muted-foreground mt-2 italic">Click the node to open the full editor.</p>
            </div>
          </>
        )}

        {/* ── AGGREGATOR ────────────────────────────────────────── */}
        {node.type === 'aggregatorNode' && (
          <>
            <Field label="Label">
              <Input className="h-8 text-xs" value={d.label ?? ''} onChange={(e) => handleChange('label', e.target.value)} placeholder="Merge Inputs" />
            </Field>
            <Field label={`Input Count: ${d.inputCount ?? 3}`}>
              <Slider
                min={2}
                max={5}
                step={1}
                value={[d.inputCount ?? 3]}
                onValueChange={([v]) => handleChange('inputCount', v)}
              />
              <p className="text-[10px] text-muted-foreground mt-1">Number of upstream connections (2–5)</p>
            </Field>
            <Field label="Output Key">
              <Input
                className="h-8 text-xs font-mono"
                value={d.outputKey ?? 'aggregated_context'}
                onChange={(e) => handleChange('outputKey', e.target.value)}
                placeholder="aggregated_context"
              />
              <p className="text-[10px] text-muted-foreground mt-1">
                Reference downstream as <code className="bg-muted px-0.5 rounded">{'{{aggregated_context}}'}</code>
              </p>
            </Field>
          </>
        )}

        {/* ── GATEKEEPER ────────────────────────────────────────── */}
        {node.type === 'gatekeeperNode' && (
          <>
            <Field label="Autonomy Level">
              <Select value={d.autonomyLevel} onValueChange={(v) => handleChange('autonomyLevel', v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Auto (No Gate)</SelectItem>
                  <SelectItem value="notify">Notify</SelectItem>
                  <SelectItem value="approve">Approve (Pause)</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <div className="pt-1 border-t border-border/50">
              <VariablePicker
                label="Rejection Feedback Prompt"
                value={d.rejectionFeedback ?? ''}
                onChange={(v) => handleChange('rejectionFeedback', v)}
                variables={variables}
                rows={4}
                placeholder="Describe what to revise when rejected. Use {{upstream_output}} to reference the output that was rejected…"
              />
              <p className="text-[10px] text-muted-foreground mt-1.5 leading-snug">
                When set, a <span className="text-destructive font-medium">Rejected</span> handle appears on the node.
                Connect it back to an upstream AI node to enable a revision loop.
              </p>
            </div>
          </>
        )}

        {/* ── DELIVERY ──────────────────────────────────────────── */}
        {node.type === 'deliveryNode' && (
          <>
            <Field label="Channel">
              <Select value={d.channel} onValueChange={(v) => handleChange('channel', v)}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="slack">Slack</SelectItem>
                  <SelectItem value="teams">MS Teams</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="hubspot">HubSpot</SelectItem>
                  <SelectItem value="linear">Linear</SelectItem>
                  <SelectItem value="jira">Jira</SelectItem>
                  <SelectItem value="productboard">Productboard</SelectItem>
                  <SelectItem value="prodpad">Prodpad</SelectItem>
                  <SelectItem value="notion">Notion</SelectItem>
                  <SelectItem value="vee">Vee</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Label">
              <Input className="h-8 text-xs" value={d.label ?? ''} onChange={(e) => handleChange('label', e.target.value)} />
            </Field>
            {d.channel === 'vee' && (
              <div className="space-y-2 pt-1 border-t border-border/50">
                <Label className="text-xs">Vee Destinations</Label>
                <p className="text-[11px] text-muted-foreground leading-snug">Select which sections in Vee should receive this content.</p>
                <div className="space-y-2.5">
                  {VEE_SECTIONS.map((section) => {
                    const destinations: string[] = d.veeDestinations ?? [];
                    const checked = destinations.includes(section.id);
                    return (
                      <label key={section.id} className="flex items-center gap-2.5 cursor-pointer group">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => {
                            const updated = checked
                              ? destinations.filter((s) => s !== section.id)
                              : [...destinations, section.id];
                            handleChange('veeDestinations', updated);
                          }}
                        />
                        <span className="text-xs text-foreground group-hover:text-primary transition-colors">
                          {section.label}
                        </span>
                      </label>
                    );
                  })}
                </div>
                <div className="pt-2 border-t border-border/50">
                  <label className="flex items-center gap-2.5 cursor-pointer group">
                    <Checkbox
                      checked={d.registerToLibrary ?? true}
                      onCheckedChange={(v) => handleChange('registerToLibrary', !!v)}
                    />
                    <span className="text-xs text-foreground group-hover:text-primary transition-colors">
                      Auto-register to Content Library
                    </span>
                  </label>
                  <p className="text-[10px] text-muted-foreground mt-1 ml-6 leading-snug">
                    Saves asset with STAR metadata, creation timestamp, and source workflow ID.
                  </p>
                </div>
              </div>
            )}
          </>
        )}

      </div>
    </div>
  );
}
