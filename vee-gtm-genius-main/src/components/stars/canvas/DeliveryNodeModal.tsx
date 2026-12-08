import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import type { Node, Edge } from '@xyflow/react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { X, ChevronDown, ChevronUp, Check, Copy, Database, Play, Eye, AlertCircle, Mail, ExternalLink, RefreshCw, Users, Hash, FileText } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { cn } from '@/lib/utils';
import { ThinkPillEditor } from './ThinkPillEditor';
import { getNodeLogo } from '@/lib/integrationIcons';
import { AvailableDataPanel, AvailableAssetsHeaderIcon, SidebarTokenRow as SharedTokenRow, GroupDot, buildPillFromInsert } from './SidebarDataTokens';
import { getAvailableVariables } from '@/lib/variableResolver';
import type { CanvasVariable } from '@/lib/variableResolver';
import { getUpstreamNodeIds } from './canvasUtils';
import { serializeSegments } from '@/types/thinkNode';
import type { Segment } from '@/types/thinkNode';
import { useToast } from '@/hooks/use-toast';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { useAuth } from '@/contexts/AuthContext';

// ── MetaLabel ─────────────────────────────────────────────────────────────────

const MetaLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
    {children}
  </span>
);

// ── SparkleIcon (purple, for assets) ─────────────────────────────────────────

function SparkleIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path fillRule="evenodd" clipRule="evenodd" d="M15.2075 7.05166L10.3833 5.49333L8.77417 0.618333C8.65167 0.243333 8.315 0.000833333 7.9175 0H7.91667C7.51917 0 7.1825 0.2425 7.05833 0.619167L5.45003 5.49333L0.6217 7.05249C0.240867 7.17999 -0.00329963 7.52082 3.37039e-05 7.92166C0.00336704 8.31833 0.250034 8.65082 0.625034 8.76916L5.4942 10.385L7.05917 15.2117C7.1825 15.5875 7.51917 15.8292 7.91667 15.8292H7.9175C8.315 15.8292 8.65167 15.5867 8.775 15.21L10.3842 10.3358L15.205 8.77082C15.5833 8.65082 15.83 8.31833 15.8333 7.92166C15.8367 7.52082 15.5925 7.17999 15.2075 7.05166Z" fill="#594CE8"/>
    </svg>
  );
}




type Surface = 'slack' | 'teams' | 'email' | 'linkedin' | 'whatsapp' | 'sms';

// ── DeliveryNodeData ──────────────────────────────────────────────────────────

interface DeliveryNodeData {
  label: string;
  channel: Surface;
  slackChannel?: string;
  slackGroup?: string;
  teamsChannel?: string;
  teamsTeamId?: string;
  teamsTeamName?: string;
  teamsChannelId?: string;
  emailRecipients?: string;
  emailSubject?: string;
  emailSubjectSegments?: Segment[];
  // SendGrid-backed email extras
  emailMode?: 'standard' | 'template';
  emailTemplateId?: string;
  emailVariableMap?: Record<string, string>;
  emailFromOverride?: string;
  emailReplyTo?: string;
  emailCategories?: string;
  emailBcc?: string;
  emailCc?: string;
  // LinkedIn
  linkedinAuthor?: 'member' | 'organization';
  linkedinPostType?: 'text' | 'image' | 'video';
  linkedinVisibility?: 'PUBLIC' | 'CONNECTIONS';
  linkedinMediaRef?: string;
  // Twilio (WhatsApp / SMS)
  twilioTo?: string;
  twilioFromNumberId?: string;
  messageSegments: Segment[];
  message?: string;
}

function migrateDeliveryData(raw: Record<string, unknown>): DeliveryNodeData {
  const channel = ((raw.channel as string) ?? 'slack').toLowerCase() as Surface;
  const validSurfaces: Surface[] = ['slack', 'teams', 'email', 'linkedin', 'whatsapp', 'sms'];
  const safeSurface: Surface = validSurfaces.includes(channel) ? channel : 'slack';
  return {
    label:              (raw.label as string) ?? 'Delivery',
    channel:            safeSurface,
    slackChannel:       (raw.slackChannel as string) ?? '',
    slackGroup:         (raw.slackGroup as string) ?? '',
    teamsChannel:       (raw.teamsChannel as string) ?? '',
    teamsTeamId:        (raw.teamsTeamId as string) ?? undefined,
    teamsTeamName:      (raw.teamsTeamName as string) ?? undefined,
    teamsChannelId:     (raw.teamsChannelId as string) ?? undefined,
    emailRecipients:    (raw.emailRecipients as string) ?? '',
    emailSubject:       (raw.emailSubject as string) ?? '',
    emailSubjectSegments: (raw.emailSubjectSegments as Segment[]) ?? [],
    emailMode:          ((raw.emailMode as string) === 'template' ? 'template' : 'standard') as 'standard' | 'template',
    emailTemplateId:    (raw.emailTemplateId as string) ?? '',
    emailVariableMap:   ((raw.emailVariableMap as Record<string, string>) ?? {}),
    emailFromOverride:  (raw.emailFromOverride as string) ?? '',
    emailReplyTo:       (raw.emailReplyTo as string) ?? '',
    emailCategories:    (raw.emailCategories as string) ?? '',
    emailBcc:           (raw.emailBcc as string) ?? '',
    emailCc:            (raw.emailCc as string) ?? '',
    linkedinAuthor:     ((raw.linkedinAuthor as string) ?? 'member') as 'member' | 'organization',
    linkedinPostType:   ((raw.linkedinPostType as string) ?? 'text') as 'text' | 'image' | 'video',
    linkedinVisibility: ((raw.linkedinVisibility as string) ?? 'PUBLIC') as 'PUBLIC' | 'CONNECTIONS',
    linkedinMediaRef:   (raw.linkedinMediaRef as string) ?? '',
    twilioTo:           (raw.twilioTo as string) ?? '',
    twilioFromNumberId: (raw.twilioFromNumberId as string) ?? undefined,
    messageSegments:    (raw.messageSegments as Segment[]) ?? [],
    message:            (raw.message as string) ?? '',
  };
}

// ── Intent Contract builder ───────────────────────────────────────────────────

function buildDeliveryIntent(data: DeliveryNodeData, briefText: string): string {
  const preview = briefText.slice(0, 60) + (briefText.length > 60 ? '…' : '');
  const content = preview ? `"${preview}"` : 'the assembled content';
  switch (data.channel) {
    case 'slack': {
      const dest = data.slackChannel ? data.slackChannel : 'the configured channel';
      return `Vee will post ${content} to ${dest} via Slack.`;
    }
    case 'teams': {
      const ch = data.teamsChannel || null;
      const tm = data.teamsTeamName || (data.teamsTeamId ? 'the selected team' : null);
      const dest = ch && tm ? `the #${ch} channel in ${tm}` : ch ? `#${ch}` : 'the configured channel';
      return `Vee will deliver ${content} to ${dest} via MS Teams.`;
    }
    case 'email': {
      const dest = data.emailRecipients ? data.emailRecipients.split(',')[0].trim() + (data.emailRecipients.includes(',') ? ' and others' : '') : 'the specified recipients';
      const subj = data.emailSubject ? ` with subject "${data.emailSubject}"` : '';
      return `Vee will email ${content} to ${dest}${subj}.`;
    }
    case 'linkedin': {
      const vis = data.linkedinVisibility === 'CONNECTIONS' ? 'connections only' : 'public';
      const postType = data.linkedinPostType === 'video' ? 'video post' : data.linkedinPostType === 'image' ? 'image post' : 'text post';
      return `Vee will publish a ${vis} ${postType} with ${content} to your LinkedIn profile (requires Gatekeeper approval).`;
    }
    case 'whatsapp': {
      const dest = data.twilioTo ? data.twilioTo : 'the configured number';
      return `Vee will send a WhatsApp message with ${content} to ${dest} via Twilio.`;
    }
    case 'sms': {
      const dest = data.twilioTo ? data.twilioTo : 'the configured number';
      return `Vee will send an SMS with ${content} to ${dest} via Twilio.`;
    }
  }
}

// ── Preview card overlay ──────────────────────────────────────────────────────

function PreviewOverlay({ data, briefText, onClose }: { data: DeliveryNodeData; briefText: string; onClose: () => void }) {
  const logo = getNodeLogo(data.channel === 'slack' ? 'Slack' : data.channel === 'teams' ? 'MS Teams' : data.channel === 'linkedin' ? 'LinkedIn' : 'Email');
  const platformName = data.channel === 'slack' ? 'Slack' : data.channel === 'teams' ? 'MS Teams' : data.channel === 'linkedin' ? 'LinkedIn' : 'Email';

  // Escape key handler — capture phase with stopImmediatePropagation to prevent
  // Radix Dialog from also receiving the event and closing the parent modal.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', handler, true); // capture phase
    return () => document.removeEventListener('keydown', handler, true);
  }, [onClose]);

  // Render via portal to escape the parent Dialog's stacking context
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40"
      onClick={onClose}
      onPointerDown={e => e.stopPropagation()}
    >
      <div
        className="bg-white rounded-ds-16 shadow-[0_8px_40px_rgba(0,0,0,0.18)] border border-border/30 w-[420px] p-5"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            {logo
              ? <img src={logo} alt={platformName} className="w-5 h-5 object-contain" />
              : <Mail className="w-4 h-4 text-[#594CE8]" />}
            <span className="text-sm font-semibold text-foreground">{platformName} Preview</span>
          </div>
          <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="w-4 h-4" />
          </button>
        </div>
        {/* Platform mock */}
        <div className={cn(
          'rounded-ds-12 border border-border/40 p-4',
          data.channel === 'slack' ? 'bg-[#10141A]' : data.channel === 'teams' ? 'bg-[#10141A]' : 'bg-[#F8F8FF]',
        )}>
          {data.channel === 'slack' && (
            <div>
              <p className="text-[10px] text-[#676597] mb-2 font-medium uppercase tracking-wider">
                {data.slackChannel || '#channel-name'}
              </p>
              <div className="flex gap-2.5">
                <div className="w-7 h-7 rounded bg-[#594CE8] flex items-center justify-center shrink-0">
                  <span className="text-corp-violet-white text-[11px] font-bold">V</span>
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-corp-violet-white text-xs font-semibold">Vee</span>
                    <span className="text-[#676597] text-[10px]">App</span>
                  </div>
                  <p className="text-[#C7C7DF] text-xs leading-relaxed whitespace-pre-wrap">{briefText || 'Your message will appear here…'}</p>
                </div>
              </div>
            </div>
          )}
          {data.channel === 'teams' && (
            <div>
              <p className="text-[10px] text-[#918EB1] mb-2 font-medium uppercase tracking-wider">
                {data.teamsChannel || 'General'}
              </p>
              <div className="flex gap-2.5">
                <div className="w-7 h-7 rounded-full bg-[#0D4BA8] flex items-center justify-center shrink-0">
                  <span className="text-corp-violet-white text-[11px] font-bold">V</span>
                </div>
                <div className="bg-[#46446C] rounded-ds-8 px-3 py-2 flex-1">
                  <span className="text-[#F5F3FF] text-xs font-semibold block mb-1">Vee Agent</span>
                  <p className="text-[#C7C7DF] text-xs leading-relaxed whitespace-pre-wrap">{briefText || 'Your message will appear here…'}</p>
                </div>
              </div>
            </div>
          )}
          {data.channel === 'email' && (
            <div>
              <div className="mb-2 pb-2 border-b border-border/30">
                <p className="text-[10px] text-muted-foreground">To: <span className="text-foreground">{data.emailRecipients || 'recipient@company.com'}</span></p>
                <p className="text-[10px] text-muted-foreground mt-0.5">Subject: <span className="text-foreground font-medium">{data.emailSubject || '(no subject)'}</span></p>
              </div>
              <p className="text-xs text-foreground leading-relaxed whitespace-pre-wrap">{briefText || 'Your message will appear here…'}</p>
            </div>
          )}
        </div>
        <p className="text-[10px] text-muted-foreground mt-3 text-center">This is a preview — tokens will be resolved at runtime.</p>
      </div>
    </div>,
    document.body
  );
}

// ── Main Modal ────────────────────────────────────────────────────────────────

interface DeliveryNodeModalProps {
  node: Node | null;
  nodes: Node[];
  edges: Edge[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

export function DeliveryNodeModal({ node, nodes, edges, open, onClose, onSave }: DeliveryNodeModalProps) {
  const { toast } = useToast();
  const { workspace } = useAppBootstrap();
  const { user } = useAuth();

  const rawData = (node?.data ?? {}) as Record<string, unknown>;
  const channel = ((rawData.channel as string) ?? 'slack').toLowerCase() as Surface;

  // ── State ──────────────────────────────────────────────────────────────────
  const [data, setData] = useState<DeliveryNodeData>(() => migrateDeliveryData(rawData));
  const [msgSegs, setMsgSegs] = useState<Segment[]>([]);
  const [subjSegs, setSubjSegs] = useState<Segment[]>([]);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [testSending, setTestSending] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);
  const [techDetailsOpen, setTechDetailsOpen] = useState(false);
  const [diagCopied, setDiagCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Teams team/channel picker state
  const [teamsOptions, setTeamsOptions] = useState<Array<{ id: string; displayName: string }>>([]);
  const [channelOptions, setChannelOptions] = useState<Array<{ id: string; displayName: string; membershipType?: string }>>([]);
  const [teamsIntId, setTeamsIntId] = useState<string | null>(null);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [channelsLoading, setChannelsLoading] = useState(false);

  // Twilio from-number picker state
  const [twilioPhoneNumbers, setTwilioPhoneNumbers] = useState<Array<{ id: string; phone_number: string; friendly_name: string | null; is_default: boolean }>>([]);

  // SendGrid templates + senders (email surface only)
  const [sgIntegrationId, setSgIntegrationId] = useState<string | null>(null);
  const [sgTemplates, setSgTemplates] = useState<Array<{ id: string; sendgrid_template_id: string; name: string | null; active_version_subject: string | null; variables: string[] | null }>>([]);
  const [sgSenders, setSgSenders] = useState<Array<{ id: string; from_email: string; from_name: string | null; verified: boolean }>>([]);
  const [sgLoading, setSgLoading] = useState(false);
  const [sgError, setSgError] = useState<string | null>(null);

  // Reset on node change
  useEffect(() => {
    if (!node) return;
    const d = migrateDeliveryData((node.data ?? {}) as Record<string, unknown>);
    setData(d);
    setMsgSegs(d.messageSegments?.length ? d.messageSegments : []);
    // Initialise subject segments — migrate plain-text emailSubject to a TextSegment
    if (d.emailSubjectSegments?.length) {
      setSubjSegs(d.emailSubjectSegments);
    } else if (d.emailSubject) {
      setSubjSegs([{ type: 'text', value: d.emailSubject }]);
    } else {
      setSubjSegs([]);
    }
    setOpenGroups({});
    setTestError(null);
    setTestSending(false);
    setTeamsOptions([]);
    setChannelOptions([]);
    setTeamsIntId(null);
    setSgIntegrationId(null);
    setSgTemplates([]);
    setSgSenders([]);
    setSgError(null);
  }, [node?.id]);

  const patch = useCallback(<K extends keyof DeliveryNodeData>(key: K, value: DeliveryNodeData[K]) => {
    setData(prev => ({ ...prev, [key]: value }));
  }, []);

  // ── Load Twilio phone numbers for from-number picker ──────────────────────
  useEffect(() => {
    if (channel !== 'whatsapp' && channel !== 'sms') return;
    const productId = workspace?.current_product_id;
    if (!productId || !user?.id) return;
    (async () => {
      const { data: rows } = await supabase.rpc('get_integrations_for_product' as any, {
        p_user_id: user.id,
        p_product_id: productId,
      });
      const twilioInt = (rows as any[])?.find((i: any) => i.integration_type === 'twilio');
      if (!twilioInt) return;
      const { data: phones } = await supabase
        .from('twilio_phone_numbers' as any)
        .select('id, phone_number, friendly_name, is_default')
        .eq('integration_id', twilioInt.id)
        .eq('is_active', true)
        .order('is_default', { ascending: false });
      setTwilioPhoneNumbers((phones ?? []) as any[]);
    })();
  }, [channel, workspace?.current_product_id, user?.id]);

  // ── Load SendGrid templates + senders for the email surface ──────────────
  useEffect(() => {
    if (channel !== 'email') return;
    const productId = workspace?.current_product_id;
    if (!productId || !user?.id) return;
    (async () => {
      try {
        setSgLoading(true);
        setSgError(null);
        const { data: rows, error: intErr } = await supabase.rpc('get_integrations_for_product' as any, {
          p_user_id: user.id,
          p_product_id: productId,
        });
        if (intErr) throw intErr;
        const sgInt = (rows as any[])?.find((i: any) => i.integration_type === 'sendgrid') ?? null;
        if (!sgInt) {
          setSgIntegrationId(null);
          setSgTemplates([]);
          setSgSenders([]);
          return;
        }
        setSgIntegrationId(sgInt.id);

        const [tplRes, sndRes] = await Promise.all([
          supabase.rpc('get_sendgrid_templates' as any, {
            p_user_id: user.id,
            p_integration_id: sgInt.id,
          }),
          supabase.rpc('get_sendgrid_senders' as any, {
            p_user_id: user.id,
            p_integration_id: sgInt.id,
          }),
        ]);
        if (tplRes.error) throw tplRes.error;
        if (sndRes.error) throw sndRes.error;
        setSgTemplates(((tplRes.data as any[]) ?? []) as any[]);
        setSgSenders(((sndRes.data as any[]) ?? []) as any[]);
      } catch (err: any) {
        console.warn('SendGrid data load failed:', err);
        setSgError(err?.message || 'Could not load SendGrid data.');
      } finally {
        setSgLoading(false);
      }
    })();
  }, [channel, workspace?.current_product_id, user?.id, node?.id]);

  // ── Resolve Teams integration ID ──────────────────────────────────────────
  const resolveTeamsIntegration = useCallback(async (): Promise<string> => {
    if (teamsIntId) return teamsIntId;
    const productId = workspace?.current_product_id;
    if (!productId) throw new Error('No workspace context — cannot resolve Teams integration.');
    const { data: rows, error: intErr } = await supabase
      .rpc('get_integrations_for_product' as any, {
        p_user_id: user?.id,
        p_product_id: productId,
      });
    if (intErr) throw new Error(`Failed to look up Teams integration: ${intErr.message}`);
    const teamsInt = (rows as any[])?.find((i: any) => i.integration_type === 'teams') ?? null;
    if (!teamsInt) throw new Error('No Teams integration connected. Connect it in Integrations settings first.');
    setTeamsIntId(teamsInt.id);
    return teamsInt.id;
  }, [teamsIntId, workspace, user]);

  // ── Load Teams for the picker ─────────────────────────────────────────────
  const loadTeamsAndChannels = useCallback(async () => {
    try {
      setTeamsLoading(true);
      const intId = await resolveTeamsIntegration();
      const { data: res, error } = await supabase.functions.invoke('teams-messaging', {
        body: { integration_id: intId, operation: 'list_teams_and_channels' },
      });
      if (error) throw error;
      setTeamsOptions(res?.teams ?? []);
    } catch (err) {
      console.error('Failed to load Teams:', err);
      toast({ title: 'Failed to load teams', description: err instanceof Error ? err.message : String(err), variant: 'destructive' });
    } finally {
      setTeamsLoading(false);
    }
  }, [resolveTeamsIntegration, toast]);

  const loadChannels = useCallback(async (teamId: string) => {
    try {
      setChannelsLoading(true);
      const intId = await resolveTeamsIntegration();
      const { data: res, error } = await supabase.functions.invoke('teams-messaging', {
        body: { integration_id: intId, operation: 'list_channels', team_id: teamId },
      });
      if (error) throw error;
      setChannelOptions(res?.channels ?? []);
    } catch (err) {
      console.error('Failed to load channels:', err);
    } finally {
      setChannelsLoading(false);
    }
  }, [resolveTeamsIntegration]);

  // Auto-load teams when Teams surface is selected
  useEffect(() => {
    if (data.channel === 'teams' && open && teamsOptions.length === 0) {
      loadTeamsAndChannels();
    }
  }, [data.channel, open]);

  // Auto-load channels when team changes
  useEffect(() => {
    if (data.teamsTeamId) loadChannels(data.teamsTeamId);
  }, [data.teamsTeamId]);

  // ── Upstream data variables (mirrors ThinkNodeModal pattern) ─────────────
  const upstreamIds = node ? getUpstreamNodeIds(node.id, edges) : new Set<string>();
  const upstreamNodes = nodes.filter(n => upstreamIds.has(n.id));
  const dataSources = upstreamNodes
    .filter(n => n.type === 'dataSourceNode')
    .map(n => (n.data as any).source as string)
    .filter(Boolean);
  const baseVars = getAvailableVariables(dataSources);
  const upstreamThinkVars: CanvasVariable[] = upstreamNodes
    .filter(n => n.type === 'thinkNode' || n.type === 'intelligenceNode')
    .map(n => ({
      group: 'Think Outputs',
      label: ((n.data as any).label as string) || 'Think Output',
      token: `{{think.${n.id}.output}}`,
    }));
  const upstreamAggVars: CanvasVariable[] = upstreamNodes
    .filter(n => n.type === 'aggregatorNode')
    .map(n => ({
      group: 'Aggregator',
      label: ((n.data as any).label as string) || 'Aggregated Output',
      token: `{{aggregator.${n.id}.output}}`,
    }));
  const upstreamDataSourceVars: CanvasVariable[] = upstreamNodes
    .filter(n => n.type === 'dataSourceNode')
    .map(n => ({
      group: ((n.data as any).source as string) || ((n.data as any).label as string) || 'Data',
      label: ((n.data as any).taskLabel as string) || ((n.data as any).label as string) || ((n.data as any).source as string) || 'Data Source',
      token: `{{datasource.${n.id}.output}}`,
    }));
  const upstreamSystemUpdateVars: CanvasVariable[] = upstreamNodes
    .filter(n => n.type === 'systemUpdateNode')
    .map(n => {
      const ch = ((n.data as any).channel as string) || '';
      const displayName = ch.charAt(0).toUpperCase() + ch.slice(1);
      const label = ((n.data as any).label as string) || `${displayName} Update`;
      return {
        group: displayName || 'System Update',
        label: `${label} — Page URL`,
        token: `{{systemUpdate.${n.id}.pageUrl}}`,
        description: `URL of the page created by ${label}`,
      };
    });
  const allVars: CanvasVariable[] = [...baseVars, ...upstreamThinkVars, ...upstreamAggVars, ...upstreamDataSourceVars, ...upstreamSystemUpdateVars];

  // Group vars for sidebar
  const dataGrouped = allVars.reduce<Record<string, { label: string; token: string }[]>>((acc, v) => {
    const g = v.group ?? 'Data';
    if (!acc[g]) acc[g] = [];
    acc[g].push({ label: v.label, token: v.token });
    return acc;
  }, {});

  // Upstream asset vars
  const upstreamAssetVars = upstreamNodes
    .filter(n => n.type === 'assetNode')
    .map(n => ({ label: (n.data as any).label as string || 'Asset Output', token: `{{asset.${n.id}.url}}` }));

  // ── Derived ───────────────────────────────────────────────────────────────
  const briefText = serializeSegments(msgSegs);
  const subjectText = serializeSegments(subjSegs);
  const intentContract = buildDeliveryIntent(data, briefText);
  const hasMessage = briefText.trim().length > 0;
  // Email requires a subject; other channels don't
  const needsSubject = data.channel === 'email' && data.emailMode !== 'template';
  const hasSubject = subjectText.trim().length > 0;
  const canSave = hasMessage && (!needsSubject || hasSubject);

  const platformNameMap: Record<Surface, string> = {
    slack: 'Slack', teams: 'MS Teams', email: 'Email', linkedin: 'LinkedIn', whatsapp: 'WhatsApp', sms: 'SMS',
  };
  const platformName = platformNameMap[data.channel] ?? 'Delivery';
  const platformLogo = getNodeLogo(platformName);
  const channelDescriptionMap: Record<Surface, string> = {
    slack: 'Post messages and alerts to Slack channels.',
    teams: 'Deliver insights to Microsoft Teams channels.',
    email: 'Send email notifications to your team.',
    linkedin: 'Publish posts to your LinkedIn profile.',
    whatsapp: 'Send WhatsApp messages via Twilio.',
    sms: 'Send SMS messages via Twilio.',
  };

  // ── Save ──────────────────────────────────────────────────────────────────
  const handleSave = useCallback(() => {
    if (!node) return;
    const message = serializeSegments(msgSegs);
    const emailSubject = serializeSegments(subjSegs);
    onSave(node.id, {
      ...data,
      messageSegments: msgSegs,
      emailSubjectSegments: subjSegs,
      emailSubject,
      message,
    });
  }, [node, data, msgSegs, subjSegs, onSave]);

  // ── Send Test Message ─────────────────────────────────────────────────────
  const handleSendTest = useCallback(async () => {
    setTestError(null);
    setTestSending(true);
    try {
      if (data.channel === 'slack') {
        const { error } = await supabase.functions.invoke('slack-messaging', {
          body: { product_id: workspace?.current_product_id, message: briefText || 'Test from Vee.', title: 'Test Message' },
        });
        if (error) throw error;
      } else if (data.channel === 'teams') {
        const intId = await resolveTeamsIntegration();
        const { data: res, error } = await supabase.functions.invoke('teams-messaging', {
          body: {
            integration_id: intId,
            content: { title: 'Test Message', content: briefText || 'Test from Vee.' },
            team_id: data.teamsTeamId ?? null,
            channel_id: data.teamsChannelId ?? null,
          },
        });
        if (error) throw error;
        if (res && !res.success && res.error) throw new Error(res.error + (res.details ? ` — ${res.details}` : ''));
      } else if (data.channel === 'whatsapp' || data.channel === 'sms') {
        if (!data.twilioTo) throw new Error('Enter a phone number to send a test message.');
        // Resolve Twilio integration ID via RPC (direct table query blocked by RLS)
        const productId = workspace?.current_product_id;
        if (!productId) throw new Error('No workspace context — cannot resolve Twilio integration.');
        const { data: intRows, error: intErr } = await supabase
          .rpc('get_integrations_for_product' as any, {
            p_user_id: user?.id,
            p_product_id: productId,
          });
        if (intErr) throw new Error(`Failed to look up Twilio integration: ${intErr.message}`);
        const twilioInt = (intRows as any[])?.find((i: any) => i.integration_type === 'twilio');
        if (!twilioInt) throw new Error('No active Twilio integration. Connect Twilio in Integrations.');
        const twilioIntId = twilioInt.id;
        const { data: res, error } = await supabase.functions.invoke('twilio-messaging', {
          body: {
            integration_id: twilioIntId,
            to: data.twilioTo.trim(),
            channel: data.channel,
            body: briefText || 'Test from Vee.',
            ...(data.twilioFromNumberId ? { from_number_id: data.twilioFromNumberId } : {}),
          },
        });
        if (error) {
          // Extract actual error from response body (supabase-js wraps non-2xx as FunctionsHttpError)
          const context = (error as any)?.context;
          if (context && typeof context.json === 'function') {
            try {
              const body = await context.json();
              if (body?.error) throw new Error(body.error);
            } catch (_) { /* fall through */ }
          }
          throw error;
        }
        if (res && !res.success && res.error) throw new Error(res.error);
      } else if (data.channel === 'email') {
        const recipients = (data.emailRecipients ?? '')
          .split(',')
          .map((r) => r.trim())
          .filter(Boolean);
        if (recipients.length === 0) {
          throw new Error('Enter at least one recipient email.');
        }

        // Resolve SendGrid integration via RPC if not already loaded
        let integrationId = sgIntegrationId;
        if (!integrationId) {
          const productId = workspace?.current_product_id;
          if (!productId) throw new Error('No workspace context — cannot resolve SendGrid integration.');
          const { data: intRows, error: intErr } = await supabase.rpc('get_integrations_for_product' as any, {
            p_user_id: user?.id,
            p_product_id: productId,
          });
          if (intErr) throw new Error(`Failed to look up SendGrid integration: ${intErr.message}`);
          const sgInt = (intRows as any[])?.find((i: any) => i.integration_type === 'sendgrid');
          if (!sgInt) throw new Error('No active SendGrid integration. Connect SendGrid in Integrations.');
          integrationId = sgInt.id;
        }

        const mode: 'standard' | 'template' = data.emailMode ?? 'standard';
        const categoriesList = (data.emailCategories ?? '')
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean);
        const ccList = (data.emailCc ?? '')
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean);
        const bccList = (data.emailBcc ?? '')
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean);

        const body: Record<string, unknown> = {
          integration_id: integrationId,
          mode,
          to: recipients,
          ...(data.emailFromOverride ? { from: data.emailFromOverride } : {}),
          ...(data.emailReplyTo ? { reply_to: data.emailReplyTo } : {}),
          ...(categoriesList.length ? { categories: categoriesList } : {}),
          ...(ccList.length ? { cc: ccList } : {}),
          ...(bccList.length ? { bcc: bccList } : {}),
        };

        if (mode === 'template') {
          if (!data.emailTemplateId) throw new Error('Pick a dynamic template to test.');
          body.template_id = data.emailTemplateId;
          // For a test send we just pass the variable map literally so
          // curly-brace tokens are visible in the delivered preview.
          body.dynamic_template_data = data.emailVariableMap ?? {};
        } else {
          body.subject = data.emailSubject || 'Test from Vee';
          body.body = briefText || 'Test from Vee.';
        }

        const { data: res, error } = await supabase.functions.invoke('sendgrid-send', { body });
        if (error) {
          // Extract the specific error message from the function response body.
          // The throw must live OUTSIDE the try-catch so it isn't swallowed.
          let specificMessage: string | null = null;
          const context = (error as any)?.context;
          if (context && typeof context.json === 'function') {
            try {
              const errBody = await context.json();
              if (errBody?.error) specificMessage = errBody.error;
              else if (errBody?.sendgrid_error) specificMessage = errBody.sendgrid_error;
            } catch (_) { /* body wasn't JSON */ }
          }
          throw new Error(specificMessage ?? (error as any)?.message ?? 'sendgrid-send failed');
        }
        if (res && res.error) throw new Error(res.error);
      } else if (data.channel === 'linkedin') {
        throw new Error('LinkedIn test messages require Gatekeeper approval.');
      }
      toast({ title: 'Test message sent', description: `Delivered to ${platformName}.` });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setTestError(msg);
      toast({ title: 'Test failed', description: msg, variant: 'destructive' });
    } finally {
      setTestSending(false);
    }
  }, [data, briefText, platformName, toast, workspace, user, resolveTeamsIntegration, sgIntegrationId]);

  // ── Copy diagnostic ───────────────────────────────────────────────────────
  const handleCopyDiag = useCallback(() => {
    if (!testError) return;
    const payload = JSON.stringify({
      nodeId: node?.id,
      channel: data.channel,
      destination: data.channel === 'slack' ? data.slackChannel : data.channel === 'teams' ? data.teamsChannel : data.channel === 'linkedin' ? 'LinkedIn Profile' : data.channel === 'whatsapp' || data.channel === 'sms' ? data.twilioTo : data.emailRecipients,
      timestamp: new Date().toISOString(),
      error: testError,
    }, null, 2);
    navigator.clipboard?.writeText(payload).catch(() => {});
    setDiagCopied(true);
    setTimeout(() => setDiagCopied(false), 2000);
  }, [testError, node?.id, data]);

  if (!node) return null;

  return (
    <>
      <Dialog open={open} onOpenChange={v => { if (!v) onClose(); }}>
        <DialogContent
          hideCloseButton
          className="p-0 gap-0 rounded-ds-16 border-0 overflow-hidden bg-white"
          style={{
            maxWidth: '1080px',
            width: '95vw',
            boxShadow: '0 2px 4px rgba(0,0,0,0.04), 0 8px 20px rgba(0,0,0,0.08), 0 24px 56px rgba(0,0,0,0.13)',
          }}
        >
          <DialogTitle className="sr-only">{platformName} Delivery</DialogTitle>
          <DialogDescription className="sr-only">Configure your {platformName} delivery node.</DialogDescription>

          {/* ── Full-height two-column layout ─────────────────────────────── */}
          <div className="flex" style={{ height: '82vh', maxHeight: '82vh' }}>

            {/* ── Left column: header + content + footer ───────────────── */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

              {/* Header */}
              <div className="flex items-center gap-4 px-6 pt-5 pb-4 border-b border-border/30 relative shrink-0">
                {/* Platform logo squircle */}
                <div className="w-10 h-10 rounded-ds-12 bg-white border border-black/8 shadow-[0_2px_8px_rgba(0,0,0,0.10)] flex items-center justify-center shrink-0 p-1.5">
                  {platformLogo
                    ? <img src={platformLogo} alt={platformName} className="w-full h-full object-contain" />
                    : <Mail className="w-5 h-5 text-[#594CE8]" />}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-[15px] font-black text-foreground tracking-tight">{platformName} Delivery</p>
                    <span className="text-[10px] font-bold tracking-[0.12em] text-[#594CE8] bg-[#594CE8]/10 border border-[#594CE8]/20 rounded-full px-2.5 py-0.5 uppercase">
                      Delivery
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {channelDescriptionMap[data.channel] ?? 'Send assembled insights and assets to your GTM team.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="absolute right-4 top-4 w-7 h-7 rounded-ds-8 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Scrollable content */}
              <div className="flex-1 overflow-y-auto">
              <div className="px-6 py-5 flex flex-col gap-5">

                {/* DESTINATION config */}
                <div>
                  {data.channel !== 'linkedin' && <MetaLabel>Destination</MetaLabel>}
                  <div className="mt-2 flex flex-col gap-2">
                    {data.channel === 'slack' && (
                      <>
                        <Input
                          value={data.slackChannel ?? ''}
                          onChange={e => patch('slackChannel', e.target.value)}
                          placeholder="#channel-name"
                          className="h-9 text-sm"
                        />
                        <Input
                          value={data.slackGroup ?? ''}
                          onChange={e => patch('slackGroup', e.target.value)}
                          placeholder="@notify-group (optional)"
                          className="h-9 text-sm"
                        />
                      </>
                    )}
                    {data.channel === 'teams' && (
                      <>
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center gap-2">
                            <div className="flex-1">
                              <Select
                                value={data.teamsTeamId ?? ''}
                                onValueChange={(val) => {
                                  patch('teamsTeamId', val);
                                  const tm = teamsOptions.find(t => t.id === val);
                                  if (tm) patch('teamsTeamName', tm.displayName);
                                  patch('teamsChannelId', undefined);
                                  patch('teamsChannel', '');
                                  setChannelOptions([]);
                                }}
                              >
                                <SelectTrigger className="h-9 text-sm">
                                  <div className="flex items-center gap-2">
                                    <Users className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                    <SelectValue placeholder={teamsLoading ? 'Loading teams…' : 'Select a Team'} />
                                  </div>
                                </SelectTrigger>
                                <SelectContent>
                                  {/* QA round 11 — icon lives on the trigger only.
                                      Putting it inside SelectItem makes SelectValue
                                      render it twice when a value is chosen. */}
                                  {data.teamsTeamId && data.teamsTeamName && !teamsOptions.some(t => t.id === data.teamsTeamId) && (
                                    <SelectItem key={data.teamsTeamId} value={data.teamsTeamId}>
                                      {data.teamsTeamName}
                                    </SelectItem>
                                  )}
                                  {teamsOptions.map((t) => (
                                    <SelectItem key={t.id} value={t.id}>
                                      {t.displayName}
                                    </SelectItem>
                                  ))}
                                  {teamsOptions.length === 0 && !teamsLoading && !data.teamsTeamId && (
                                    <SelectItem value="__none" disabled>No teams found</SelectItem>
                                  )}
                                </SelectContent>
                              </Select>
                            </div>
                            <button
                              type="button"
                              onClick={() => { setTeamsOptions([]); loadTeamsAndChannels(); }}
                              className="h-9 w-9 flex items-center justify-center rounded-ds-8 border border-border/50 text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors shrink-0"
                              title="Refresh teams list"
                            >
                              <RefreshCw className={cn("h-3.5 w-3.5", teamsLoading && "animate-spin")} />
                            </button>
                          </div>
                          <Select
                            value={data.teamsChannelId ?? ''}
                            onValueChange={(val) => {
                              patch('teamsChannelId', val);
                              const ch = channelOptions.find((c) => c.id === val);
                              if (ch) patch('teamsChannel', ch.displayName);
                            }}
                            disabled={!data.teamsTeamId}
                          >
                            <SelectTrigger className="h-9 text-sm">
                              <div className="flex items-center gap-2">
                                <Hash className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                <SelectValue placeholder={!data.teamsTeamId ? 'Select a team first' : channelsLoading ? 'Loading channels…' : 'Select a Channel'} />
                              </div>
                            </SelectTrigger>
                            <SelectContent>
                              {/* QA round 11 — icon only on the trigger. */}
                              {data.teamsChannelId && data.teamsChannel && !channelOptions.some(c => c.id === data.teamsChannelId) && (
                                <SelectItem key={data.teamsChannelId} value={data.teamsChannelId}>
                                  {data.teamsChannel}
                                </SelectItem>
                              )}
                              {channelOptions.map((c) => (
                                <SelectItem key={c.id} value={c.id}>
                                  <div className="flex items-center gap-2">
                                    {c.displayName}
                                    {c.membershipType === 'private' && (
                                      <span className="text-[9px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full">Private</span>
                                    )}
                                  </div>
                                </SelectItem>
                              ))}
                              {channelOptions.length === 0 && !channelsLoading && data.teamsTeamId && !data.teamsChannelId && (
                                <SelectItem value="__none" disabled>No channels found</SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                        </div>
                        <p className="text-[10px] text-muted-foreground">
                          Can't see your channel? Ensure Vee has been added to it in MS Teams.
                        </p>
                      </>
                    )}
                    {data.channel === 'email' && (() => {
                      const selectedTemplate = sgTemplates.find(
                        (t) => t.sendgrid_template_id === data.emailTemplateId,
                      );
                      const templateVars = Array.isArray(selectedTemplate?.variables)
                        ? (selectedTemplate!.variables as string[])
                        : [];
                      const verifiedSenders = sgSenders.filter((s) => s.verified);
                      const variableMap = data.emailVariableMap ?? {};
                      const mode: 'standard' | 'template' = data.emailMode ?? 'standard';
                      return (
                        <>
                          <Input
                            value={data.emailRecipients ?? ''}
                            onChange={(e) => patch('emailRecipients', e.target.value)}
                            placeholder="recipient@company.com, another@company.com"
                            className="h-9 text-sm"
                          />

                          {sgError && (
                            <div className="flex items-start gap-2 text-xs text-muted-foreground rounded-ds-8 border border-[#E1DBFF] bg-[#F5F3FF]/60 px-3 py-2">
                              <AlertCircle className="w-3.5 h-3.5 text-[#594CE8] shrink-0 mt-0.5" />
                              <span>{sgError}</span>
                            </div>
                          )}
                          {!sgLoading && !sgError && !sgIntegrationId && (
                            <div className="flex items-start gap-2 text-xs text-muted-foreground rounded-ds-8 border border-border/50 bg-muted/30 px-3 py-2">
                              <AlertCircle className="w-3.5 h-3.5 text-muted-foreground shrink-0 mt-0.5" />
                              <span>
                                SendGrid isn't connected for this workspace yet. Connect it at{' '}
                                <a
                                  href="/integrations/sendgrid"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#594CE8] hover:underline"
                                >
                                  Integrations → SendGrid
                                </a>{' '}
                                to unlock dynamic templates.
                              </span>
                            </div>
                          )}

                          <Tabs
                            value={mode}
                            onValueChange={(v) => patch('emailMode', v === 'template' ? 'template' : 'standard')}
                            className="mt-1"
                          >
                            {/* QA r11 — full-width grid on the DS segmented variant;
                                keep the default h-10 so the active chip + inset
                                track shadow read correctly and both labels stay
                                fully visible. */}
                            <TabsList className="grid w-full grid-cols-2">
                              <TabsTrigger value="standard">
                                Standard
                              </TabsTrigger>
                              <TabsTrigger value="template" className="gap-1.5">
                                <FileText className="h-3.5 w-3.5" />
                                Dynamic Template
                              </TabsTrigger>
                            </TabsList>

                            <TabsContent value="standard" className="mt-3">
                              <div className={cn(
                                'rounded-ds-12 border overflow-hidden transition-all h-[50px]',
                                !hasSubject ? 'border-[#c9201d] focus-within:border-[#c9201d] focus-within:ring-1 focus-within:ring-[#E1DBFF]'
                                  : 'border-border/60 focus-within:border-[#594CE8]/50 focus-within:ring-1 focus-within:ring-[#594CE8]/20',
                              )}>
                                <ThinkPillEditor
                                  key={`subj-${node?.id}`}
                                  segments={subjSegs}
                                  onChange={setSubjSegs}
                                  variables={allVars}
                                  placeholder="Subject line (required)"
                                  rows={1}
                                  className="text-sm"
                                />
                              </div>
                              {!hasSubject && (
                                <p className="text-[10px] text-[#c9201d] mt-1">A subject line is required for email delivery.</p>
                              )}
                              <p className="text-[10px] text-muted-foreground mt-2">
                                The Message editor below becomes the plain-text body of the email.
                              </p>
                            </TabsContent>

                            <TabsContent value="template" className="mt-3 flex flex-col gap-3">
                              <div>
                                <p className="text-[10px] font-bold tracking-[0.15em] text-muted-foreground uppercase mb-1.5">
                                  Template
                                </p>
                                {sgLoading ? (
                                  <div className="flex items-center gap-2 text-xs text-muted-foreground px-3 py-2 rounded-ds-8 border border-border/50 bg-muted/20">
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    Loading SendGrid templates…
                                  </div>
                                ) : sgTemplates.length === 0 ? (
                                  <p className="text-xs italic text-muted-foreground">
                                    No dynamic templates synced yet. Run a sync from{' '}
                                    <a
                                      href="/integrations/sendgrid"
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-[#594CE8] hover:underline"
                                    >
                                      Integrations → SendGrid
                                    </a>
                                    .
                                  </p>
                                ) : (
                                  <Select
                                    value={data.emailTemplateId || ''}
                                    onValueChange={(v) => {
                                      patch('emailTemplateId', v);
                                      // Reset variable map when template changes
                                      patch('emailVariableMap', {});
                                    }}
                                  >
                                    <SelectTrigger className="h-9 text-sm">
                                      <SelectValue placeholder="Pick a template" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {sgTemplates.map((t) => (
                                        <SelectItem key={t.id} value={t.sendgrid_template_id}>
                                          {t.name || t.sendgrid_template_id}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                )}
                                {selectedTemplate?.active_version_subject && (
                                  <p className="text-[10px] text-muted-foreground mt-1.5 truncate">
                                    Subject: {selectedTemplate.active_version_subject}
                                  </p>
                                )}
                              </div>

                              {selectedTemplate && templateVars.length > 0 && (
                                <div>
                                  <p className="text-[10px] font-bold tracking-[0.15em] text-muted-foreground uppercase mb-1.5">
                                    Variable Mapping
                                  </p>
                                  <p className="text-[10px] text-muted-foreground mb-2">
                                    Bind each template variable to an upstream token. Unmapped variables render as blank.
                                  </p>
                                  <div className="flex flex-col gap-2">
                                    {templateVars.map((v) => (
                                      <div key={v} className="grid grid-cols-[120px,1fr] items-center gap-2">
                                        <Badge
                                          variant="outline"
                                          className="text-[10px] font-mono truncate justify-start"
                                          title={`{{${v}}}`}
                                        >
                                          {`{{${v}}}`}
                                        </Badge>
                                        <Input
                                          value={variableMap[v] ?? ''}
                                          onChange={(e) =>
                                            patch('emailVariableMap', {
                                              ...variableMap,
                                              [v]: e.target.value,
                                            })
                                          }
                                          placeholder="{{trigger.first_name}}"
                                          className="h-8 text-xs font-mono"
                                        />
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                              {selectedTemplate && templateVars.length === 0 && (
                                <p className="text-[10px] italic text-muted-foreground">
                                  This template has no Handlebars variables to bind.
                                </p>
                              )}
                            </TabsContent>
                          </Tabs>

                          <Accordion type="single" collapsible className="mt-1">
                            <AccordionItem value="advanced" className="border-border/50">
                              <AccordionTrigger className="text-[10px] font-bold tracking-[0.15em] text-muted-foreground uppercase py-2 hover:no-underline">
                                Advanced Options
                              </AccordionTrigger>
                              <AccordionContent className="pt-2 pb-1">
                                <div className="flex flex-col gap-3">
                                  <div>
                                    <p className="text-[10px] text-muted-foreground mb-1">From (sender override)</p>
                                    {verifiedSenders.length > 0 ? (
                                      <Select
                                        value={data.emailFromOverride || '__default__'}
                                        onValueChange={(v) => patch('emailFromOverride', v === '__default__' ? '' : v)}
                                      >
                                        <SelectTrigger className="h-8 text-xs">
                                          <SelectValue placeholder="Integration default" />
                                        </SelectTrigger>
                                        <SelectContent>
                                          <SelectItem value="__default__" className="text-xs">
                                            Integration default
                                          </SelectItem>
                                          {verifiedSenders.map((s) => (
                                            <SelectItem key={s.id} value={s.from_email} className="text-xs">
                                              {s.from_name ? `${s.from_name} — ${s.from_email}` : s.from_email}
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    ) : (
                                      <Input
                                        value={data.emailFromOverride ?? ''}
                                        onChange={(e) => patch('emailFromOverride', e.target.value)}
                                        placeholder="hello@yourdomain.com"
                                        className="h-8 text-xs"
                                      />
                                    )}
                                  </div>
                                  <div>
                                    <p className="text-[10px] text-muted-foreground mb-1">Reply-To</p>
                                    <Input
                                      value={data.emailReplyTo ?? ''}
                                      onChange={(e) => patch('emailReplyTo', e.target.value)}
                                      placeholder="replies@yourdomain.com"
                                      className="h-8 text-xs"
                                    />
                                  </div>
                                  <div>
                                    <p className="text-[10px] text-muted-foreground mb-1">Categories (comma-separated)</p>
                                    <Input
                                      value={data.emailCategories ?? ''}
                                      onChange={(e) => patch('emailCategories', e.target.value)}
                                      placeholder="onboarding, nurture"
                                      className="h-8 text-xs"
                                    />
                                  </div>
                                  <div>
                                    <p className="text-[10px] text-muted-foreground mb-1">CC</p>
                                    <Input
                                      value={data.emailCc ?? ''}
                                      onChange={(e) => patch('emailCc', e.target.value)}
                                      placeholder="cc@yourdomain.com"
                                      className="h-8 text-xs"
                                    />
                                  </div>
                                  <div>
                                    <p className="text-[10px] text-muted-foreground mb-1">BCC</p>
                                    <Input
                                      value={data.emailBcc ?? ''}
                                      onChange={(e) => patch('emailBcc', e.target.value)}
                                      placeholder="bcc@yourdomain.com"
                                      className="h-8 text-xs"
                                    />
                                  </div>
                                </div>
                              </AccordionContent>
                            </AccordionItem>
                          </Accordion>
                        </>
                      );
                    })()}
                    {data.channel === 'linkedin' && (
                      <>
                        {/* Post Type — 3-column grid */}
                        <div>
                          <MetaLabel>Post Type</MetaLabel>
                          <div className="mt-2 grid grid-cols-3 gap-3">
                            {([
                              { id: 'text' as const, title: 'Text Post', desc: 'Share an update, insight, or narrative with your network.', icon: (
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 6.1H3"/><path d="M21 12.1H3"/><path d="M15.1 18H3"/></svg>
                              )},
                              { id: 'image' as const, title: 'Image Post', desc: 'Attach a visual from an upstream Asset node.', icon: (
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M19 4H5a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3m1 13a1 1 0 0 1-.29.71L16 14l-2 2-6-6-4 4V7a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1zm-2-7a2 2 0 1 1-2-2 2 2 0 0 1 2 2"></path></svg>
                              )},
                              { id: 'video' as const, title: 'Video Post', desc: 'Attach a video from an upstream Asset node.', icon: (
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M19 4H5a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3m-9 12V8l6 4z"></path></svg>
                              )},
                            ]).map(opt => {
                              const selected = opt.id === data.linkedinPostType || (opt.id === 'text' && !data.linkedinPostType);
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => patch('linkedinPostType', opt.id)}
                                  className={cn(
                                    'flex flex-col items-start gap-2 p-4 rounded-ds-12 border-2 text-left transition-all',
                                    selected
                                      ? 'bg-[#0D4BA8]/5 border-[#0D4BA8] shadow-sm'
                                      : 'bg-white border-border/40 hover:border-[#0D4BA8]/30',
                                  )}
                                >
                                  <div className={cn(
                                    'w-10 h-10 rounded-ds-12 flex items-center justify-center',
                                    selected ? 'bg-[#0D4BA8]/10 text-[#0D4BA8]' : 'bg-muted/50 text-muted-foreground',
                                  )}>
                                    {opt.icon}
                                  </div>
                                  <div>
                                    <p className={cn('text-sm font-bold', selected ? 'text-[#0D4BA8]' : 'text-foreground')}>{opt.title}</p>
                                    <p className="text-[10px] text-muted-foreground leading-snug mt-0.5">{opt.desc}</p>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        {/* Visibility — consistent LinkedIn blue */}
                        <div>
                          <MetaLabel>Audience</MetaLabel>
                          <div className="mt-2 grid grid-cols-2 gap-3">
                            {([
                              { id: 'PUBLIC' as const, title: 'Public', desc: 'Visible to anyone on LinkedIn.', icon: (
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                              )},
                              { id: 'CONNECTIONS' as const, title: 'Connections', desc: 'Visible only to your connections.', icon: (
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                              )},
                            ]).map(opt => {
                              const selected = opt.id === 'PUBLIC'
                                ? (data.linkedinVisibility === 'PUBLIC' || !data.linkedinVisibility)
                                : data.linkedinVisibility === 'CONNECTIONS';
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => patch('linkedinVisibility', opt.id)}
                                  className={cn(
                                    'flex items-center gap-3 p-3.5 rounded-ds-12 border-2 text-left transition-all',
                                    selected
                                      ? 'bg-[#0D4BA8]/5 border-[#0D4BA8] shadow-sm'
                                      : 'bg-white border-border/40 hover:border-[#0D4BA8]/30',
                                  )}
                                >
                                  <div className={cn('w-9 h-9 rounded-ds-8 flex items-center justify-center shrink-0', selected ? 'bg-[#0D4BA8]/10 text-[#0D4BA8]' : 'bg-muted/50 text-muted-foreground')}>
                                    {opt.icon}
                                  </div>
                                  <div>
                                    <p className={cn('text-xs font-bold', selected ? 'text-[#0D4BA8]' : 'text-foreground')}>{opt.title}</p>
                                    <p className="text-[10px] text-muted-foreground leading-snug">{opt.desc}</p>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        {(data.linkedinPostType === 'image' || data.linkedinPostType === 'video') && (
                          <div>
                            <MetaLabel>{data.linkedinPostType === 'video' ? 'Video Source' : 'Image Source'}</MetaLabel>
                            <Input
                              value={data.linkedinMediaRef ?? ''}
                              onChange={e => patch('linkedinMediaRef', e.target.value)}
                              placeholder={`{{asset.nodeId.url}} — reference to upstream ${data.linkedinPostType} asset`}
                              className="mt-1.5 h-9 text-sm font-mono"
                            />
                          </div>
                        )}
                        <p className="text-[10px] text-muted-foreground">
                          Requires a Gatekeeper node upstream for human approval before posting.
                        </p>
                      </>
                    )}
                    {(data.channel === 'whatsapp' || data.channel === 'sms') && (
                      <>
                        {twilioPhoneNumbers.length > 1 && (
                          <div>
                            <p className="text-[10px] text-muted-foreground mb-1 font-medium">Send from</p>
                            <Select
                              value={data.twilioFromNumberId ?? ''}
                              onValueChange={v => patch('twilioFromNumberId', v || undefined)}
                            >
                              <SelectTrigger className="h-8 text-xs font-mono">
                                <SelectValue placeholder="Default number" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="" className="text-xs">Default number</SelectItem>
                                {twilioPhoneNumbers.map(p => (
                                  <SelectItem key={p.id} value={p.id} className="text-xs font-mono">
                                    {p.phone_number}{p.friendly_name ? ` (${p.friendly_name})` : ''}{p.is_default ? ' ★' : ''}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                        <Input
                          value={data.twilioTo ?? ''}
                          onChange={e => patch('twilioTo', e.target.value)}
                          placeholder="+447700900000 or {{trigger.phone_number}}"
                          className="h-9 text-sm font-mono"
                        />
                        <p className="text-[10px] text-muted-foreground">
                          Enter a phone number with country code, or use a variable token like {'{{trigger.phone_number}}'}.
                        </p>
                      </>
                    )}
                  </div>
                </div>

                {/* CONNECTION STATUS */}
                <div className="flex items-center justify-between px-3 py-2 rounded-ds-8 bg-muted/30 border border-border/40">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#52c49d] shrink-0" />
                    <span className="text-[10px] font-bold tracking-[0.1em] text-muted-foreground uppercase">Connected</span>
                  </div>
                  {/* QA round 11 — email surface is backed by SendGrid; linkedin
                      by Linkedin Marketing; whatsapp/sms by Twilio. Map each
                      surface to its integration slug so the Manage link resolves
                      to an actual integration detail page. */}
                  <a
                    href={`/integrations/${
                      data.channel === 'email'    ? 'sendgrid' :
                      data.channel === 'whatsapp' ? 'twilio'   :
                      data.channel === 'sms'      ? 'twilio'   :
                      data.channel === 'linkedin' ? 'linkedin' :
                      data.channel === 'teams'    ? 'teams'    :
                      data.channel === 'slack'    ? 'slack'    :
                      data.channel
                    }`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground hover:text-[#594CE8] transition-colors"
                    title="Manage integration settings"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Manage
                  </a>
                </div>

                {/* MESSAGE composer */}
                <div>
                  <MetaLabel>Message</MetaLabel>
                  <div className="mt-1.5 rounded-ds-12 border border-border/60 overflow-hidden focus-within:border-[#594CE8]/50 focus-within:ring-1 focus-within:ring-[#594CE8]/20 transition-all">
                    <ThinkPillEditor
                      key={`msg-${node.id}`}
                      segments={msgSegs}
                      onChange={setMsgSegs}
                      variables={allVars}
                      placeholder="Type your message… use @ to insert data tokens"
                      rows={5}
                    />
                  </div>
                </div>

                {/* Error overlay (inline) */}
                {testError && (
                  <div className="rounded-ds-12 border border-[#E1DBFF] bg-[#F5F3FF]/80 px-4 py-3">
                    <div className="flex items-start gap-2 mb-2">
                      <AlertCircle className="w-4 h-4 text-[#c9201d] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-semibold text-[#c9201d]">Delivery Error</p>
                        <p className="text-xs text-[#c9201d] mt-0.5 leading-snug">{testError}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        type="button"
                        onClick={handleCopyDiag}
                        className="flex items-center gap-1.5 text-[11px] font-medium text-[#c9201d] hover:text-[#c9201d] border border-[#E1DBFF] rounded-ds-8 px-2.5 py-1 hover:bg-[#F5F3FF] transition-colors"
                      >
                        {diagCopied ? <VeeCircleCheck className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {diagCopied ? 'Copied!' : 'Copy Diagnostic Info'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTechDetailsOpen(o => !o)}
                        className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {techDetailsOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        Technical Details
                      </button>
                    </div>
                    {techDetailsOpen && (
                      <pre className="mt-2 px-3 py-2 rounded-ds-8 bg-white border border-[#F5F3FF] text-[10px] font-mono text-[#c9201d] whitespace-pre-wrap break-all max-h-32 overflow-y-auto">
                        {JSON.stringify({ error_code: 404, message: testError, channel: data.channel }, null, 2)}
                      </pre>
                    )}
                  </div>
                )}

                {/* INTENT CONTRACT */}
                <div className="rounded-ds-12 bg-[#ECF5FF] border border-[#ECF5FF] px-4 py-3">
                  <div className="flex items-center gap-1.5 mb-1">
                    <MetaLabel>Intent Contract</MetaLabel>
                  </div>
                  <p className="text-xs text-[#0D4BA8] leading-relaxed italic">
                    {intentContract || `Vee will deliver your message via ${platformName}.`}
                  </p>
                </div>

              </div>
              </div>{/* end scrollable content */}

              {/* ── Footer — inside left column ───────────────────────── */}
              <div className="px-6 py-4 border-t border-border/30 bg-white/80 backdrop-blur-sm flex items-center justify-between gap-3 shrink-0">
                {/* Left: test + preview actions */}
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSendTest}
                    disabled={testSending || !canSave}
                    className="h-9 text-xs gap-1.5 text-[#594CE8] border-[#594CE8]/30 hover:bg-[#594CE8]/8 hover:border-[#594CE8]/50"
                  >
                    {testSending
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      : <Play className="w-3.5 h-3.5" />}
                    {testSending ? 'Sending…' : 'Send Test Message'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowPreview(true)}
                    className="h-9 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Preview Card
                  </Button>
                </div>
                {/* Right: cancel + save */}
                <div className="flex items-center gap-3">
                  <Button variant="outline" size="sm" onClick={onClose} className="h-9 text-xs">
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSave}
                    disabled={!canSave}
                    className="bg-primary hover:bg-primary/90 min-w-[120px] h-9 rounded-[999px] text-xs font-semibold text-primary-foreground shadow-[0_2px_8px_rgba(89,76,232,0.3)] disabled:opacity-50"
                  >
                    Save Delivery Node
                  </Button>
                </div>
              </div>
            </div>{/* end left column */}

            {/* ── Right: Available Data + Available Assets sidebar ──────── */}
            <div className="w-64 shrink-0 border-l border-border/30 bg-[#F8F8FF] overflow-y-auto px-5 py-5 flex flex-col gap-4">

              {/* AVAILABLE DATA */}
              <div>
                <div className="flex items-center gap-1.5 mb-3">
                  <Database className="w-3.5 h-3.5 text-[#594CE8]" />
                  <MetaLabel>Available Data</MetaLabel>
                </div>
                <AvailableDataPanel
                  groupedVars={dataGrouped}
                  openGroups={openGroups}
                  onToggleGroup={(group) => setOpenGroups(prev => ({ ...prev, [group]: !prev[group] }))}
                  onInsertVariable={(v) => {
                    const pill = buildPillFromInsert(v);
                    setMsgSegs(prev => [...prev, pill]);
                  }}
                />
              </div>

              {/* AVAILABLE ASSETS */}
              <div>
                <div className="flex items-center gap-1.5 mb-3">
                  <AvailableAssetsHeaderIcon />
                  <MetaLabel>Available Assets</MetaLabel>
                </div>
                {upstreamAssetVars.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground italic leading-snug">
                    No upstream assets. Connect an Asset node to inject video, slide, or document URLs.
                  </p>
                ) : (
                  <div>
                    {upstreamAssetVars.map(v => (
                      <SharedTokenRow
                        key={v.token}
                        group="Assets"
                        label={v.label}
                        token={v.token}
                        onInsert={(vi) => {
                          const pill = buildPillFromInsert(vi);
                          setMsgSegs(prev => [...prev, pill]);
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Footer hint */}
              <p className="text-[10px] text-muted-foreground mt-auto pt-3 border-t border-border/30">
                Type <code className="bg-muted px-0.5 rounded text-[9px]">@</code> in the Message to insert any token, or click <strong>+</strong> to copy.
              </p>
            </div>

          </div>{/* end outer flex */}

        </DialogContent>
      </Dialog>

      {/* Preview Card Overlay */}
      {showPreview && (
        <PreviewOverlay
          data={data}
          briefText={briefText}
          onClose={() => setShowPreview(false)}
        />
      )}
    </>
  );
}
