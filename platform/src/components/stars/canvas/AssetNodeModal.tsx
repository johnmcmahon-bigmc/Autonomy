import { useState, useEffect, useCallback, useMemo } from 'react';
import type { Node, Edge } from '@xyflow/react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { X, ChevronDown, ChevronUp, Check, Copy, Database, Mic, FileText, Play, AlertCircle, RefreshCw, Search } from "@/components/icons/ds";
import { Film, Loader2 } from "lucide-react";
import { VeeCircleCheck, VeeLayers } from '@/components/icons/VeeIcons';
import { cn } from '@/lib/utils';
import { ThinkPillEditor } from './ThinkPillEditor';
import { getNodeLogo } from '@/lib/integrationIcons';
import { AvailableDataPanel, AvailableAssetsHeaderIcon, SidebarTokenRow as SharedTokenRow, buildPillFromInsert } from './SidebarDataTokens';
import { getAvailableVariables } from '@/lib/variableResolver';
import type { CanvasVariable } from '@/lib/variableResolver';
import { getUpstreamNodeIds } from './canvasUtils';
import { serializeSegments } from '@/types/thinkNode';
import type { Segment } from '@/types/thinkNode';
import { AssetsIcon } from './icons/FlowIcons';
import { supabase } from '@/integrations/supabase/client';
import { usePptxTemplates } from '@/hooks/usePptxTemplates';
import { usePptxProfile } from '@/hooks/usePptxProfiles';
import { usePptxGenerations, type PptxGeneration } from '@/hooks/usePptxGenerations';
import { useBootstrapWorkspace } from '@/hooks/useBootstrapWorkspace';

// ── MetaLabel ─────────────────────────────────────────────────────────────────

const MetaLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
    {children}
  </span>
);

// ── SparkleIcon ───────────────────────────────────────────────────────────────

function SparkleIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path fillRule="evenodd" clipRule="evenodd" d="M15.2075 7.05166L10.3833 5.49333L8.77417 0.618333C8.65167 0.243333 8.315 0.000833333 7.9175 0H7.91667C7.51917 0 7.1825 0.2425 7.05833 0.619167L5.45003 5.49333L0.6217 7.05249C0.240867 7.17999 -0.00329963 7.52082 3.37039e-05 7.92166C0.00336704 8.31833 0.250034 8.65082 0.625034 8.76916L5.4942 10.385L7.05917 15.2117C7.1825 15.5875 7.51917 15.8292 7.91667 15.8292H7.9175C8.315 15.8292 8.65167 15.5867 8.775 15.21L10.3842 10.3358L15.205 8.77082C15.5833 8.65082 15.83 8.31833 15.8333 7.92166C15.8367 7.52082 15.5925 7.17999 15.2075 7.05166Z" fill="#594CE8"/>
    </svg>
  );
}



// ── Types ─────────────────────────────────────────────────────────────────────

type AssetProvider = 'heygen' | 'synthesia' | 'elevenlabs' | 'gamma' | 'word' | 'powerpoint';
type RenderStatus = 'idle' | 'rendering' | 'complete' | 'error';
type ELModel = 'high-stability' | 'low-latency';
type GammaGenType = 'outline' | 'detailed';

interface AssetNodeData {
  label: string;
  provider: AssetProvider;
  // HeyGen / Synthesia
  avatarId?: string;
  voiceId?: string;
  voiceLocale?: string;
  duration?: 60 | 75 | 90;
  scriptSegments?: Segment[];
  script?: string;
  // ElevenLabs
  elVoiceId?: string;
  elModel?: ELModel;
  elStability?: number;
  elClarity?: number;
  elStyle?: number;
  elDuration?: 60 | 75 | 90;
  elScriptSegments?: Segment[];
  elScript?: string;
  // Gamma
  gammaThemeId?: string;
  gammaGenType?: GammaGenType;
  gammaPromptSegments?: Segment[];
  gammaPrompt?: string;
  // Doc Templates (Word)
  templateId?: string;
  tagMappings?: Record<string, string>;
  // PowerPoint (real pipeline — pins a specific `pptx_template_versions` id so
  // template swaps on the admin side never silently change what a flow renders)
  templateVersionId?: string;
  promptSegments?: Segment[];
  prompt?: string;
  audience?: string;
  tone?: string;
  slideRange?: { min: number; max: number };
  images?: Array<{ url: string; caption?: string; preferredPlacement?: string }>;
  // PowerPoint v2 pipeline opt-ins
  pipelineVersion?: 'v1' | 'v2';
  deckType?: PptxDeckType;
  sourceNodes?: string[];
  // Filename pattern for the downloaded .pptx (Content-Disposition).
  // Supports {{star.name}}, {{week}} (ISO week, "W18"), {{date}}
  // (DDMMYYYY), {{iso_date}}. Default applied server-side when blank.
  filenamePattern?: string;
  // Output
  assetUrl?: string;
  renderStatus?: RenderStatus;
  renderError?: string;
}

type PptxDeckType =
  | 'competitive_intelligence'
  | 'board_update'
  | 'weekly_operating_review'
  | 'customer_qbr'
  | 'product_launch'
  | 'sales_enablement'
  | 'general';

const DECK_TYPE_OPTIONS: Array<{ id: PptxDeckType; label: string; hint: string }> = [
  { id: 'general',                  label: 'General',                  hint: "Auto-detect from prompt" },
  { id: 'competitive_intelligence', label: 'Competitive intelligence', hint: 'Competitor moves, sentiment, plays' },
  { id: 'board_update',             label: 'Board update',             hint: 'KPIs, segments, risks, decisions' },
  { id: 'weekly_operating_review',  label: 'Weekly operating review',  hint: 'KPIs, variances, owners, asks' },
  { id: 'customer_qbr',             label: 'Customer QBR',             hint: 'Outcomes, adoption, renewal asks' },
  { id: 'product_launch',           label: 'Product launch',           hint: 'Problem, solution, proof, plan' },
  { id: 'sales_enablement',         label: 'Sales enablement',         hint: 'Battlecards, objections, talking tracks' },
];

// ── Provider definitions ──────────────────────────────────────────────────────

const PROVIDERS: { id: AssetProvider; label: string; logoKey: string; typeLabel: string; FallbackIcon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'heygen',     label: 'HeyGen',     logoKey: 'HeyGen',     typeLabel: 'Video',  FallbackIcon: Film },
  { id: 'synthesia',  label: 'Synthesia',  logoKey: 'Synthesia',  typeLabel: 'Video',  FallbackIcon: Film },
  { id: 'elevenlabs', label: 'ElevenLabs', logoKey: 'ElevenLabs', typeLabel: 'Voice',  FallbackIcon: Mic },
  { id: 'gamma',      label: 'Gamma',      logoKey: 'Gamma',      typeLabel: 'Slides', FallbackIcon: VeeLayers },
  { id: 'word',       label: 'MS Word',    logoKey: 'Word',       typeLabel: 'Doc',    FallbackIcon: FileText },
  { id: 'powerpoint', label: 'PowerPoint', logoKey: 'PowerPoint', typeLabel: 'Slides', FallbackIcon: FileText },
];

// ── Mock data ─────────────────────────────────────────────────────────────────

const MOCK_AVATARS = [
  { id: 'av1', name: 'Alex',   color: '#594CE8', initials: 'AL', style: 'Professional' },
  { id: 'av2', name: 'Jordan', color: '#594CE8', initials: 'JO', style: 'Casual' },
  { id: 'av3', name: 'Maya',   color: '#52c49d', initials: 'MY', style: 'Professional' },
  { id: 'av4', name: 'Chris',  color: '#0D4BA8', initials: 'CH', style: 'Business' },
  { id: 'av5', name: 'Sam',    color: '#594CE8', initials: 'SM', style: 'Casual' },
  { id: 'av6', name: 'Taylor', color: '#c9201d', initials: 'TA', style: 'Professional' },
  { id: 'av7', name: 'Morgan', color: '#c9201d', initials: 'MO', style: 'Business' },
  { id: 'av8', name: 'Casey',  color: '#52c49d', initials: 'CA', style: 'Casual' },
];

const MOCK_VOICES = [
  { id: 'v1', name: 'Aria',   locale: 'en-US', gender: 'Female' },
  { id: 'v2', name: 'James',  locale: 'en-GB', gender: 'Male' },
  { id: 'v3', name: 'Sofia',  locale: 'es-ES', gender: 'Female' },
  { id: 'v4', name: 'Luca',   locale: 'it-IT', gender: 'Male' },
  { id: 'v5', name: 'Amara',  locale: 'en-US', gender: 'Female' },
  { id: 'v6', name: 'Tyler',  locale: 'en-AU', gender: 'Male' },
];

const MOCK_EL_VOICES = [
  { id: 'el1', name: 'Rachel',   category: 'Premade' },
  { id: 'el2', name: 'Domi',     category: 'Premade' },
  { id: 'el3', name: 'Bella',    category: 'Premade' },
  { id: 'el4', name: 'Antoni',   category: 'Premade' },
  { id: 'el5', name: 'Elli',     category: 'Premade' },
  { id: 'el6', name: 'Josh',     category: 'Premade' },
  { id: 'el7', name: 'Arnold',   category: 'Premade' },
  { id: 'el8', name: 'Adam',     category: 'Premade' },
];

const GAMMA_THEMES = [
  { id: 'modern',    name: 'Modern',    from: '#594CE8', to: '#594CE8' },
  { id: 'corporate', name: 'Corporate', from: '#0D4BA8', to: '#0D4BA8' },
  { id: 'creative',  name: 'Creative',  from: '#c9201d', to: '#c9201d' },
  { id: 'minimal',   name: 'Minimal',   from: '#918EB1', to: '#C7C7DF' },
  { id: 'vibrant',   name: 'Vibrant',   from: '#594CE8', to: '#c9201d' },
  { id: 'nature',    name: 'Nature',    from: '#52c49d', to: '#52c49d' },
];

const MOCK_TEMPLATES = [
  { id: 'sales-deck',   name: 'Q3 Sales Deck',     type: 'powerpoint' as AssetProvider, tags: ['{{company_name}}', '{{deal_value}}', '{{contact_name}}', '{{key_insight}}'] },
  { id: 'exec-brief',   name: 'Executive Brief',   type: 'word' as AssetProvider,       tags: ['{{executive_name}}', '{{kpi_summary}}', '{{next_steps}}', '{{date}}'] },
  { id: 'gtm-proposal', name: 'GTM Proposal',      type: 'word' as AssetProvider,       tags: ['{{prospect_name}}', '{{use_case}}', '{{pricing}}', '{{timeline}}'] },
  { id: 'qbr-deck',     name: 'QBR Deck',          type: 'powerpoint' as AssetProvider, tags: ['{{account_name}}', '{{arr}}', '{{health_score}}', '{{expansion_opps}}'] },
];

const LOCALES = ['en-US', 'en-GB', 'en-AU', 'fr-FR', 'de-DE', 'es-ES', 'it-IT'];

// ── Sync Meter ────────────────────────────────────────────────────────────────

const DURATION_RANGES: Record<number, { min: number; max: number; ideal: number }> = {
  60: { min: 110, max: 165, ideal: 130 },
  75: { min: 138, max: 206, ideal: 165 },
  90: { min: 165, max: 248, ideal: 195 },
};

function countWordsFromSegments(segments: Segment[]): number {
  const text = segments
    .map(s => s.type === 'text' ? s.value : (s as { label?: string }).label ?? '')
    .join(' ');
  return text.split(/\s+/).filter(w => w.length > 0).length;
}

type SyncColor = 'green' | 'amber' | 'red' | 'empty';

function getSyncMeta(wordCount: number, duration: number): { color: SyncColor; message: string; pct: number } {
  if (wordCount === 0) {
    const range = DURATION_RANGES[duration];
    return { color: 'empty', message: `Target: ~${range?.ideal ?? 130} words for ${duration}s`, pct: 0 };
  }
  const range = DURATION_RANGES[duration];
  if (!range) return { color: 'empty', message: '', pct: 0 };
  const { min, max, ideal } = range;
  const pct = Math.min(100, Math.round((wordCount / max) * 100));
  if (wordCount >= ideal * 0.9 && wordCount <= ideal * 1.1) {
    return { color: 'green', message: `Script length looks great (${wordCount} words)`, pct };
  }
  if (wordCount < min) {
    return { color: 'red', message: `Script is too short for ${duration}s — risk of awkward pauses (${wordCount} / ${range.min} min)`, pct };
  }
  if (wordCount > max) {
    return { color: 'red', message: `Script exceeds ${duration}s duration limit (${wordCount} / ${max} max)`, pct: 100 };
  }
  if (wordCount < ideal * 0.9) {
    return { color: 'amber', message: `Script may be too short — risk of awkward pauses (${wordCount} words)`, pct };
  }
  return { color: 'amber', message: `Script may be too long — risk of cut-offs (${wordCount} words)`, pct };
}

function SyncMeter({ wordCount, duration }: { wordCount: number; duration: number }) {
  const { color, message, pct } = getSyncMeta(wordCount, duration);
  const barClass = color === 'green' ? 'bg-[#52c49d]' : color === 'amber' ? 'bg-[#594CE8]' : color === 'red' ? 'bg-[#c9201d]' : 'bg-border/50';
  const textClass = color === 'green' ? 'text-[#52c49d]' : color === 'amber' ? 'text-[#594CE8]' : color === 'red' ? 'text-[#c9201d]' : 'text-muted-foreground';
  const wrapClass = color === 'green' ? 'bg-[#F5F3FF] border-[#E1DBFF]' : color === 'amber' ? 'bg-[#F5F3FF] border-[#E1DBFF]' : color === 'red' ? 'bg-[#F5F3FF] border-[#E1DBFF]' : 'bg-muted/20 border-border/40';
  return (
    <div className={cn('rounded-ds-8 border px-3 py-2.5', wrapClass)}>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-black tracking-[0.12em] text-muted-foreground uppercase">Sync Meter</span>
        {wordCount > 0 && <span className={cn('text-[10px] font-semibold tabular-nums', textClass)}>{wordCount} words</span>}
      </div>
      <div className="w-full h-1.5 bg-border/30 rounded-full overflow-hidden mb-1.5">
        <div className={cn('h-full rounded-full transition-all duration-300', barClass)} style={{ width: `${pct}%` }} />
      </div>
      <p className={cn('text-[10px] leading-snug', textClass)}>{message}</p>
    </div>
  );
}

// ── Data migration ────────────────────────────────────────────────────────────

const TOOL_TO_PROVIDER: Record<string, AssetProvider> = {
  heygen: 'heygen', HeyGen: 'heygen',
  synthesia: 'synthesia', Synthesia: 'synthesia',
  elevenlabs: 'elevenlabs', ElevenLabs: 'elevenlabs',
  gamma: 'gamma', Gamma: 'gamma',
  word: 'word', Word: 'word', 'MS Word': 'word',
  powerpoint: 'powerpoint', PowerPoint: 'powerpoint',
};

function migrateAssetData(raw: Record<string, unknown>): AssetNodeData {
  const rawProvider = (raw.provider as string) ?? (raw.tool as string) ?? 'heygen';
  const provider: AssetProvider = TOOL_TO_PROVIDER[rawProvider] ?? 'heygen';
  return {
    label:              (raw.label as string) ?? 'Asset',
    provider,
    avatarId:           (raw.avatarId as string) ?? '',
    voiceId:            (raw.voiceId as string) ?? '',
    voiceLocale:        (raw.voiceLocale as string) ?? 'en-US',
    duration:           ((raw.duration as number) ?? 60) as 60 | 75 | 90,
    scriptSegments:     (raw.scriptSegments as Segment[]) ?? [],
    script:             (raw.script as string) ?? '',
    elVoiceId:          (raw.elVoiceId as string) ?? '',
    elModel:            ((raw.elModel as ELModel) ?? 'high-stability'),
    elStability:        (raw.elStability as number) ?? 75,
    elClarity:          (raw.elClarity as number) ?? 75,
    elStyle:            (raw.elStyle as number) ?? 25,
    elDuration:         ((raw.elDuration as number) ?? 60) as 60 | 75 | 90,
    elScriptSegments:   (raw.elScriptSegments as Segment[]) ?? [],
    elScript:           (raw.elScript as string) ?? '',
    gammaThemeId:       (raw.gammaThemeId as string) ?? '',
    gammaGenType:       ((raw.gammaGenType as GammaGenType) ?? 'outline'),
    gammaPromptSegments:(raw.gammaPromptSegments as Segment[]) ?? [],
    gammaPrompt:        (raw.gammaPrompt as string) ?? '',
    templateId:         (raw.templateId as string) ?? '',
    tagMappings:        (raw.tagMappings as Record<string, string>) ?? {},
    templateVersionId:  (raw.templateVersionId as string) ?? '',
    promptSegments:     (raw.promptSegments as Segment[]) ?? [],
    prompt:             (raw.prompt as string) ?? '',
    audience:           (raw.audience as string) ?? '',
    tone:               (raw.tone as string) ?? '',
    slideRange:         (raw.slideRange as { min: number; max: number }) ?? { min: 6, max: 12 },
    images:             (raw.images as Array<{ url: string; caption?: string; preferredPlacement?: string }>) ?? [],
    pipelineVersion:    (raw.pipelineVersion as 'v1' | 'v2') ?? 'v2',
    deckType:           (raw.deckType as PptxDeckType) ?? undefined,
    sourceNodes:        (raw.sourceNodes as string[]) ?? undefined,
    filenamePattern:    (raw.filenamePattern as string) ?? '',
    assetUrl:           (raw.assetUrl as string) ?? '',
    renderStatus:       ((raw.renderStatus as RenderStatus) ?? 'idle'),
    renderError:        (raw.renderError as string) ?? '',
  };
}

// ── Modal props ───────────────────────────────────────────────────────────────

interface AssetNodeModalProps {
  node: Node | null;
  nodes: Node[];
  edges: Edge[];
  open: boolean;
  onClose: () => void;
  onSave: (id: string, data: Record<string, unknown>) => void;
}

// ── Main Modal ────────────────────────────────────────────────────────────────

export function AssetNodeModal({ node, nodes, edges, open, onClose, onSave }: AssetNodeModalProps) {
  const [data, setData] = useState<AssetNodeData>(() => migrateAssetData((node?.data ?? {}) as Record<string, unknown>));
  const [scriptSegs, setScriptSegs] = useState<Segment[]>([]);
  const [elScriptSegs, setElScriptSegs] = useState<Segment[]>([]);
  const [gammaSegs, setGammaSegs] = useState<Segment[]>([]);
  const [pptxSegs, setPptxSegs] = useState<Segment[]>([]);
  const [renderStatus, setRenderStatus] = useState<RenderStatus>('idle');
  const [renderError, setRenderError] = useState<string>('');
  const [diagCopied, setDiagCopied] = useState(false);
  const [techDetailsOpen, setTechDetailsOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [voiceSearch, setVoiceSearch] = useState('');
  const [avatarSearch, setAvatarSearch] = useState('');
  const [urlCopied, setUrlCopied] = useState(false);
  const [heygenAvatars, setHeygenAvatars] = useState<Array<{ id: string; name: string; thumbnailUrl: string }>>([]);
  const [heygenVoices, setHeygenVoices] = useState<Array<{ voice_id: string; name: string; language: string; gender: string }>>([]);
  const [avatarsLoading, setAvatarsLoading] = useState(false);
  const [voicesLoading, setVoicesLoading] = useState(false);
  const [allAvatarsFetched, setAllAvatarsFetched] = useState(false);
  const [elVoices, setElVoices] = useState<Array<{ voice_id: string; name: string; category: string }>>([]);
  const [elVoicesLoading, setElVoicesLoading] = useState(false);

  // Reset on node change
  useEffect(() => {
    if (!node) return;
    const d = migrateAssetData((node.data ?? {}) as Record<string, unknown>);
    setData(d);
    setScriptSegs(d.scriptSegments?.length ? d.scriptSegments : []);
    setElScriptSegs(d.elScriptSegments?.length ? d.elScriptSegments : []);
    setGammaSegs(d.gammaPromptSegments?.length ? d.gammaPromptSegments : []);
    setPptxSegs(d.promptSegments?.length ? d.promptSegments : []);
    setRenderStatus(d.renderStatus ?? 'idle');
    setRenderError(d.renderError ?? '');
    setOpenGroups({});
    setVoiceSearch('');
    setAvatarSearch('');
    setAllAvatarsFetched(false);
  }, [node?.id]);

  // Fetch HeyGen avatars (top 8) + voices on modal open. Full catalogue is
  // lazy-loaded the first time the user types in the avatar search box.
  // Fallback (replace mock id with first real one) uses functional setData so
  // the check runs against the *current* state, not the stale closure value
  // captured at effect setup. Without this, a saved id like "Joel_..." can be
  // wiped because the closure saw the pre-load default ("av1") and treated it
  // as a mock — that's how the modal kept popping back to "Abigail" on reopen.
  useEffect(() => {
    if (!open || data.provider !== 'heygen') return;
    setAvatarsLoading(true);
    setVoicesLoading(true);
    supabase.functions.invoke('heygen-avatars', { body: { limit: 8 } })
      .then(({ data: res, error }) => {
        if (!error && Array.isArray(res?.avatars) && res.avatars.length > 0) {
          setHeygenAvatars(res.avatars);
          setData(prev => {
            // Only auto-pick when nothing is selected, or when the saved id
            // isn't in the fetched HeyGen catalogue (covers stale mock ids).
            const exists = res.avatars.some((a: { id: string }) => a.id === prev.avatarId);
            if (prev.avatarId && exists) return prev;
            if (prev.avatarId && !exists && !MOCK_AVATARS.some(m => m.id === prev.avatarId)) return prev;
            return { ...prev, avatarId: res.avatars[0].id };
          });
        }
      })
      .finally(() => setAvatarsLoading(false));
    supabase.functions.invoke('heygen-voices')
      .then(({ data: res, error }) => {
        if (!error && Array.isArray(res?.voices) && res.voices.length > 0) {
          setHeygenVoices(res.voices);
          setData(prev => {
            const match = res.voices.find((v: { voice_id: string; language: string }) => v.voice_id === prev.voiceId);
            if (match) {
              // Saved voice exists — make sure locale tracks it (saved data
              // could carry a stale locale from when the voice was a mock).
              return prev.voiceLocale === match.language ? prev : { ...prev, voiceLocale: match.language };
            }
            // Saved voiceId isn't a real HeyGen voice (empty / mock / stale).
            // Fall back to the first real voice and align the locale to it.
            const isMock = !prev.voiceId || MOCK_VOICES.some(m => m.id === prev.voiceId);
            if (!isMock) return prev; // Foreign id we don't recognise — leave it alone for the user to fix.
            const first = res.voices[0];
            return { ...prev, voiceId: first.voice_id, voiceLocale: first.language };
          });
        }
      })
      .finally(() => setVoicesLoading(false));
  }, [open, node?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lazy-load the full avatar catalogue the first time the user searches.
  // After this fires once per modal session, search filters in-memory.
  const handleAvatarSearchChange = useCallback((term: string) => {
    setAvatarSearch(term);
    if (term.trim() && !allAvatarsFetched && data.provider === 'heygen') {
      setAvatarsLoading(true);
      supabase.functions.invoke('heygen-avatars', { body: {} })
        .then(({ data: res, error }) => {
          if (!error && Array.isArray(res?.avatars) && res.avatars.length > 0) {
            setHeygenAvatars(res.avatars);
            setAllAvatarsFetched(true);
          }
        })
        .finally(() => setAvatarsLoading(false));
    }
  }, [allAvatarsFetched, data.provider]);

  // Fetch real ElevenLabs voices when the modal opens for an ElevenLabs node
  useEffect(() => {
    if (!open || data.provider !== 'elevenlabs') return;
    setElVoicesLoading(true);
    supabase.functions.invoke('elevenlabs-voices', { body: {} })
      .then(({ data: res, error }) => {
        if (!error && Array.isArray(res?.voices) && res.voices.length > 0) {
          setElVoices(res.voices);
          // Auto-select first real voice if current selection is empty or a mock ID
          if (!data.elVoiceId || MOCK_EL_VOICES.some((m) => m.id === data.elVoiceId)) {
            setData(prev => ({ ...prev, elVoiceId: res.voices[0].voice_id }));
          }
        }
      })
      .finally(() => setElVoicesLoading(false));
  }, [open, node?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const patch = useCallback(<K extends keyof AssetNodeData>(key: K, value: AssetNodeData[K]) => {
    setData(prev => ({ ...prev, [key]: value }));
  }, []);

  // ── Upstream variable resolution ──────────────────────────────────────────
  const upstreamIds = useMemo(() => node ? getUpstreamNodeIds(node.id, edges) : new Set<string>(), [node?.id, edges]);
  const upstreamNodes = useMemo(() => nodes.filter(n => upstreamIds.has(n.id)), [nodes, upstreamIds]);

  const allVars = useMemo<CanvasVariable[]>(() => {
    const sources = upstreamNodes.filter(n => n.type === 'dataSourceNode').map(n => (n.data as Record<string, unknown>).source as string).filter(Boolean);
    const base = getAvailableVariables(sources, upstreamNodes);
    const thinkVars: CanvasVariable[] = upstreamNodes
      .filter(n => n.type === 'thinkNode' || n.type === 'intelligenceNode')
      .map(n => ({ group: 'Think Outputs', label: ((n.data as Record<string, unknown>).label as string) || 'Think Output', token: `{{think.${n.id}.output}}` }));
    const aggVars: CanvasVariable[] = upstreamNodes
      .filter(n => n.type === 'aggregatorNode')
      .map(n => ({ group: 'Aggregator', label: ((n.data as Record<string, unknown>).label as string) || 'Aggregated Output', token: `{{agg.${n.id}.output}}` }));
    return [...base, ...thinkVars, ...aggVars];
  }, [upstreamNodes]);

  const dataGrouped = useMemo(() =>
    allVars.reduce<Record<string, CanvasVariable[]>>((acc, v) => {
      if (!acc[v.group]) acc[v.group] = [];
      acc[v.group].push(v);
      return acc;
    }, {}),
  [allVars]);

  const upstreamAssetVars = useMemo<CanvasVariable[]>(() =>
    upstreamNodes
      .filter(n => n.type === 'assetNode')
      .map(n => ({ group: 'Assets', label: ((n.data as Record<string, unknown>).label as string) || 'Asset URL', token: `{{asset.${n.id}.url}}` })),
  [upstreamNodes]);

  // ── Derived ───────────────────────────────────────────────────────────────
  const providerDef = PROVIDERS.find(p => p.id === data.provider) ?? PROVIDERS[0];
  const providerLogo = getNodeLogo(providerDef.logoKey);
  const isVideo = data.provider === 'heygen' || data.provider === 'synthesia';
  const isVoice = data.provider === 'elevenlabs';
  const isSlides = data.provider === 'gamma';
  const isPptx = data.provider === 'powerpoint';
  // `isDoc` keeps its Word-only meaning post-PPTX-rewrite. PowerPoint
  // lives on its own config branch now.
  const isDoc = data.provider === 'word';

  const scriptWordCount = useMemo(() => countWordsFromSegments(scriptSegs), [scriptSegs]);
  const elScriptWordCount = useMemo(() => countWordsFromSegments(elScriptSegs), [elScriptSegs]);

  const selectedTemplate = useMemo(() =>
    MOCK_TEMPLATES.find(t => t.id === data.templateId) ?? null,
  [data.templateId]);

  const hasContent = useMemo(() => {
    if (isVideo) return scriptSegs.length > 0 || serializeSegments(scriptSegs).trim().length > 0;
    if (isVoice) return elScriptSegs.length > 0 || serializeSegments(elScriptSegs).trim().length > 0;
    if (isSlides) return gammaSegs.length > 0 || serializeSegments(gammaSegs).trim().length > 0;
    if (isDoc) return !!data.templateId;
    if (isPptx) return !!data.templateVersionId && (pptxSegs.length > 0 || serializeSegments(pptxSegs).trim().length > 0);
    return false;
  }, [isVideo, isVoice, isSlides, isDoc, isPptx, scriptSegs, elScriptSegs, gammaSegs, pptxSegs, data.templateId, data.templateVersionId]);

  const elVoiceList = useMemo(() =>
    elVoices.length > 0
      ? elVoices
      : MOCK_EL_VOICES.map(v => ({ voice_id: v.id, name: v.name, category: v.category })),
  [elVoices]);

  const filteredElVoices = useMemo(() =>
    voiceSearch.trim()
      ? elVoiceList.filter(v => v.name.toLowerCase().includes(voiceSearch.toLowerCase()))
      : elVoiceList,
  [voiceSearch, elVoiceList]);

  // ── Handlers ──────────────────────────────────────────────────────────────

  // PowerPoint generation hits the real `pptx-generate` edge function so
  // the flow author can see an actual deck in the modal. Mock path kept
  // for every other provider — those haven't been wired to real backends
  // yet and replacing them is out of scope for this PR.
  const { data: workspace } = useBootstrapWorkspace();
  const [lastPptxMeta, setLastPptxMeta] = useState<{ tokensIn: number; tokensOut: number; generationMs: number } | null>(null);
  const [pptxSlideCount, setPptxSlideCount] = useState<number | null>(null);

  const handleGenerate = useCallback(async () => {
    if (renderStatus === 'rendering') return;
    setRenderStatus('rendering');
    setRenderError('');

    if (isPptx) {
      try {
        if (!data.templateVersionId) throw new Error('Pick a PowerPoint template first.');
        if (!workspace?.organization_id) throw new Error('Workspace context not ready.');
        const promptText = serializeSegments(pptxSegs);
        if (!promptText.trim()) throw new Error('Write a prompt (use @ to insert data tokens).');

        // V2 (Plan/Map/Inject + optional QA) is now the default; v1 is the
        // explicit opt-out. V2 falls back to v1 server-side when no
        // template profile is ready, so flipping the default is safe.
        const useV2 = (data.pipelineVersion ?? 'v2') === 'v2';
        const endpoint = useV2 ? 'pptx-generate-v2' : 'pptx-generate';

        const { data: res, error } = await supabase.functions.invoke(endpoint, {
          body: {
            templateVersionId: data.templateVersionId,
            prompt: promptText,
            audience: data.audience || undefined,
            tone: data.tone || undefined,
            slideRange: data.slideRange ?? { min: 6, max: 12 },
            inputs: {},
            images: (data.images ?? []).filter((img) => img.url && /^https?:\/\//i.test(img.url)),
            orgId: workspace.organization_id,
            ...(useV2 ? {
              deckType: data.deckType ?? 'general',
              sourceNodes: data.sourceNodes,
            } : {}),
            // The modal "Generate" button is a manual test: fall back to
            // the asset node's own label as the agent name (the real STAR
            // name is only known when the executor runs the flow).
            starName: data.label || 'Deck',
            filenamePattern: data.filenamePattern || undefined,
          },
        });
        if (error) throw error;
        if ((res as Record<string, unknown>)?.error) throw new Error(String((res as Record<string, unknown>).error));
        const url = (res as Record<string, unknown>)?.assetUrl as string | undefined;
        if (!url) throw new Error('Generator returned no asset URL.');
        setRenderStatus('complete');
        setPptxSlideCount(((res as Record<string, unknown>)?.slideCount as number) ?? null);
        setLastPptxMeta(((res as Record<string, unknown>)?.meta as { tokensIn: number; tokensOut: number; generationMs: number }) ?? null);
        setData(prev => ({ ...prev, assetUrl: url, renderStatus: 'complete' }));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setRenderStatus('error');
        setRenderError(msg);
      }
      return;
    }

    // Other providers — existing mock preview kept intact.
    setTimeout(() => {
      const ext = isVoice ? 'mp3' : isSlides ? 'pdf' : isDoc ? 'docx' : 'mp4';
      const mockUrl = `https://assets.vee.ai/${data.provider}/${Date.now()}.${ext}`;
      setRenderStatus('complete');
      setData(prev => ({ ...prev, assetUrl: mockUrl, renderStatus: 'complete' }));
    }, 3000);
  }, [renderStatus, isVoice, isSlides, isDoc, isPptx, data.provider, data.templateVersionId, data.audience, data.tone, data.slideRange, data.images, data.pipelineVersion, data.deckType, data.sourceNodes, data.filenamePattern, data.label, pptxSegs, workspace?.organization_id]);

  const handleSave = useCallback(() => {
    if (!node) return;
    const saved: AssetNodeData = {
      ...data,
      scriptSegments: scriptSegs,
      script: serializeSegments(scriptSegs),
      elScriptSegments: elScriptSegs,
      elScript: serializeSegments(elScriptSegs),
      gammaPromptSegments: gammaSegs,
      gammaPrompt: serializeSegments(gammaSegs),
      promptSegments: pptxSegs,
      prompt: serializeSegments(pptxSegs),
      renderStatus,
      renderError,
    };
    onSave(node.id, saved as unknown as Record<string, unknown>);
  }, [node, data, scriptSegs, elScriptSegs, gammaSegs, pptxSegs, renderStatus, renderError, onSave]);

  const handleCopyDiag = useCallback(() => {
    const payload = JSON.stringify({ nodeId: node?.id, provider: data.provider, timestamp: new Date().toISOString(), error: renderError }, null, 2);
    navigator.clipboard?.writeText(payload).catch(() => {});
    setDiagCopied(true);
    setTimeout(() => setDiagCopied(false), 2000);
  }, [node?.id, data.provider, renderError]);

  const handleCopyUrl = useCallback(() => {
    if (data.assetUrl) navigator.clipboard?.writeText(data.assetUrl).catch(() => {});
    setUrlCopied(true);
    setTimeout(() => setUrlCopied(false), 2000);
  }, [data.assetUrl]);

  // PPTX data hooks must be called unconditionally (Hook Rules) — live up
  // here above the `if (!node) return null` guard.
  const { data: pptxTemplates, isLoading: pptxTemplatesLoading } = usePptxTemplates();
  const allTemplateVersions = useMemo(() =>
    (pptxTemplates ?? []).flatMap(t => t.versions.map(v => ({ template: t, version: v }))),
  [pptxTemplates]);
  const selectedPptxVersion = useMemo(() =>
    allTemplateVersions.find(pair => pair.version.id === data.templateVersionId) ?? null,
  [allTemplateVersions, data.templateVersionId]);

  // V2 pipeline metadata: profile (compatibility analysis) + generation
  // history (last N runs for this node).
  const { data: pptxProfile } = usePptxProfile(data.templateVersionId);
  const { data: pptxGenerations } = usePptxGenerations({ limit: 20 });
  const pptxRunsForNode = useMemo(() => {
    const all = pptxGenerations ?? [];
    return all
      .filter((r) => r.template_version_id === data.templateVersionId)
      .slice(0, 5);
  }, [pptxGenerations, data.templateVersionId]);

  if (!node) return null;

  // ── HeyGen display data (real API or mock fallback) ───────────────────────
  // Same rule as voices: never fall back to MOCK_AVATARS when provider is
  // heygen — picking a mock id ("av1" etc) would silently fail at the HeyGen
  // submission step and the user would see the wrong avatar in the rendered
  // video. Until real avatars arrive (or fail to), show the loading skeleton.
  const allDisplayAvatars: Array<{ id: string; name: string; thumbnailUrl: string; color?: string; initials?: string; style?: string }> =
    data.provider === 'heygen'
      ? heygenAvatars
      : MOCK_AVATARS.map(av => ({ id: av.id, name: av.name, thumbnailUrl: '', color: av.color, initials: av.initials, style: av.style }));

  const filteredDisplayAvatars = avatarSearch.trim()
    ? allDisplayAvatars.filter(av => av.name.toLowerCase().includes(avatarSearch.toLowerCase()))
    : allDisplayAvatars.slice(0, 8);

  // For HeyGen we never mix mock voices into the picker — picking a mock id
  // ("v2" etc) and saving it sends garbage to the HeyGen API later. If real
  // voices haven't arrived yet, the picker stays empty/disabled (skeleton)
  // until they load.
  const displayVoices: Array<{ id: string; name: string; locale: string }> =
    data.provider === 'heygen'
      ? heygenVoices.map(v => ({ id: v.voice_id, name: `${v.name} (${v.language}, ${v.gender})`, locale: v.language }))
      : MOCK_VOICES.map(v => ({ id: v.id, name: `${v.name} (${v.locale}, ${v.gender})`, locale: v.locale }));

  const displayLocales: string[] =
    data.provider === 'heygen' && heygenVoices.length > 0
      ? [...new Set(heygenVoices.map(v => v.language))].sort()
      : LOCALES;

  // ── Provider config sections ──────────────────────────────────────────────

  const VideoConfig = (
    <>
      {/* AVATAR */}
      <div>
        <MetaLabel>Avatar</MetaLabel>
        <div className="mt-2 relative mb-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <Input
            value={avatarSearch}
            onChange={e => handleAvatarSearchChange(e.target.value)}
            placeholder="Search for other avatars..."
            className="h-9 pl-8 text-sm"
          />
        </div>
        {avatarsLoading ? (
          <div className="grid grid-cols-4 gap-2">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="flex flex-col items-center gap-1.5 p-2 rounded-ds-12 border border-border/30 animate-pulse">
                <div className="w-full aspect-square rounded-ds-8 bg-muted/40" />
                <div className="h-2 w-10 bg-muted/40 rounded mt-0.5" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {filteredDisplayAvatars.map(av => {
              const isSelected = data.avatarId === av.id;
              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => patch('avatarId', av.id)}
                  className={cn(
                    'relative flex flex-col items-center gap-1.5 p-2 rounded-ds-12 border transition-all',
                    isSelected
                      ? 'border-[#594CE8]/50 bg-[#594CE8]/8 ring-1 ring-[#594CE8]/20'
                      : 'border-border/50 bg-white hover:border-[#594CE8]/30 hover:bg-[#594CE8]/4',
                  )}
                >
                  {isSelected && (
                    <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#594CE8] flex items-center justify-center z-10">
                      <Check className="w-2.5 h-2.5 text-corp-violet-white" />
                    </span>
                  )}
                  {av.thumbnailUrl ? (
                    <img src={av.thumbnailUrl} alt={av.name} className="w-full aspect-square rounded-ds-8 object-cover" />
                  ) : (
                    <div className="w-full aspect-square rounded-ds-8 flex items-center justify-center" style={{ backgroundColor: av.color ?? '#594CE8' }}>
                      <span className="text-corp-violet-white text-sm font-bold">{av.initials ?? av.name.slice(0, 2).toUpperCase()}</span>
                    </div>
                  )}
                  <span className="text-[9px] font-semibold text-foreground leading-none text-center line-clamp-2">{av.name}</span>
                  {av.style && <span className="text-[8px] text-muted-foreground leading-none">{av.style}</span>}
                </button>
              );
            })}
          </div>
        )}
        {data.avatarId && (
          <p className="text-[10px] text-muted-foreground mt-1.5">
            Selected: {allDisplayAvatars.find(a => a.id === data.avatarId)?.name ?? data.avatarId}
          </p>
        )}
      </div>

      {/* VOICE */}
      <div>
        <MetaLabel>Voice</MetaLabel>
        <div className="mt-2 flex gap-2">
          {voicesLoading && data.provider === 'heygen' && displayVoices.length === 0 ? (
            <div className="flex-1 h-9 rounded-ds-8 border border-border/60 bg-muted/30 animate-pulse" />
          ) : (
            <select
              value={data.voiceId ?? ''}
              onChange={e => {
                // Update locale alongside voiceId so HeyGen receives a matched
                // (voice, language) pair — picking "James (en-GB)" must not leave
                // voiceLocale stuck on "en-US" from the previous selection.
                const next = displayVoices.find(v => v.id === e.target.value);
                setData(prev => ({
                  ...prev,
                  voiceId: e.target.value,
                  ...(next ? { voiceLocale: next.locale } : {}),
                }));
              }}
              className="flex-1 h-9 rounded-ds-8 border border-border/60 bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#594CE8]/30 focus:border-[#594CE8]/50"
            >
              {displayVoices.map(v => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
          )}
          <select
            value={data.voiceLocale ?? 'en-US'}
            onChange={e => patch('voiceLocale', e.target.value)}
            className="w-24 h-9 rounded-ds-8 border border-border/60 bg-background px-2 text-sm focus:outline-none focus:ring-1 focus:ring-[#594CE8]/30 focus:border-[#594CE8]/50"
          >
            {displayLocales.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        <p className="text-[10px] text-muted-foreground mt-1">Voice · Fallback locale if primary is unavailable</p>
      </div>

      {/* DURATION */}
      <div>
        <MetaLabel>Duration</MetaLabel>
        <div className="mt-2 flex gap-2">
          {([60, 75, 90] as const).map(d => (
            <button
              key={d}
              type="button"
              onClick={() => patch('duration', d)}
              className={cn(
                'flex-1 py-2 rounded-ds-12 border text-xs font-semibold transition-all',
                data.duration === d
                  ? 'bg-[#594CE8]/10 border-[#594CE8]/50 text-[#594CE8]'
                  : 'border-border/50 text-foreground hover:border-[#594CE8]/30 hover:bg-[#594CE8]/4',
              )}
            >{d}s</button>
          ))}
        </div>
      </div>

      {/* SCRIPT */}
      <div>
        <MetaLabel>Script</MetaLabel>
        <div className="mt-1.5 rounded-ds-12 border border-border/60 overflow-hidden focus-within:border-[#594CE8]/50 focus-within:ring-1 focus-within:ring-[#594CE8]/20 transition-all">
          <ThinkPillEditor
            key={`script-${node.id}`}
            segments={scriptSegs}
            onChange={setScriptSegs}
            variables={allVars}
            placeholder="Write the avatar's talk-track… use @ to insert data tokens"
            rows={5}
          />
        </div>
        <div className="mt-2">
          <SyncMeter wordCount={scriptWordCount} duration={data.duration ?? 60} />
        </div>
      </div>
    </>
  );

  const ElevenLabsConfig = (
    <>
      {/* MODEL */}
      <div>
        <MetaLabel>Model</MetaLabel>
        <div className="mt-2 flex gap-2">
          {(['high-stability', 'low-latency'] as const).map(m => (
            <button
              key={m}
              type="button"
              onClick={() => patch('elModel', m)}
              className={cn(
                'flex-1 py-2 rounded-ds-12 border text-xs font-semibold transition-all capitalize',
                data.elModel === m
                  ? 'bg-[#594CE8]/10 border-[#594CE8]/50 text-[#594CE8]'
                  : 'border-border/50 text-foreground hover:border-[#594CE8]/30 hover:bg-[#594CE8]/4',
              )}
            >{m === 'high-stability' ? 'High Stability' : 'Low Latency'}</button>
          ))}
        </div>
        <p className="text-[10px] text-muted-foreground mt-1">
          {data.elModel === 'high-stability' ? 'Best for professional voiceovers and narration.' : 'Best for real-time applications and faster generation.'}
        </p>
      </div>

      {/* VOICE LIBRARY */}
      <div>
        <MetaLabel>Voice Library</MetaLabel>
        <div className="mt-2 relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <Input
            value={voiceSearch}
            onChange={e => setVoiceSearch(e.target.value)}
            placeholder="Search voices…"
            className="h-9 pl-8 text-sm"
          />
        </div>
        <div className="mt-1.5 rounded-ds-12 border border-border/60 overflow-hidden max-h-40 overflow-y-auto">
          {elVoicesLoading ? (
            <div className="flex items-center justify-center gap-2 py-4">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Loading voices…</span>
            </div>
          ) : (
            <>
              {filteredElVoices.map(v => (
                <button
                  key={v.voice_id}
                  type="button"
                  onClick={() => patch('elVoiceId', v.voice_id)}
                  className={cn(
                    'w-full flex items-center justify-between px-3 py-2 text-sm border-b border-border/40 last:border-0 transition-colors',
                    data.elVoiceId === v.voice_id
                      ? 'bg-[#594CE8]/8 text-[#594CE8]'
                      : 'hover:bg-muted/40 text-foreground',
                  )}
                >
                  <span className="font-medium">{v.name}</span>
                  <span className="text-[10px] text-muted-foreground">{v.category}</span>
                </button>
              ))}
              {filteredElVoices.length === 0 && (
                <p className="px-3 py-2.5 text-xs text-muted-foreground italic">No voices match your search.</p>
              )}
              {elVoices.length === 0 && !elVoicesLoading && !voiceSearch.trim() && (
                <p className="px-3 py-2.5 text-[10px] text-[#594CE8] bg-[#F5F3FF] border-t border-[#E1DBFF]">
                  Using sample voices. Connect ElevenLabs in Integrations for your custom voices.
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {/* SETTINGS */}
      <div>
        <MetaLabel>Settings</MetaLabel>
        <div className="mt-2 flex flex-col gap-4">
          {([
            { key: 'elStability' as const, label: 'Stability', low: 'More Variable', high: 'More Stable' },
            { key: 'elClarity'   as const, label: 'Clarity + Similarity', low: 'More Unique', high: 'More Similar' },
            { key: 'elStyle'     as const, label: 'Style Exaggeration', low: 'None', high: 'Exaggerated' },
          ]).map(({ key, label, low, high }) => (
            <div key={key}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-semibold text-foreground">{label}</span>
                <span className="text-[11px] text-muted-foreground tabular-nums">{data[key] ?? 50}%</span>
              </div>
              <Slider
                value={[data[key] ?? 50]}
                onValueChange={([v]) => patch(key, v)}
                min={0} max={100} step={1}
                className="w-full"
              />
              <div className="flex justify-between mt-1">
                <span className="text-[9px] text-muted-foreground">{low}</span>
                <span className="text-[9px] text-muted-foreground">{high}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* DURATION */}
      <div>
        <MetaLabel>Target Duration</MetaLabel>
        <div className="mt-2 flex gap-2">
          {([60, 75, 90] as const).map(d => (
            <button
              key={d}
              type="button"
              onClick={() => patch('elDuration', d)}
              className={cn(
                'flex-1 py-2 rounded-ds-12 border text-xs font-semibold transition-all',
                data.elDuration === d
                  ? 'bg-[#594CE8]/10 border-[#594CE8]/50 text-[#594CE8]'
                  : 'border-border/50 text-foreground hover:border-[#594CE8]/30 hover:bg-[#594CE8]/4',
              )}
            >{d}s</button>
          ))}
        </div>
      </div>

      {/* SCRIPT */}
      <div>
        <MetaLabel>Script</MetaLabel>
        <div className="mt-1.5 rounded-ds-12 border border-border/60 overflow-hidden focus-within:border-[#594CE8]/50 focus-within:ring-1 focus-within:ring-[#594CE8]/20 transition-all">
          <ThinkPillEditor
            key={`el-script-${node.id}`}
            segments={elScriptSegs}
            onChange={setElScriptSegs}
            variables={allVars}
            placeholder="Write the voiceover script… use @ to insert data tokens"
            rows={5}
          />
        </div>
        <div className="mt-2">
          <SyncMeter wordCount={elScriptWordCount} duration={data.elDuration ?? 60} />
        </div>
      </div>
    </>
  );

  const GammaConfig = (
    <>
      {/* THEME */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <MetaLabel>Theme</MetaLabel>
          {!data.gammaThemeId && (
            <span className="text-[10px] text-muted-foreground italic">Using workspace default</span>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {GAMMA_THEMES.map(theme => {
            const isSelected = data.gammaThemeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => patch('gammaThemeId', isSelected ? '' : theme.id)}
                className={cn(
                  'rounded-ds-12 border overflow-hidden transition-all',
                  isSelected
                    ? 'ring-2 ring-[#594CE8]/60 border-[#594CE8]/50'
                    : 'border-border/50 hover:border-[#594CE8]/30',
                )}
              >
                <div
                  className="h-10 w-full"
                  style={{ background: `linear-gradient(135deg, ${theme.from}, ${theme.to})` }}
                />
                <div className={cn('py-1.5 text-center', isSelected ? 'bg-[#594CE8]/8' : 'bg-white')}>
                  <span className={cn('text-[10px] font-semibold', isSelected ? 'text-[#594CE8]' : 'text-foreground')}>{theme.name}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* GENERATION TYPE */}
      <div>
        <MetaLabel>Generation Type</MetaLabel>
        <div className="mt-2 flex gap-2">
          {(['outline', 'detailed'] as const).map(t => (
            <button
              key={t}
              type="button"
              onClick={() => patch('gammaGenType', t)}
              className={cn(
                'flex-1 py-2 rounded-ds-12 border text-xs font-semibold transition-all capitalize',
                data.gammaGenType === t
                  ? 'bg-[#594CE8]/10 border-[#594CE8]/50 text-[#594CE8]'
                  : 'border-border/50 text-foreground hover:border-[#594CE8]/30 hover:bg-[#594CE8]/4',
              )}
            >{t === 'outline' ? 'From Outline' : 'Detailed Prompt'}</button>
          ))}
        </div>
        <p className="text-[10px] text-muted-foreground mt-1">
          {data.gammaGenType === 'outline' ? 'Provide a structured outline with bullet points.' : 'Describe the presentation with rich detail.'}
        </p>
      </div>

      {/* CONTENT INPUT */}
      <div>
        <MetaLabel>{data.gammaGenType === 'outline' ? 'Outline' : 'Prompt'}</MetaLabel>
        <div className="mt-1.5 rounded-ds-12 border border-border/60 overflow-hidden focus-within:border-[#594CE8]/50 focus-within:ring-1 focus-within:ring-[#594CE8]/20 transition-all">
          <ThinkPillEditor
            key={`gamma-${node.id}`}
            segments={gammaSegs}
            onChange={setGammaSegs}
            variables={allVars}
            placeholder={data.gammaGenType === 'outline'
              ? "# Slide 1: Introduction\n- Key point one\n- Key point two\n\n# Slide 2: Market Opportunity…"
              : "Create a 10-slide deck about… use @ to insert data tokens"}
            rows={6}
          />
        </div>
      </div>
    </>
  );

  const DocTemplateConfig = (
    <>
      {/* TEMPLATE SELECTION */}
      <div>
        <MetaLabel>Template</MetaLabel>
        <div className="mt-2">
          <select
            value={data.templateId ?? ''}
            onChange={e => {
              patch('templateId', e.target.value);
              patch('tagMappings', {});
            }}
            className="w-full h-9 rounded-ds-8 border border-border/60 bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#594CE8]/30 focus:border-[#594CE8]/50"
          >
            <option value="">Select a master template…</option>
            {MOCK_TEMPLATES.filter(t => t.type === data.provider).map(t => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
            {MOCK_TEMPLATES.filter(t => t.type === data.provider).length === 0 && (
              <option disabled>No templates uploaded yet</option>
            )}
          </select>
          <p className="text-[10px] text-muted-foreground mt-1">
            Upload master templates in <span className="font-semibold">Settings → Integrations → Doc Templates</span>.
          </p>
        </div>
      </div>

      {/* TAG MAPPING */}
      {selectedTemplate && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <MetaLabel>Map Template Tags</MetaLabel>
            <span className="text-[10px] text-muted-foreground">{selectedTemplate.tags.length} tags found</span>
          </div>
          <div className="rounded-ds-12 border border-border/60 overflow-hidden">
            {selectedTemplate.tags.map((tag, idx) => (
              <div
                key={tag}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5',
                  idx < selectedTemplate.tags.length - 1 && 'border-b border-border/40',
                )}
              >
                <span className="text-[11px] font-mono text-[#594CE8] bg-[#594CE8]/8 border border-[#594CE8]/20 rounded px-1.5 py-0.5 shrink-0 whitespace-nowrap">
                  {tag}
                </span>
                <span className="text-muted-foreground text-xs shrink-0">→</span>
                <Input
                  value={data.tagMappings?.[tag] ?? ''}
                  onChange={e => patch('tagMappings', { ...data.tagMappings, [tag]: e.target.value })}
                  placeholder="Value or @token…"
                  className="h-7 text-xs flex-1"
                />
              </div>
            ))}
          </div>
          <p className="text-[10px] text-muted-foreground mt-1.5">
            Type a value or use the sidebar to copy a data token into each field.
          </p>
        </div>
      )}
    </>
  );

  // ── PowerPoint template config (real pipeline) ────────────────────────────
  // Template list + selected version are declared above the `if (!node) …`
  // guard so the hooks order stays stable. Everything below is just
  // derived state / event handlers.
  const updateImage = (idx: number, patch: Partial<{ url: string; caption?: string }>) => {
    const next = [...(data.images ?? [])];
    next[idx] = { ...next[idx], ...patch };
    setData(prev => ({ ...prev, images: next }));
  };
  const addImage = () => {
    if ((data.images ?? []).length >= 10) return;
    setData(prev => ({ ...prev, images: [...(prev.images ?? []), { url: '', caption: '' }] }));
  };
  const removeImage = (idx: number) => {
    const next = [...(data.images ?? [])];
    next.splice(idx, 1);
    setData(prev => ({ ...prev, images: next }));
  };

  const PowerPointConfig = (
    <>
      {/* TEMPLATE SELECTION */}
      <div>
        <MetaLabel>Template</MetaLabel>
        <div className="mt-2">
          <select
            value={data.templateVersionId ?? ''}
            onChange={e => patch('templateVersionId', e.target.value)}
            className="w-full h-9 rounded-ds-8 border border-border/60 bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#594CE8]/30 focus:border-[#594CE8]/50"
            disabled={pptxTemplatesLoading}
          >
            <option value="">
              {pptxTemplatesLoading ? 'Loading…' : 'Select a PowerPoint template…'}
            </option>
            {allTemplateVersions.map(({ template, version }) => (
              <option key={version.id} value={version.id}>
                {template.name} — v{version.version_number}
              </option>
            ))}
            {!pptxTemplatesLoading && allTemplateVersions.length === 0 && (
              <option disabled>No templates uploaded yet</option>
            )}
          </select>
          <p className="text-[10px] text-muted-foreground mt-1">
            Manage templates in <span className="font-semibold">Settings → PowerPoint templates</span>.
          </p>
          {selectedPptxVersion && (
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {selectedPptxVersion.version.parsed_metadata.layouts.length} layouts · theme:{' '}
              {selectedPptxVersion.version.parsed_metadata.theme.major_font ?? '—'}
            </p>
          )}
        </div>
      </div>

      {/* PROMPT */}
      <div>
        <MetaLabel>Prompt</MetaLabel>
        <div className="mt-1.5 rounded-ds-12 border border-border/60 overflow-hidden focus-within:border-[#594CE8]/50 focus-within:ring-1 focus-within:ring-[#594CE8]/20 transition-all">
          <ThinkPillEditor
            key={`pptx-${node?.id ?? 'none'}`}
            segments={pptxSegs}
            onChange={setPptxSegs}
            variables={allVars}
            placeholder={'Summarise the {{hubspot.deal.name}} pipeline with next steps for {{think.analysis.output}}… use @ to insert data tokens.'}
            rows={6}
          />
        </div>
      </div>

      {/* SLIDE RANGE */}
      <div>
        <MetaLabel>Slide range</MetaLabel>
        <div className="mt-1.5 flex items-center gap-3">
          <Input
            type="number"
            min={1}
            max={40}
            value={data.slideRange?.min ?? 6}
            onChange={e => {
              const min = Math.max(1, Math.min(40, Number(e.target.value) || 1));
              const max = Math.max(min, data.slideRange?.max ?? 12);
              patch('slideRange', { min, max });
            }}
            className="h-9 w-20 text-sm"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="number"
            min={1}
            max={40}
            value={data.slideRange?.max ?? 12}
            onChange={e => {
              const max = Math.max(1, Math.min(40, Number(e.target.value) || 1));
              const min = Math.min(data.slideRange?.min ?? 6, max);
              patch('slideRange', { min, max });
            }}
            className="h-9 w-20 text-sm"
          />
          <span className="text-[10px] text-muted-foreground">slides</span>
        </div>
      </div>

      {/* AUDIENCE / TONE */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <MetaLabel>Audience (optional)</MetaLabel>
          <Input
            className="mt-1.5 h-9 text-sm"
            value={data.audience ?? ''}
            onChange={e => patch('audience', e.target.value)}
            placeholder="e.g. CFO & finance leaders"
          />
        </div>
        <div>
          <MetaLabel>Tone (optional)</MetaLabel>
          <Input
            className="mt-1.5 h-9 text-sm"
            value={data.tone ?? ''}
            onChange={e => patch('tone', e.target.value)}
            placeholder="e.g. confident, data-led"
          />
        </div>
      </div>

      {/* FILENAME PATTERN */}
      <div>
        <MetaLabel>Filename pattern (optional)</MetaLabel>
        <Input
          className="mt-1.5 h-9 text-sm font-mono"
          value={data.filenamePattern ?? ''}
          onChange={e => patch('filenamePattern', e.target.value)}
          placeholder="{{star.name}} - W{{week}} - {{date}}"
        />
        <p className="text-[10px] text-muted-foreground mt-1">
          Variables: <code>{'{{star.name}}'}</code>, <code>{'{{week}}'}</code> (ISO week,
          “W18”), <code>{'{{date}}'}</code> (DDMMYYYY), <code>{'{{iso_date}}'}</code>.
          Default: <code>{'{{star.name}} - W{{week}} - {{date}}'}</code>.
        </p>
      </div>

      {/* PIPELINE VERSION (v2 default; v1 retained as opt-out) */}
      <div>
        <MetaLabel>Pipeline</MetaLabel>
        <div className="mt-1.5 inline-flex h-10 items-center justify-center rounded-full bg-[#F5F3FF] p-1 shadow-[inset_0_2px_4px_0_rgb(0_0_0_/_.05)]">
          {(['v2', 'v1'] as const).map((v) => {
            const active = (data.pipelineVersion ?? 'v2') === v;
            return (
              <button
                key={v}
                type="button"
                onClick={() => patch('pipelineVersion', v)}
                className={cn(
                  'px-4 py-1.5 rounded-full text-[14px] font-[600] transition-colors',
                  active
                    ? 'bg-white text-foreground shadow-[0_1px_2px_rgba(16,20,26,0.08)]'
                    : 'text-[#676597] hover:text-[#10141A]',
                )}
                aria-pressed={active}
              >
                {v === 'v2' ? 'v2 — Plan/Map/Inject (recommended)' : 'v1 — legacy single-pass'}
              </button>
            );
          })}
        </div>
        <p className="text-[10px] text-muted-foreground mt-1">
          {(data.pipelineVersion ?? 'v2') === 'v2'
            ? 'Profile-aware: hard character limits and narrative arc. Falls back to v1 if no profile is ready.'
            : 'Legacy single Claude call picks layouts and fills content in one shot. Will be deprecated in a future release.'}
        </p>
      </div>

      {/* V2-ONLY CONTROLS — deck type */}
      {(data.pipelineVersion ?? 'v2') === 'v2' && (
        <div>
          <MetaLabel>Deck type</MetaLabel>
          <select
            value={data.deckType ?? 'general'}
            onChange={(e) => patch('deckType', e.target.value as PptxDeckType)}
            className="mt-1.5 w-full h-9 rounded-ds-8 border border-border/60 bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#594CE8]/30 focus:border-[#594CE8]/50"
          >
            {DECK_TYPE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>{opt.label}</option>
            ))}
          </select>
          <p className="text-[10px] text-muted-foreground mt-1">
            {DECK_TYPE_OPTIONS.find((o) => o.id === (data.deckType ?? 'general'))?.hint}
          </p>
        </div>
      )}

      {/* TEMPLATE COMPATIBILITY (v2 + profile required) */}
      {(data.pipelineVersion ?? 'v2') === 'v2' && pptxProfile && (
        <PptxCompatibilityCard
          profile={pptxProfile}
          deckType={data.deckType ?? 'general'}
        />
      )}

      {/* IMAGES */}
      <div>
        <div className="flex items-center justify-between">
          <MetaLabel>Images (optional)</MetaLabel>
          <Button
            variant="ghost"
            size="sm"
            onClick={addImage}
            disabled={(data.images ?? []).length >= 10}
            className="h-6 px-2 text-[10px]"
          >
            + Add image
          </Button>
        </div>
        <div className="mt-1.5 space-y-2">
          {(data.images ?? []).map((img, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <Input
                className="h-9 flex-1 text-xs"
                value={img.url}
                onChange={e => updateImage(idx, { url: e.target.value })}
                placeholder="https://… or {{asset.node.url}}"
              />
              <Input
                className="h-9 w-40 text-xs"
                value={img.caption ?? ''}
                onChange={e => updateImage(idx, { caption: e.target.value })}
                placeholder="caption"
              />
              <Button variant="ghost" size="sm" onClick={() => removeImage(idx)} className="h-7 w-7 p-0">
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
          {(data.images ?? []).length === 0 && (
            <p className="text-[10px] text-muted-foreground">No images — Claude picks text-only layouts.</p>
          )}
        </div>
      </div>

      {/* GENERATION META */}
      {lastPptxMeta && (
        <div className="rounded-ds-8 border border-border/60 bg-muted/20 px-3 py-2 text-[10px] text-muted-foreground">
          Last generation: {pptxSlideCount ?? '?'} slides · {lastPptxMeta.tokensIn}→{lastPptxMeta.tokensOut} tokens · {Math.round(lastPptxMeta.generationMs / 100) / 10}s
        </div>
      )}

      {/* RUN HISTORY */}
      {pptxRunsForNode.length > 0 && (
        <div>
          <MetaLabel>Run history</MetaLabel>
          <div className="mt-1.5 space-y-1.5">
            {pptxRunsForNode.map((run) => (
              <PptxRunRow key={run.id} run={run} />
            ))}
          </div>
        </div>
      )}
    </>
  );

  // ── Render ────────────────────────────────────────────────────────────────

  return (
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
        <DialogTitle className="sr-only">{providerDef.label} Asset Generation</DialogTitle>
        <DialogDescription className="sr-only">Configure the {providerDef.label} asset generation node.</DialogDescription>

        {/* ── Full-height two-column layout ──────────────────────────────── */}
        <div className="flex" style={{ height: '82vh', maxHeight: '82vh' }}>

          {/* ── Left column ───────────────────────────────────────────────── */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

            {/* Header */}
            <div className="flex items-center gap-4 px-6 pt-5 pb-4 border-b border-border/30 relative shrink-0">
              <div className="w-10 h-10 rounded-ds-12 bg-white border border-black/8 shadow-[0_2px_8px_rgba(0,0,0,0.10)] flex items-center justify-center shrink-0 p-1.5">
                {providerLogo
                  ? <img src={providerLogo} alt={providerDef.label} className="w-full h-full object-contain" />
                  : <AssetsIcon className="w-5 h-5 text-[#594CE8]" />}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-[15px] font-black text-foreground tracking-tight">{providerDef.label} Asset Generation</p>
                  <span className="text-[10px] font-bold tracking-[0.12em] text-[#594CE8] bg-[#594CE8]/10 border border-[#594CE8]/20 rounded-full px-2.5 py-0.5 uppercase">
                    Asset
                  </span>
                  <span className="text-[10px] font-semibold text-muted-foreground bg-muted/50 border border-border/40 rounded-full px-2 py-0.5">
                    {providerDef.typeLabel}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Transform structured GTM intelligence into high-fidelity creative assets.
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

              {/* Provider-specific configuration */}
              {isVideo && VideoConfig}
              {isVoice && ElevenLabsConfig}
              {isSlides && GammaConfig}
              {isDoc && DocTemplateConfig}
              {isPptx && PowerPointConfig}

              {/* Diagnostic error overlay */}
              {renderStatus === 'error' && renderError && (
                <div className="rounded-ds-12 border border-[#E1DBFF] bg-[#F5F3FF]/80 px-4 py-3">
                  <div className="flex items-start gap-2 mb-2">
                    <AlertCircle className="w-4 h-4 text-[#c9201d] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-[#c9201d]">Generation Failed</p>
                      <p className="text-xs text-[#c9201d] mt-0.5 leading-snug">{renderError}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-2">
                    <button
                      type="button"
                      onClick={handleCopyDiag}
                      className="flex items-center gap-1.5 text-[11px] font-medium text-[#c9201d] hover:text-[#c9201d] border border-[#E1DBFF] rounded-ds-8 px-2.5 py-1 hover:bg-[#F5F3FF] transition-colors"
                    >
                      {diagCopied ? <VeeCircleCheck className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {diagCopied ? 'Copied!' : 'Share with Vee'}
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
                      {JSON.stringify({ error_code: 503, message: renderError, provider: data.provider }, null, 2)}
                    </pre>
                  )}
                </div>
              )}

              {/* Asset output — once complete */}
              {renderStatus === 'complete' && data.assetUrl && (
                <div className="rounded-ds-12 bg-[#F5F3FF] border border-[#E1DBFF] px-4 py-3">
                  <div className="flex items-center gap-2 mb-2">
                    <VeeCircleCheck className="w-4 h-4 text-[#52c49d] shrink-0" />
                    <span className="text-xs font-semibold text-[#52c49d]">Asset Generated</span>
                    <button
                      type="button"
                      onClick={() => { setRenderStatus('idle'); setData(prev => ({ ...prev, assetUrl: '', renderStatus: 'idle' })); }}
                      className="ml-auto flex items-center gap-1 text-[10px] text-[#52c49d] hover:text-[#52c49d] transition-colors"
                    >
                      <RefreshCw className="w-2.5 h-2.5" />
                      Regenerate
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 flex-1 min-w-0 px-2.5 py-1.5 rounded-full bg-[#594CE8]/10 border border-[#594CE8]/20">
                      <SparkleIcon size={10} />
                      <span className="text-[11px] font-medium text-[#594CE8] truncate">{data.assetUrl}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      title="Copy asset URL"
                      className="shrink-0 w-7 h-7 rounded-ds-8 border border-[#E1DBFF] bg-white flex items-center justify-center hover:bg-[#F5F3FF] transition-colors"
                    >
                      {urlCopied ? <Check className="w-3 h-3 text-[#52c49d]" /> : <Copy className="w-3 h-3 text-[#52c49d]" />}
                    </button>
                  </div>
                  <p className="text-[10px] text-[#52c49d] mt-1.5 italic">
                    This URL is injected as <code className="font-mono bg-[#F5F3FF] px-0.5 rounded">{'{{asset.' + node.id + '.url}}'}</code> for downstream nodes.
                  </p>
                </div>
              )}

            </div>
            </div>{/* end scrollable content */}

            {/* Footer — inside left column */}
            <div className="px-6 py-4 border-t border-border/30 bg-white/80 backdrop-blur-sm flex items-center justify-between gap-3 shrink-0">
              {/* Left: generate button */}
              <div className="flex items-center gap-2">
                {renderStatus !== 'complete' ? (
                  <Button
                    onClick={handleGenerate}
                    disabled={!hasContent || renderStatus === 'rendering'}
                    size="sm"
                    className="h-9 text-xs gap-1.5 text-corp-violet-white shadow-[0_2px_8px_rgba(139,92,246,0.3)]"
                    style={{ backgroundColor: hasContent && renderStatus !== 'rendering' ? '#594CE8' : '#918EB1' }}
                  >
                    {renderStatus === 'rendering'
                      ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Rendering…</>
                      : <><Play className="w-3.5 h-3.5" />Generate Asset</>}
                  </Button>
                ) : (
                  <div className="flex items-center gap-1.5 text-[#52c49d]">
                    <VeeCircleCheck className="w-3.5 h-3.5" />
                    <span className="text-xs font-semibold">Asset Ready</span>
                  </div>
                )}
              </div>
              {/* Right: cancel + save */}
              <div className="flex items-center gap-3">
                <Button variant="outline" size="sm" onClick={onClose} className="h-9 text-xs">
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleSave}
                  className="bg-primary hover:bg-primary/90 min-w-[130px] h-9 rounded-[999px] text-xs font-semibold text-primary-foreground shadow-[0_2px_8px_rgba(139,92,246,0.3)]"
                >
                  Save Asset Node
                </Button>
              </div>
            </div>
          </div>{/* end left column */}

          {/* ── Right sidebar ──────────────────────────────────────────────── */}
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
                  if (isVideo) setScriptSegs(prev => [...prev, pill]);
                  else if (isVoice) setElScriptSegs(prev => [...prev, pill]);
                  else if (isSlides) setGammaSegs(prev => [...prev, pill]);
                  else if (isPptx) setPptxSegs(prev => [...prev, pill]);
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
                  No upstream assets. Connect an Asset node to chain outputs.
                </p>
              ) : (
                <div>
                  {upstreamAssetVars.map(v => (
                    <SharedTokenRow key={v.token} group="Assets" label={v.label} token={v.token} onInsert={(vi) => {
                      const pill = buildPillFromInsert(vi);
                      if (isVideo) setScriptSegs(prev => [...prev, pill]);
                      else if (isVoice) setElScriptSegs(prev => [...prev, pill]);
                      else if (isSlides) setGammaSegs(prev => [...prev, pill]);
                      else if (isPptx) setPptxSegs(prev => [...prev, pill]);
                    }} />
                  ))}
                </div>
              )}
            </div>

            {/* Footer hint */}
            <p className="text-[10px] text-muted-foreground mt-auto pt-3 border-t border-border/30">
              Type <code className="bg-muted px-0.5 rounded text-[9px]">@</code> in the script or prompt to insert, or click <strong>+</strong> to add.
            </p>
          </div>

        </div>{/* end outer flex */}
      </DialogContent>
    </Dialog>
  );
}

// ── PptxCompatibilityCard ─────────────────────────────────────────────────────

function PptxCompatibilityCard({
  profile,
  deckType,
}: {
  profile: { profile_json: Record<string, unknown>; status: string };
  deckType: string;
}) {
  const layouts = (profile.profile_json?.layouts as Array<{
    archetype?: string;
    archetype_confidence?: number;
  }>) ?? [];
  const gaps = (profile.profile_json?.deck_type_gaps as Array<{
    deck_type: string;
    missing: string[];
    fit_score: number;
    gaps?: Array<{ missing_archetype: string; severity: string; fallback: string }>;
  }>) ?? [];

  if (profile.status !== 'ready' && profile.status !== 'needs_review') {
    return (
      <div className="rounded-ds-8 border border-border/60 bg-[#F3F0FF] px-3 py-2 text-[11px] text-[#594CE8]">
        Profile status: <strong>{profile.status}</strong> — v2 will fall back to v1 until profiling completes.
      </div>
    );
  }

  const archetypeCount = new Set(layouts.map((l) => l.archetype).filter(Boolean)).size;
  const gap = gaps.find((g) => g.deck_type === deckType);
  const fitPct = gap ? Math.round((gap.fit_score ?? 0) * 100) : null;
  const fitColor = fitPct == null ? '#676597' : fitPct >= 80 ? '#065F46' : fitPct >= 50 ? '#92400E' : '#991B1B';
  const fitBg    = fitPct == null ? '#F3F0FF' : fitPct >= 80 ? '#ECFDF5' : fitPct >= 50 ? '#FFFBEB' : '#FEF2F2';

  return (
    <div className="rounded-ds-8 border border-border/60 bg-white/40 px-3 py-2.5 space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#676597]">
          Template compatibility
        </span>
        {fitPct != null && (
          <span
            className="text-[11px] font-semibold rounded-full px-2 py-0.5"
            style={{ color: fitColor, backgroundColor: fitBg }}
          >
            {fitPct}% fit
          </span>
        )}
      </div>
      <p className="text-xs text-corp-violet-black">
        {archetypeCount} archetype{archetypeCount === 1 ? '' : 's'} detected across {layouts.length} layout{layouts.length === 1 ? '' : 's'}.
      </p>
      {gap && gap.missing.length > 0 && (
        <div className="text-xs text-[#676597]">
          <span className="font-semibold text-corp-violet-black">Missing for {deckType.replace(/_/g, ' ')}:</span>{' '}
          {gap.missing.join(', ')}
          {gap.gaps?.[0]?.fallback && (
            <span className="block text-[11px] mt-0.5">Fallback: {gap.gaps[0].fallback}</span>
          )}
        </div>
      )}
    </div>
  );
}

// ── PptxRunRow ────────────────────────────────────────────────────────────────

function PptxRunRow({ run }: { run: PptxGeneration }) {
  const ts = new Date(run.created_at);
  const date = ts.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const time = ts.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

  const statusBg =
    run.status === 'success' ? '#ECFDF5'
    : run.status === 'failed' ? '#FEF2F2' : '#F3F0FF';
  const statusColor =
    run.status === 'success' ? '#065F46'
    : run.status === 'failed' ? '#991B1B' : '#676597';

  const downloadDeck = async () => {
    if (!run.output_storage_path) return;
    const { data, error } = await supabase.storage
      .from('pptx-outputs')
      .createSignedUrl(run.output_storage_path, 60 * 60);
    if (error || !data?.signedUrl) {
      console.error('[PptxRunRow] sign URL failed', error);
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="flex items-center gap-2 rounded-ds-8 border border-border/40 bg-white/30 px-2.5 py-1.5">
      <span
        className="text-[10px] font-semibold uppercase tracking-[0.05em] rounded-full px-1.5 py-0.5"
        style={{ color: statusColor, backgroundColor: statusBg }}
      >
        {run.pipeline_version ?? 'v1'}
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-xs text-corp-violet-black truncate">
          {run.slide_count != null ? `${run.slide_count} slides` : 'no slides'}
          {run.qa_status === 'passed' && ' · QA passed'}
          {run.qa_status === 'failed_after_retries' && ` · QA ${run.qa_iterations ?? '?'}× retries`}
        </div>
        <div className="text-[10px] text-muted-foreground">
          {date} · {time}
          {run.generation_ms ? ` · ${Math.round(run.generation_ms / 100) / 10}s` : ''}
        </div>
      </div>
      {run.output_storage_path && run.status === 'success' && (
        <Button variant="ghost" size="sm" className="h-6 px-2 text-[10px]" onClick={downloadDeck}>
          Open
        </Button>
      )}
    </div>
  );
}
