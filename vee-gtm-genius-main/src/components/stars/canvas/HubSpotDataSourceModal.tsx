import { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { setRLSContext } from '@/lib/supabaseRLS';
import { useUser } from '@clerk/clerk-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Check, Pencil, ChevronDown, Plus, X, ArrowLeft, Info } from "@/components/icons/ds";
import { Loader2, Settings2 } from "lucide-react";
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { CustomSparklesIcon } from '@/components/stars/canvas/icons/FlowIcons';

// ── Custom Hub Icons (SVG) ────────────────────────────────────────────────────
const HubGrad = ({ id }: { id: string }) => (
  <defs>
    <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stopColor="#594CE8" />
      <stop offset="50%" stopColor="#594CE8" />
      <stop offset="100%" stopColor="#c9201d" />
    </linearGradient>
  </defs>
);

const SalesHubIcon = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
    <HubGrad id="sg" />
    {/* 4-pointed star / sparkle */}
    <path d="M50 6 L57 43 L94 50 L57 57 L50 94 L43 57 L6 50 L43 43 Z" fill="url(#sg)" />
  </svg>
);

const MarketingHubIcon = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
    <HubGrad id="mg" />
    {/* Lightning bolt */}
    <path d="M62 8 L24 56 L46 56 L38 92 L76 44 L54 44 Z" fill="url(#mg)" />
  </svg>
);

const ServiceHubIcon = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
    <HubGrad id="svcg" />
    {/* Heart */}
    <path d="M50 84 C47 81 10 57 10 34 C10 20 20 10 34 10 C41 10 47 14 50 19 C53 14 59 10 66 10 C80 10 90 20 90 34 C90 57 53 81 50 84Z" fill="url(#svcg)" />
  </svg>
);

const HUB_ICONS = {
  'Sales Hub': SalesHubIcon,
  'Marketing Hub': MarketingHubIcon,
  'Service Hub': ServiceHubIcon,
} as const;

// ── Sentence Builder constants ────────────────────────────────────────────────
type FieldType = 'text' | 'number' | 'date';

const DEAL_FIELDS: { value: string; label: string; type: FieldType }[] = [
  { value: 'deal_name',        label: 'Deal Name',     type: 'text'   },
  { value: 'deal_stage_label', label: 'Deal Stage',    type: 'text'   },
  { value: 'pipeline_label',   label: 'Pipeline',      type: 'text'   },
  { value: 'amount',           label: 'Amount',        type: 'number' },
  { value: 'close_date',       label: 'Close Date',    type: 'date'   },
  { value: 'owner_name',       label: 'Owner',         type: 'text'   },
  { value: 'company_name',     label: 'Company Name',  type: 'text'   },
  { value: 'deal_type',        label: 'Deal Type',     type: 'text'   },
  { value: 'lead_source',      label: 'Lead Source',   type: 'text'   },
  { value: 'utm_campaign',     label: 'UTM Campaign',  type: 'text'   },
  { value: 'utm_source',       label: 'UTM Source',    type: 'text'   },
];

const MATCH_TYPES_BY_TYPE: Record<FieldType, { value: string; label: string }[]> = {
  text: [
    { value: 'EQ',       label: 'IS'           },
    { value: 'NEQ',      label: 'IS NOT'       },
    { value: 'CONTAINS', label: 'CONTAINS'     },
    { value: 'HAS',      label: 'HAS A VALUE'  },
  ],
  number: [
    { value: 'EQ',  label: 'IS'            },
    { value: 'NEQ', label: 'IS NOT'        },
    { value: 'GT',  label: 'IS MORE THAN'  },
    { value: 'LT',  label: 'IS LESS THAN'  },
    { value: 'HAS', label: 'HAS A VALUE'   },
  ],
  date: [
    { value: 'GT',  label: 'IS AFTER'   },
    { value: 'LT',  label: 'IS BEFORE'  },
    { value: 'EQ',  label: 'IS'         },
    { value: 'HAS', label: 'HAS A VALUE'},
  ],
};

const OPERATOR_LABELS: Record<string, string> = {
  EQ:       'IS',
  NEQ:      'IS NOT',
  GT:       'IS MORE THAN',
  LT:       'IS LESS THAN',
  CONTAINS: 'CONTAINS',
  HAS:      'HAS A VALUE',
};

const MAX_RESULTS_OPTIONS = [10, 25, 50, 100, 250, 500].map(v => ({ value: String(v), label: String(v) }));

const LOOKBACK_OPTIONS = [
  { value: 'Last 7 days',   label: 'Last 7 days'   },
  { value: 'Last 30 days',  label: 'Last 30 days'  },
  { value: 'Last 90 days',  label: 'Last 90 days'  },
  { value: 'Last 180 days', label: 'Last 180 days' },
  { value: 'Last 365 days', label: 'Last 365 days' },
  { value: 'All time',      label: 'All time'      },
];

function getMatchTypes(fieldValue: string) {
  const fieldDef = DEAL_FIELDS.find(f => f.value === fieldValue);
  return MATCH_TYPES_BY_TYPE[fieldDef?.type ?? 'text'];
}

// ── Liquid-glass style (QA round 10) ──────────────────────────────────────────
// Applied to every interactive element inside a rule row so the pills, operator
// selector and value input all read as a single frosted-glass surface.
const GLASS_STYLE: React.CSSProperties = {
  backdropFilter: 'blur(28px) saturate(180%)',
  WebkitBackdropFilter: 'blur(28px) saturate(180%)',
  background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.78), rgba(255, 255, 255, 0.42))',
  boxShadow:
    'rgba(0, 0, 0, 0.07) 0px 24px 48px -20px, rgba(0, 0, 0, 0.05) 0px 8px 18px -12px, rgba(255, 255, 255, 0.92) 1px 1px inset, rgba(255, 255, 255, 0.22) -1px -1px inset',
  border: '1px solid rgba(255, 255, 255, 0.6)',
  fontSize: '0.75rem',
};

// ── TokenPill ─────────────────────────────────────────────────────────────────
function TokenPill({
  value, options, onSelect, variant = 'primary',
}: {
  value: string;
  options: { value: string; label: string }[];
  onSelect: (v: string) => void;
  variant?: 'primary' | 'secondary' | 'glass';
}) {
  const [open, setOpen] = useState(false);
  const isGlass = variant === 'glass';
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          style={isGlass ? { ...GLASS_STYLE, color: '#46446C' } : undefined}
          className={cn(
            'inline-flex items-center gap-1.5 font-medium rounded-ds-12 transition-all',
            isGlass
              ? 'px-3 py-1.5 overflow-hidden'
              : variant === 'primary'
                ? 'text-xs px-3 py-1.5 border text-[#46446C] bg-white border-white/60 hover:shadow-sm shadow-[var(--card-shadow)]'
                : 'text-xs px-3 py-1.5 border text-foreground bg-white border-border/70 hover:border-border hover:shadow-sm shadow-[0_1px_2px_rgba(0,0,0,0.04)]',
          )}
        >
          {value}
          <ChevronDown className="h-3 w-3 opacity-60" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-44 p-1 z-[200]" align="start">
        {options.map(opt => (
          <button
            key={opt.value}
            type="button"
            onClick={() => { onSelect(opt.value); setOpen(false); }}
            className="w-full text-left text-xs px-3 py-1.5 rounded-md hover:bg-muted transition-colors flex items-center justify-between"
          >
            <span>{opt.label}</span>
            {opt.label === value && <Check className="h-3 w-3 text-[#46446C] shrink-0" />}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

// ── Types ────────────────────────────────────────────────────────────────────

interface QueryCondition {
  field: string;
  fieldLabel?: string;
  operator: string;
  value: string;
  logic?: 'AND' | 'OR';
}

interface QueryConfig {
  object: string;
  depth: number;
  lookback: string;
  conditions: QueryCondition[];
}

interface PreviewRow {
  id: string;
  [key: string]: any;
}

interface PreviewDebug {
  integration_id?: string;
  rowsForIntegration?: number;
  rowsAfterLookback?: number;
  matchingRows?: number;
  lookbackDays?: number | null;
  clauseCount?: number;
  sampleLabels?: {
    pipelines?: string[];
    stages?: string[];
  };
}

interface HubSpotDataSourceModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productId: string;
  initialConfig?: QueryConfig | null;
  initialTaskLabel?: string;
  /**
   * Original natural-language prompt the user typed when the node was first
   * created. Persisted alongside queryConfig so that when the user re-opens
   * the modal and clicks "Edit Request", the textarea is pre-populated with
   * their original request instead of being empty — preserving context.
   */
  initialPrompt?: string;
  onSave: (config: QueryConfig, taskLabel: string, prompt: string) => void;
}

type Hub = 'Sales Hub' | 'Marketing Hub' | 'Service Hub';

const HUBS: { id: Hub; label: string; desc: string }[] = [
  { id: 'Sales Hub',      label: 'Sales Hub',      desc: 'Deals, pipelines & revenue'  },
  { id: 'Marketing Hub',  label: 'Marketing Hub',  desc: 'Contacts, lists & campaigns' },
  { id: 'Service Hub',    label: 'Service Hub',    desc: 'Tickets, support & CSAT'     },
];

// ── System Metadata Label ─────────────────────────────────────────────────────
const MetaLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
    {children}
  </span>
);

export function HubSpotDataSourceModal({ open, onOpenChange, productId, initialConfig, initialTaskLabel, initialPrompt, onSave }: HubSpotDataSourceModalProps) {
  const { toast } = useToast();
  const { user } = useUser();
  const navigate = useNavigate();

  // Connection state
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [resolvedProductId, setResolvedProductId] = useState<string | null>(productId || null);
  const [integrationId, setIntegrationId] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // Hub selection
  const [selectedHub, setSelectedHub] = useState<Hub | null>(null);

  // NL input — seeded from initialPrompt so re-opening the modal preserves
  // the user's original request text.
  const [prompt, setPrompt] = useState(initialPrompt ?? '');
  const [isGenerating, setIsGenerating] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Query result
  const [queryConfig, setQueryConfig] = useState<QueryConfig | null>(initialConfig ?? null);

  // Preview
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [previewTotal, setPreviewTotal] = useState(0);
  const [previewDebug, setPreviewDebug] = useState<PreviewDebug | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [activeTab, setActiveTab] = useState('structure');
  const [taskLabel, setTaskLabel] = useState(initialTaskLabel ?? '');

  // Whether the user is currently editing the NL prompt. When true, the NL
  // input is shown even if queryConfig exists, so the user can re-run the
  // parser without losing their existing parsed query (they can click
  // "Back to Query" to return without re-parsing).
  const [isEditingRequest, setIsEditingRequest] = useState(false);

  // ── Check HubSpot connection ────────────────────────────────────────────────
  useEffect(() => {
    if (!open) return;
    (async () => {
      try {
        if (!user?.id) { setIsConnected(false); return; }

        await setRLSContext(user.id);

        if (productId) {
          const { data } = await supabase.rpc('get_integrations_for_product' as any, {
            p_user_id: user.id,
            p_product_id: productId,
          });
          const integrations = (data as any[]) || [];
          const hs = integrations.find((i: any) => i.integration_type === 'hubspot');
          setIsConnected(!!hs);
          if (hs) {
            setResolvedProductId(productId);
            setIntegrationId(hs.id);
          }
          return;
        }

        // No productId — resolve via team membership
        const { data: teams } = await supabase
          .from('team_members')
          .select('team_id')
          .eq('user_id', user.id);

        if (!teams?.length) { setIsConnected(false); return; }

        const teamIds = teams.map((t: any) => t.team_id);
        const { data: portfolios } = await supabase
          .from('portfolios')
          .select('id')
          .in('team_id', teamIds);

        if (!portfolios?.length) { setIsConnected(false); return; }

        const portfolioIds = portfolios.map((p: any) => p.id);
        const { data: products } = await supabase
          .from('products')
          .select('id')
          .in('portfolio_id', portfolioIds);

        if (!products?.length) { setIsConnected(false); return; }

        const productIds = products.map((p: any) => p.id);
        const { data: integrations } = await supabase
          .from('integrations')
          .select('id, product_id')
          .eq('integration_type', 'hubspot')
          .in('product_id', productIds)
          .limit(1);

        if (integrations?.length) {
          setIsConnected(true);
          setResolvedProductId(integrations[0].product_id);
          setIntegrationId(integrations[0].id);
        } else {
          setIsConnected(false);
        }
      } catch (err) {
        console.error('[HubSpot modal] connection check error:', err);
        setIsConnected(false);
      }
    })();
  }, [open, productId, user?.id]);

  // Load initial config
  useEffect(() => {
    if (initialConfig) setQueryConfig(initialConfig);
  }, [initialConfig]);

  // Rehydrate `selectedHub` when reopening with a saved config, so the
  // `handleGenerate` guard doesn't fire "Select a Hub" on users who never
  // had a chance to set it this session. Infer from `object`: `deals` →
  // Sales, `tickets` → Service, contacts/companies default to Marketing.
  // If nothing matches we leave it null so the tiles (now always visible
  // in edit mode) prompt the user to pick.
  useEffect(() => {
    if (!open || !initialConfig?.object) return;
    const obj = initialConfig.object.toLowerCase();
    if (obj === 'deals') setSelectedHub('Sales Hub');
    else if (obj === 'tickets') setSelectedHub('Service Hub');
    else if (obj === 'contacts' || obj === 'companies') setSelectedHub('Marketing Hub');
  }, [open, initialConfig?.object]);

  useEffect(() => {
    if (open) setTaskLabel(initialTaskLabel ?? '');
  }, [open, initialTaskLabel]);

  // Restore the original NL prompt whenever the modal is (re-)opened so that
  // clicking "Edit Request" shows the user's exact previous wording instead
  // of an empty textarea. Without this, the prompt state would reset on unmount
  // and the context the lay-person originally typed would be lost on re-entry.
  useEffect(() => {
    if (open) {
      setPrompt(initialPrompt ?? '');
      setIsEditingRequest(false);
    }
  }, [open, initialPrompt]);

  // ── Sentence Builder helpers ─────────────────────────────────────────────────
  const updateCondition = useCallback((idx: number, key: keyof QueryCondition, value: string) => {
    setQueryConfig(prev => {
      if (!prev) return prev;
      const updated = prev.conditions.map((c, i) => {
        if (i !== idx) return c;
        if (key === 'field') {
          const fieldDef = DEAL_FIELDS.find(f => f.value === value);
          const defaultOp = getMatchTypes(value)[0]?.value ?? 'EQ';
          return { ...c, field: value, fieldLabel: fieldDef?.label ?? value, operator: defaultOp, value: '' };
        }
        return { ...c, [key]: value };
      });
      return { ...prev, conditions: updated };
    });
  }, []);

  const addCondition = useCallback(() => {
    setQueryConfig(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        conditions: [...prev.conditions, { field: 'deal_name', fieldLabel: 'Deal Name', operator: 'EQ', value: '', logic: 'AND' }],
      };
    });
  }, []);

  const removeCondition = useCallback((idx: number) => {
    setQueryConfig(prev => {
      if (!prev) return prev;
      return { ...prev, conditions: prev.conditions.filter((_, i) => i !== idx) };
    });
  }, []);

  const toggleConditionLogic = useCallback((idx: number) => {
    setQueryConfig(prev => {
      if (!prev) return prev;
      const updated = prev.conditions.map((c, i) =>
        i !== idx ? c : { ...c, logic: (c.logic === 'OR' ? 'AND' : 'OR') as 'AND' | 'OR' },
      );
      return { ...prev, conditions: updated };
    });
  }, []);

  // ── Generate query via AI ───────────────────────────────────────────────────
  const handleGenerate = useCallback(async () => {
    if (!prompt.trim() || isGenerating) return;
    if (!selectedHub) {
      toast({ title: 'Select a Hub', description: 'Choose Sales, Marketing, or Service Hub before generating.', variant: 'destructive' });
      return;
    }
    setIsGenerating(true);
    try {
      const pid = resolvedProductId || productId;
      if (!pid) throw new Error('No product linked — connect HubSpot first');
      const { data, error } = await supabase.functions.invoke('hubspot-nl-query', {
        body: { product_id: pid, hub: selectedHub, prompt: prompt.trim() },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setQueryConfig(data.queryConfig);
      setPreviewRows([]);
      setPreviewDebug(null);
      setIsEditingRequest(false);
      setActiveTab('structure');
    } catch (err: any) {
      toast({ title: 'Generation failed', description: err.message ?? 'Please try again', variant: 'destructive' });
    } finally {
      setIsGenerating(false);
    }
  }, [prompt, selectedHub, productId, resolvedProductId, isGenerating, toast]);

  // ── Enter to generate ───────────────────────────────────────────────────────
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleGenerate();
    }
  }, [handleGenerate]);

  // ── Load preview (sync fresh data, then query local DB) ─────────────────────
  const loadPreview = useCallback(async () => {
    if (!queryConfig) return;
    setIsLoadingPreview(true);
    try {
      const pid = resolvedProductId || productId;

      // Sync fresh data from HubSpot before querying local tables
      if (integrationId) {
        setIsSyncing(true);
        try {
          await supabase.functions.invoke('hubspot-sync', {
            body: { integration_id: integrationId, sync_types: ['deals'], sync_source: 'preview' },
          });
        } catch (syncErr) {
          console.warn('[HubSpot preview] sync failed (continuing with stale data):', syncErr);
        } finally {
          setIsSyncing(false);
        }
      }

      const { data, error } = await supabase.functions.invoke('hubspot-nl-query', {
        body: { product_id: pid, preview: true, query_config: queryConfig },
      });
      if (error) throw error;
      setPreviewRows(data?.rows ?? []);
      setPreviewTotal(data?.total ?? 0);
      setPreviewDebug(data?.debug ?? null);
    } catch (err: any) {
      toast({ title: 'Preview failed', description: err.message, variant: 'destructive' });
    } finally {
      setIsLoadingPreview(false);
      setIsSyncing(false);
    }
  }, [queryConfig, productId, resolvedProductId, integrationId, toast]);

  useEffect(() => {
    if (activeTab === 'preview' && queryConfig && !isEditingRequest) loadPreview();
  }, [activeTab, queryConfig, isEditingRequest, loadPreview]);

  // ── Save ────────────────────────────────────────────────────────────────────
  const handleSave = () => {
    if (!queryConfig) return;
    // Pass the original NL prompt back so the caller can persist it on the
    // node data — this is what allows "Edit Request" to restore context on
    // subsequent opens.
    onSave(queryConfig, taskLabel, prompt);
    onOpenChange(false);
  };

  // Switch to the NL textarea WITHOUT destroying the already-parsed
  // queryConfig — the user can either press Enter to re-parse, or click
  // "Back to Query" to return to the existing parsed rules unchanged.
  const handleEditRequest = () => {
    setIsEditingRequest(true);
    setTimeout(() => textareaRef.current?.focus(), 100);
  };

  const handleBackToQuery = () => {
    setIsEditingRequest(false);
  };

  // ── Preview table helpers ─────────────────────────────────────────────────
  const COLUMN_LABELS: Record<string, string> = {
    deal_name:        'Deal',
    deal_stage_label: 'Stage',
    pipeline_label:   'Pipeline',
    amount:           'Amount',
    close_date:       'Close Date',
    owner_name:       'Owner',
    company_name:     'Company',
    deal_type:        'Deal Type',
    lead_source:      'Lead Source',
    create_date:      'Created',
  };

  const formatCellValue = (col: string, val: any): string => {
    if (val == null || val === '') return '—';
    if (col === 'amount') {
      const n = Number(val);
      if (!isNaN(n)) return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }).format(n);
    }
    if ((col === 'close_date' || col === 'create_date') && String(val).match(/^\d{4}-\d{2}-\d{2}/)) {
      return new Date(val).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    return String(val);
  };

  // Derive preview table columns
  const previewColumns = previewRows.length > 0
    ? Object.keys(previewRows[0]).filter(k => k !== 'id' && previewRows[0][k] != null).slice(0, 6)
    : [];

  // Show Hub tiles alongside the NL input whenever the input is visible.
  // Previously gated only on `!queryConfig`, which hid the tiles as soon as
  // the user generated once — so when they clicked "Edit Request" to reparse,
  // the selectedHub guard in `handleGenerate` would fire "Select a Hub" but
  // the UI offered no affordance to pick one. Loop broken by mirroring the
  // `showNlInput` condition here.
  const showHubTiles = !queryConfig || isEditingRequest;
  const showNlInput = !queryConfig || isEditingRequest;
  const canType = !!isConnected && !isGenerating;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="bg-[#594CE8]/[0.06] backdrop-blur-[6px]"
        className={cn(
          'sm:max-w-2xl p-0 gap-0 overflow-hidden rounded-ds-16',
          'border-0',
          'bg-white',
          'shadow-[0_2px_4px_rgba(0,0,0,0.04),_0_8px_20px_rgba(0,0,0,0.08),_0_24px_56px_rgba(0,0,0,0.13)]',
        )}
      >
        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-border/30">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-ds-12 bg-[#594CE8]/10 border border-[#594CE8]/20 flex items-center justify-center shrink-0">
              <img
                src="https://cdn.simpleicons.org/hubspot"
                alt="HubSpot"
                className="w-6 h-6 object-contain"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
            </div>
            <div>
              <DialogTitle className="text-sm font-semibold text-foreground leading-tight">HubSpot Data Source</DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Automating GTM intelligence via natural language</p>
            </div>
          </div>
          <div />
        </div>

        {/* TASK LABEL */}
        <div className="px-6 pt-4 pb-0">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">Task Label</span>
          </div>
          {/* QA round 10 — flat input pattern (matches SystemUpdateNodeModal);
              the Task Label reads as typography, not a data field. */}
          <input
            type="text"
            value={taskLabel}
            onChange={e => setTaskLabel(e.target.value)}
            placeholder="e.g. Fetch active deals in pipeline…"
            className="w-full border-0 bg-transparent px-0 text-sm text-foreground placeholder:text-muted-foreground/60 focus-visible:ring-0 focus-visible:ring-offset-0 shadow-none outline-none"
          />
        </div>

        <div className="px-6 py-5 space-y-5 max-h-[80vh] overflow-y-auto">

          {/* ── Hub Selection Tiles ──────────────────────────────────────── */}
          {showHubTiles && (
            <div className="space-y-2.5">
              <MetaLabel>Select Hub Context</MetaLabel>
              <div className="grid grid-cols-3 gap-3 mt-2">
                {HUBS.map(({ id, label, desc }) => {
                  const HubIcon = HUB_ICONS[id];
                  return (
                    <button
                      key={id}
                      onClick={() => setSelectedHub(id)}
                      disabled={!isConnected}
                      className={cn(
                        'rounded-ds-12 border p-4 text-left transition-all duration-150',
                        selectedHub === id
                          ? 'border-[#594CE8]/50 bg-[#594CE8]/5 shadow-[0_2px_8px_rgba(249,115,22,0.12)]'
                          : 'border-border/60 bg-white hover:border-[#594CE8]/30 hover:shadow-sm shadow-[0_1px_3px_rgba(0,0,0,0.04)]',
                        !isConnected && 'opacity-50 cursor-not-allowed'
                      )}
                    >
                      <div className="mb-2.5">
                        <HubIcon size={26} />
                      </div>
                      <p className={cn('text-xs font-semibold', selectedHub === id ? 'text-[#594CE8]' : 'text-foreground')}>{label}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-snug">{desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── Natural Language Input ───────────────────────────────────── */}
          {showNlInput && (
            <div className="rounded-ds-12 border border-border/50 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04),_0_4px_12px_rgba(0,0,0,0.04)] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <CustomSparklesIcon className="h-3.5 w-3.5" color="#46446C" />
                  <MetaLabel>Data Request</MetaLabel>
                </div>
                <div className="flex items-center gap-3">
                  {prompt.trim() && (
                    <span className="text-[11px] text-muted-foreground">
                      Press <kbd className="px-1.5 py-0.5 rounded border border-border bg-muted text-[10px] font-mono">Enter</kbd> to {isEditingRequest ? 're-parse' : 'generate'}
                    </span>
                  )}
                  {isEditingRequest && queryConfig && (
                    <button
                      type="button"
                      onClick={handleBackToQuery}
                      className="flex items-center gap-1 text-[11px] font-medium text-[#46446C] hover:text-[#323052] transition-colors"
                    >
                      <ArrowLeft className="h-3 w-3" />
                      Back to Query
                    </button>
                  )}
                </div>
              </div>
              <textarea
                ref={textareaRef}
                placeholder='e.g. "Find deals in EMEA pipeline over £10k closed last month where product is CaseTracker"'
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={!canType}
                rows={3}
                className={cn(
                  'w-full resize-none text-xs text-foreground bg-transparent outline-none placeholder:text-muted-foreground/50 leading-relaxed',
                  !canType && 'opacity-50 cursor-not-allowed'
                )}
              />
              <p className="text-[10px] text-muted-foreground">
                <kbd className="px-1 py-0.5 rounded border border-border text-[10px] font-mono bg-muted">Enter</kbd> to {isEditingRequest ? 're-parse' : 'generate'} · <kbd className="px-1 py-0.5 rounded border border-border text-[10px] font-mono bg-muted">Shift+Enter</kbd> for new line
              </p>
            </div>
          )}

          {/* ── Generating spinner ──────────────────────────────────────── */}
          {isGenerating && (
            <div className="flex items-center justify-center py-6 gap-3 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-[#46446C]" />
              Parsing your data request…
            </div>
          )}

          {/* ── Generated banner ─────────────────────────────────────────── */}
          {queryConfig && !isGenerating && !isEditingRequest && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <VeeCircleCheck className="h-3.5 w-3.5 text-[#52c49d]" />
                <MetaLabel>Query Generated</MetaLabel>
              </div>
              <button
                onClick={handleEditRequest}
                className="flex items-center gap-1 text-xs font-normal text-[#46446C] hover:text-[#323052] transition-colors"
              >
                <Pencil className="h-3 w-3" style={{ strokeWidth: 1.5 }} />
                Edit Request
              </button>
            </div>
          )}

          {/* ── Dual-View Tabs ──────────────────────────────────────────── */}
          {queryConfig && !isGenerating && !isEditingRequest && (
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              {/* QA round 10 — DS segmented control (same pattern used in
                  SystemUpdateNodeModal's Logical Action row). Fixed 2-column
                  grid so the two segments split the well evenly. */}
              {/* QA r12 — full-pill segmented control. */}
              <TabsList
                className="p-1 rounded-full bg-[#F5F3FF] grid gap-1 h-auto w-full shadow-[inset_0_2px_4px_0_rgb(0_0_0_/_.05)]"
                style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}
              >
                <TabsTrigger
                  value="structure"
                  className="rounded-full text-[13px] font-medium h-8 px-3 text-muted-foreground data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:bg-white data-[state=active]:shadow-[0_1px_2px_rgba(16,20,26,0.08)]"
                >
                  Query
                </TabsTrigger>
                <TabsTrigger
                  value="preview"
                  className="rounded-full text-[13px] font-medium h-8 px-3 text-muted-foreground data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:bg-white data-[state=active]:shadow-[0_1px_2px_rgba(16,20,26,0.08)]"
                >
                  Data Preview
                </TabsTrigger>
              </TabsList>

              {/* ── Query Structure ───────────────────────────────────────── */}
              <TabsContent value="structure" className="mt-5">
                <div className="space-y-5">

                  {/* TARGET OBJECT row */}
                  <div className="flex items-center gap-4">
                    <MetaLabel>Target Object</MetaLabel>
                    <TokenPill
                      value="Deals"
                      options={[{ value: 'deals', label: 'Deals' }]}
                      onSelect={() => {}}
                    />
                  </div>

                  {/* Conditions */}
                  <div className="space-y-2.5">
                    {queryConfig.conditions.map((cond, idx) => (
                      <div key={idx} className="flex items-center gap-3 group">
                        {/* Logic label column — QA round 10: indented AND/OR
                            chip sits inside a consistent #F8F8FF pill so the
                            palette stays on-DS. */}
                        <div className="flex items-center gap-2 w-20 shrink-0 pl-2">
                          <div className={cn(
                            'w-[5px] h-[5px] rounded-full transition-colors duration-150 shrink-0',
                            'bg-[#C7C7DF] group-hover:bg-[#46446C]',
                          )} />
                          {idx === 0 ? (
                            <span className="text-[10px] font-black tracking-[0.15em] uppercase text-[#918EB1]">WHERE</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => toggleConditionLogic(idx)}
                              title="Click to toggle AND / OR"
                              className={cn(
                                'text-[10px] font-black tracking-[0.15em] uppercase px-2 py-0.5 rounded-ds-8 border transition-colors',
                                'border-[#F8F8FF] bg-[#F8F8FF] text-[#46446C] hover:bg-white',
                              )}
                            >
                              {cond.logic === 'OR' ? 'OR' : 'AND'}
                            </button>
                          )}
                        </div>

                        {/* Rule cell — QA round 10: soft #f8f8ff row, each
                            interactive element inside gets the glass style. */}
                        <div
                          className={cn(
                            'flex-1 flex flex-wrap items-center gap-2 px-3 py-2 rounded-ds-12',
                            'border border-[#F8F8FF] bg-[#f8f8ff]',
                            'transition-all duration-150',
                          )}
                        >
                          {/* Field */}
                          <TokenPill
                            value={cond.fieldLabel ?? DEAL_FIELDS.find(f => f.value === cond.field)?.label ?? cond.field}
                            options={DEAL_FIELDS.map(f => ({ value: f.value, label: f.label }))}
                            onSelect={(v) => updateCondition(idx, 'field', v)}
                            variant="glass"
                          />
                          {/* Operator */}
                          <TokenPill
                            value={OPERATOR_LABELS[cond.operator] ?? cond.operator}
                            options={getMatchTypes(cond.field)}
                            onSelect={(v) => updateCondition(idx, 'operator', v)}
                            variant="glass"
                          />
                          {/* Value */}
                          {cond.operator !== 'HAS' && (
                            <input
                              style={{ ...GLASS_STYLE, color: '#46446C' }}
                              className={cn(
                                'inline-flex rounded-ds-12 px-3 py-[5px]',
                                'focus:outline-none overflow-hidden',
                                'min-w-[100px] max-w-[200px] placeholder:text-muted-foreground/40',
                              )}
                              value={cond.value}
                              onChange={(e) => updateCondition(idx, 'value', e.target.value)}
                              placeholder="value…"
                            />
                          )}
                        </div>

                        {/* Remove */}
                        <button
                          type="button"
                          onClick={() => removeCondition(idx)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity w-6 h-6 rounded-ds-8 flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/8"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}

                    {/* Add Rule — QA round 10: 0.75rem, left-aligned under the
                        rule column (no uppercase / tracking, no dot glyph). */}
                    <div className="flex items-center gap-3">
                      <div className="w-20 shrink-0" />
                      <button
                        type="button"
                        onClick={addCondition}
                        className="flex items-center gap-1.5 text-xs font-medium text-[#46446C] hover:text-[#323052] transition-colors"
                      >
                        <Plus className="h-3 w-3" />
                        Add Rule
                      </button>
                    </div>
                  </div>

                  {/* MAX RESULTS · TIME HORIZON · STATUS */}
                  <div className="pt-4 border-t border-border/30 flex flex-wrap items-end gap-8">
                    <div className="space-y-2">
                      <MetaLabel>Max Results</MetaLabel>
                      <TokenPill
                        value={String(queryConfig.depth)}
                        options={MAX_RESULTS_OPTIONS}
                        onSelect={(v) => setQueryConfig({ ...queryConfig, depth: parseInt(v) })}
                        variant="secondary"
                      />
                    </div>
                    <div className="space-y-2">
                      <MetaLabel>Time Horizon</MetaLabel>
                      <TokenPill
                        value={queryConfig.lookback}
                        options={LOOKBACK_OPTIONS}
                        onSelect={(v) => setQueryConfig({ ...queryConfig, lookback: v })}
                        variant="secondary"
                      />
                    </div>
                    <div className="ml-auto space-y-2">
                      <MetaLabel>Status</MetaLabel>
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-ds-12 text-xs font-semibold bg-[#52c49d] text-[#F8F8FF] shadow-sm">
                        <VeeCircleCheck className="h-3.5 w-3.5" />
                        Logic Validated
                      </div>
                    </div>
                  </div>

                </div>
              </TabsContent>

              {/* ── Data Preview ───────────────────────────────────────────── */}
              <TabsContent value="preview" className="mt-4">
                {isLoadingPreview ? (
                  <div className="space-y-2">
                    {isSyncing && (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground pb-1">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span>Syncing latest deals from HubSpot…</span>
                      </div>
                    )}
                    {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}
                  </div>
                ) : previewRows.length > 0 ? (
                  <div>
                    <p className="text-[10px] text-muted-foreground mb-2">
                      Showing {previewRows.length} of {previewTotal} results
                    </p>
                    <div className="border border-border/50 rounded-ds-12 overflow-x-auto shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-[#F8F8FF]/80 border-b border-border/40">
                            {previewColumns.map((col) => (
                              <TableHead key={col} className="text-[10px] font-black tracking-[0.1em] uppercase text-[#918EB1] h-8 px-3 whitespace-nowrap">
                                {COLUMN_LABELS[col] ?? col.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                              </TableHead>
                            ))}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {previewRows.map((row, i) => (
                            <TableRow key={i} className="hover:bg-[#F5F3FF]/60 transition-colors">
                              {previewColumns.map((col) => (
                                <TableCell key={col} className="text-xs py-2.5 px-3 max-w-[180px] truncate">
                                  {formatCellValue(col, row[col])}
                                </TableCell>
                              ))}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                ) : (
                  <div className="py-6 space-y-3">
                    {(() => {
                      const d = previewDebug;
                      const total = d?.rowsForIntegration ?? 0;
                      const afterLookback = d?.rowsAfterLookback ?? 0;
                      const matching = d?.matchingRows ?? 0;

                      let headline = 'No results returned. Try adjusting your rules.';
                      let detail: string | null = null;

                      if (d) {
                        if (total === 0) {
                          headline = 'No HubSpot deals have been synced for this product yet.';
                          detail = 'Open HubSpot integration settings and run a manual sync, then try again.';
                        } else if (afterLookback === 0 && total > 0) {
                          headline = `All ${total} synced deal${total === 1 ? '' : 's'} were created before your Time Horizon.`;
                          detail = 'Change Time Horizon to "All time" (or a wider window) and re-run the preview.';
                        } else if (matching === 0) {
                          headline = `${afterLookback} deal${afterLookback === 1 ? '' : 's'} available, but none match your rules.`;
                          detail = 'Check the pipeline / stage values below — the rule values need to match the labels HubSpot actually uses.';
                        }
                      }

                      return (
                        <>
                          <p className="text-xs text-muted-foreground text-center">{headline}</p>
                          {detail && (
                            <p className="text-[11px] text-muted-foreground/80 text-center max-w-md mx-auto">{detail}</p>
                          )}
                          {d && (
                            <div className="mx-auto max-w-md rounded-ds-12 border border-border/50 bg-[#F8F8FF]/60 px-4 py-3 space-y-2">
                              <div className="flex items-center gap-1.5 text-[10px] font-black tracking-[0.15em] uppercase text-[#918EB1]">
                                <Info className="h-3 w-3" />
                                Diagnostics
                              </div>
                              <div className="grid grid-cols-3 gap-2 text-[11px]">
                                <div>
                                  <div className="text-[9px] uppercase tracking-wide text-muted-foreground/70">Synced</div>
                                  <div className="font-semibold text-foreground">{total}</div>
                                </div>
                                <div>
                                  <div className="text-[9px] uppercase tracking-wide text-muted-foreground/70">In window</div>
                                  <div className="font-semibold text-foreground">{afterLookback}</div>
                                </div>
                                <div>
                                  <div className="text-[9px] uppercase tracking-wide text-muted-foreground/70">Matching</div>
                                  <div className="font-semibold text-foreground">{matching}</div>
                                </div>
                              </div>
                              {d.sampleLabels?.pipelines && d.sampleLabels.pipelines.length > 0 && (
                                <div className="pt-1.5 border-t border-border/40 space-y-1">
                                  <div className="text-[9px] uppercase tracking-wide text-muted-foreground/70">Actual pipeline labels in your data</div>
                                  <div className="flex flex-wrap gap-1">
                                    {d.sampleLabels.pipelines.map((p) => (
                                      <span key={p} className="text-[10px] px-2 py-0.5 rounded-md border border-border/50 bg-white text-foreground/80">{p}</span>
                                    ))}
                                  </div>
                                </div>
                              )}
                              {d.sampleLabels?.stages && d.sampleLabels.stages.length > 0 && (
                                <div className="space-y-1">
                                  <div className="text-[9px] uppercase tracking-wide text-muted-foreground/70">Actual stage labels</div>
                                  <div className="flex flex-wrap gap-1">
                                    {d.sampleLabels.stages.map((s) => (
                                      <span key={s} className="text-[10px] px-2 py-0.5 rounded-md border border-border/50 bg-white text-foreground/80">{s}</span>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          )}

          {/* ── Output Data ─────────────────────────────────────────────── */}
          {queryConfig && !isGenerating && !isEditingRequest && (
            <div className="space-y-2.5 border-t border-border/30 pt-4">
              <div className="flex items-center justify-between">
                <MetaLabel>Output Data</MetaLabel>
                <p className="text-[10px] text-muted-foreground">Variables passed to the Think node</p>
              </div>
              {/* QA round 10 — unified pill treatment matches the Apps
                  pills in AgentPreviewModal (round 8): rounded-full white fill
                  with card-shadow-lg elevation. No off-palette blue. */}
              <div className="flex flex-wrap gap-2">
                <span className="flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-foreground bg-white shadow-[var(--card-shadow-lg)] capitalize">
                  {queryConfig.object}
                </span>
                {queryConfig.conditions.length > 0 && (
                  <span className="flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground bg-white shadow-[var(--card-shadow-lg)]">
                    {queryConfig.conditions.length} condition{queryConfig.conditions.length !== 1 ? 's' : ''}
                  </span>
                )}
                <span className="flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground bg-white shadow-[var(--card-shadow-lg)]">
                  Max. {queryConfig.depth} results
                </span>
              </div>
            </div>
          )}
        </div>

        {/* ── Footer ───────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-border/30 bg-white/80 backdrop-blur-sm">
          {/* Connection badge + settings */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div className={cn(
                'w-2 h-2 rounded-full',
                isConnected ? 'bg-[#52c49d]' : 'bg-[#594CE8]',
              )} />
              <span className="text-[10px] font-black tracking-[0.15em] uppercase text-foreground/70">
                {isConnected === null ? 'Checking…' : isConnected ? 'Connected' : 'Disconnected'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => window.open('/integrations/hubspot', '_blank', 'noopener,noreferrer')}
              className="w-7 h-7 rounded-ds-8 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
            >
              <Settings2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-2.5">
            <Button variant="ghost" onClick={() => onOpenChange(false)} className="text-muted-foreground text-xs h-9">
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={!queryConfig}
              className="bg-primary hover:bg-primary/90 text-primary-foreground min-w-[130px] h-9 rounded-[999px] text-xs font-semibold shadow-[0_2px_8px_rgba(89,76,232,0.3)]"
            >
              Save Data Source
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
