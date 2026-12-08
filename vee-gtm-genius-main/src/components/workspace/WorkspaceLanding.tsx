import { useState, useRef, useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { RevealOnScroll } from '@/components/motion/RevealOnScroll';
import { BookOpen, Paperclip, ChevronDown, Check, Plus, Database, FileText, ArrowRight, X, History } from '@/components/icons/ds';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useWorkspaceSessions } from '@/hooks/useWorkspaceSessions';
import { formatDistanceToNow } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import {
  ACCEPT_ATTRIBUTE,
  formatBytes,
  processAttachments,
  validateFiles,
  type ProcessedAttachment,
} from '@/lib/attachmentProcessor';

function ConnectedAppsIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" width="13" height="13">
      <path fill="currentColor" strokeWidth="0.5" d="M17.75 20.5c-1.05 0-1.9375-.3625-2.6625-1.0875C14.3625 18.6875 14 17.8 14 16.75s.3625-1.9375 1.0875-2.6625C15.8125 13.3625 16.7 13 17.75 13s1.9375.3625 2.6625 1.0875C21.1375 14.8125 21.5 15.7 21.5 16.75s-.3625 1.9375-1.0875 2.6625C19.6875 20.1375 18.8 20.5 17.75 20.5Zm0-1.5c.63335 0 1.16665-.21665 1.6-.65.43335-.43335.65-.96665.65-1.6 0-.63335-.21665-1.16665-.65-1.6-.43335-.43335-.96665-.65-1.6-.65-.63335 0-1.16665.21665-1.6.65-.43335.43335-.65.96665-.65 1.6 0 .63335.21665 1.16665.65 1.6.43335.43335.96665.65 1.6.65ZM3 17.5v-1.5h9v1.5H3Zm3.25-6.5c-1.05 0-1.9375-.3625-2.6625-1.0875C2.8625 9.1875 2.5 8.3 2.5 7.25s.3625-1.9375 1.0875-2.6625C4.3125 3.8625 5.2 3.5 6.25 3.5s1.9375.3625 2.6625 1.0875C9.6375 5.3125 10 6.2 10 7.25s-.3625 1.9375-1.0875 2.6625C8.1875 10.6375 7.3 11 6.25 11Zm0-1.5c.63335 0 1.16665-.21665 1.6-.65.43335-.43335.65-.96665.65-1.6 0-.63335-.21665-1.16665-.65-1.6-.43335-.43335-.96665-.65-1.6-.65-.63335 0-1.16665.21665-1.6.65-.433335.43335-.65.96665-.65 1.6 0 .63335.216665 1.16665.65 1.6.43335.43335.96665.65 1.6.65ZM12 8V6.5h9V8H12Z"/>
    </svg>
  );
}

function ComposerCogIcon({ className }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <path d="M11.9988 8.24654C11.2572 8.24654 10.5322 8.46646 9.91555 8.87848C9.29892 9.29051 8.81831 9.87613 8.5345 10.5613C8.25069 11.2465 8.17643 12.0004 8.32112 12.7278C8.4658 13.4552 8.82293 14.1233 9.34733 14.6477C9.87174 15.1721 10.5399 15.5292 11.2673 15.6739C11.9946 15.8186 12.7486 15.7444 13.4337 15.4605C14.1189 15.1767 14.7045 14.6961 15.1166 14.0795C15.5286 13.4629 15.7485 12.7379 15.7485 11.9963C15.7455 11.0027 15.3495 10.0507 14.647 9.34809C13.9444 8.64552 12.9924 8.24951 11.9988 8.24654ZM20.0944 11.9963C20.0925 12.3466 20.0668 12.6965 20.0176 13.0434L22.2997 14.8301C22.3991 14.9122 22.4661 15.0269 22.4887 15.1538C22.5113 15.2807 22.488 15.4115 22.423 15.5229L20.2641 19.2501C20.1985 19.3604 20.096 19.4441 19.9748 19.4864C19.8536 19.5286 19.7213 19.5268 19.6013 19.4812L16.9179 18.4031C16.3592 18.8334 15.7477 19.1905 15.0984 19.4657L14.6972 22.3145C14.6747 22.4422 14.6086 22.558 14.5102 22.6423C14.4118 22.7266 14.2872 22.7741 14.1577 22.7767H9.83988C9.7127 22.7742 9.59011 22.7287 9.49213 22.6476C9.39414 22.5665 9.32655 22.4545 9.30039 22.33L8.89917 19.4812C8.24807 19.2091 7.63616 18.8515 7.07963 18.4177L4.39623 19.4957C4.27628 19.5414 4.14408 19.5433 4.02286 19.5011C3.90164 19.4589 3.79917 19.3753 3.73347 19.2651L1.57457 15.5383C1.50959 15.427 1.48631 15.2962 1.50889 15.1693C1.53147 15.0424 1.59845 14.9276 1.69784 14.8456L3.98002 13.0588C3.93134 12.7067 3.90566 12.3517 3.90315 11.9963C3.9051 11.6459 3.93078 11.2961 3.98002 10.9492L1.69784 9.16241C1.59845 9.08034 1.53147 8.96559 1.50889 8.83868C1.48631 8.71178 1.50959 8.58097 1.57457 8.46965L3.73347 4.74243C3.7991 4.63209 3.90154 4.54843 4.02276 4.50617C4.14399 4.4639 4.27623 4.46574 4.39623 4.51135L7.07963 5.5894C7.63839 5.15912 8.24986 4.80204 8.89917 4.52682L9.30039 1.67797C9.32285 1.55037 9.38892 1.43452 9.48732 1.35022C9.58572 1.26593 9.71034 1.21842 9.83988 1.21582H14.1577C14.2849 1.2183 14.4075 1.26381 14.5054 1.34494C14.6034 1.42607 14.671 1.53801 14.6972 1.66251L15.0984 4.51135C15.7503 4.78319 16.363 5.14086 16.9203 5.57487L19.6013 4.49682C19.7213 4.45117 19.8535 4.44926 19.9747 4.49144C20.0959 4.53361 20.1984 4.61718 20.2641 4.72743L22.423 8.45465C22.488 8.56597 22.5113 8.69678 22.4887 8.82369C22.4661 8.95059 22.3991 9.06534 22.2997 9.14741L20.0176 10.9342C20.0662 11.2861 20.0919 11.6409 20.0944 11.9963Z" fill="#918EB1"/>
    </svg>
  );
}

function SendArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M18.07 8.50989L9.51002 4.22989C3.76002 1.34989 1.40002 3.70989 4.28002 9.45989L5.15002 11.1999C5.40002 11.7099 5.40002 12.2999 5.15002 12.8099L4.28002 14.5399C1.40002 20.2899 3.75002 22.6499 9.51002 19.7699L18.07 15.4899C21.91 13.5699 21.91 10.4299 18.07 8.50989ZM14.84 12.7499H9.44002C9.03002 12.7499 8.69002 12.4099 8.69002 11.9999C8.69002 11.5899 9.03002 11.2499 9.44002 11.2499H14.84C15.25 11.2499 15.59 11.5899 15.59 11.9999C15.59 12.4099 15.25 12.7499 14.84 12.7499Z" fill="currentColor"/>
    </svg>
  );
}
import { SemanticComposer } from './SemanticComposer';
import { useIntelligenceSettings } from '@/hooks/useIntelligenceSettings';
import { COMMON_QUESTIONS } from '@/components/chat/chatCardUtils';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useUser } from '@clerk/clerk-react';
import { getIntegrationIcon, normalizeNodeSource } from '@/lib/integrationIcons';
import { AgentLibraryCard, type StarLibraryAgent } from '@/components/discover/AgentLibraryCard';
import { AgentPreviewModal } from './AgentPreviewModal';
import { useToast } from '@/hooks/use-toast';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import { useQueryClient } from '@tanstack/react-query';
import { mapDirection } from '@/lib/libraryAgentUtils';

interface WorkspaceLandingProps {
  /** Called with the user's prompt, the model id selected on the landing page,
      any files the user attached, AND the chat shell mode picked on the
      landing pill ('agent' = split chat+canvas; 'question' = ChatGPT-style
      centred chat). The parent uses `mode` to drive `chatMode` on the
      Workspace shell so the right layout renders on first paint. */
  onStartSession: (
    prompt: string,
    modelId?: string,
    attachments?: ProcessedAttachment[],
    mode?: 'agent' | 'question',
  ) => void;
  onOpenAgent: (starId: string) => void;
  /** Called when the user picks a previous chat from the History drawer.
      The parent should switch to the active chat view and hand the
      session id to WorkspaceChat so it can hydrate the message list. */
  onOpenSession?: (sessionId: string) => void;
  autoFocusComposer?: boolean;
  /** Deprecated — tabs removed; kept for prop-compat. */
  initialTab?: 'recent' | 'my-agents' | 'discover';
  /** Names of integrations the user has connected — used for the apps count. */
  connectedIntegrations?: string[];
}

interface LandingModelVariant { id: string; label: string; }
interface LandingModelProvider { key: string; label: string; icon: string; variants: LandingModelVariant[]; }

// Frosted-glass surface shared by the model picker pill and its dropdowns.
const glassPanelStyle: React.CSSProperties = {
  backdropFilter: 'blur(28px) saturate(180%)',
  WebkitBackdropFilter: 'blur(28px) saturate(180%)',
  background: 'linear-gradient(135deg, rgba(255, 255, 255, 0.78), rgba(255, 255, 255, 0.42))',
  boxShadow:
    'rgba(0, 0, 0, 0.07) 0px 24px 48px -20px, rgba(0, 0, 0, 0.05) 0px 8px 18px -12px, rgba(255, 255, 255, 0.92) 1px 1px inset, rgba(255, 255, 255, 0.22) -1px -1px inset',
  border: '1px solid rgba(255, 255, 255, 0.6)',
};

const LANDING_PROVIDERS: LandingModelProvider[] = [
  {
    key: 'gemini',
    label: 'Gemini',
    icon: 'Gemini',
    variants: [
      { id: 'google/gemini-3-flash-preview', label: 'Flash' },
      { id: 'google/gemini-2.5-pro', label: 'Pro' },
      { id: 'google/gemini-2.5-flash', label: '2.5 Flash' },
    ],
  },
  {
    key: 'openai',
    label: 'ChatGPT',
    icon: 'OpenAI',
    variants: [
      { id: 'openai/gpt-5', label: 'GPT-5' },
      { id: 'openai/gpt-5-mini', label: 'GPT-5 Mini' },
      { id: 'openai/gpt-5.2', label: 'GPT-5.2' },
    ],
  },
  {
    key: 'anthropic',
    label: 'Claude',
    icon: 'Claude',
    variants: [
      // Opus 4.7 is Anthropic's flagship via the Lovable AI gateway
      // (see https://lovable.dev/blog/opus-4-7-now-in-lovable).
      { id: 'anthropic/claude-opus-4-7', label: 'Opus 4.7' },
      { id: 'anthropic/claude-sonnet-4-6', label: 'Sonnet 4.6' },
      { id: 'anthropic/claude-haiku-4-5-20251001', label: 'Haiku 4.5' },
    ],
  },
];

type Mode = 'agent' | 'question';

interface ContextCard { title: string; description: string; integrations: string[]; }

const PLACEHOLDER_PREFIXES: Record<Mode, string> = {
  agent:    'Build me an agent that ',
  question: 'Tell me ',
};

const PLACEHOLDER_SUFFIXES: Record<Mode, string[]> = {
  agent: [
    'builds sales visuals when features ship',
    'scans Stripe + Zendesk for churn signals',
    'sends the sales team a daily digest',
    'turns Linear + HubSpot into a monthly report',
    'summarises closed-lost deals each week',
  ],
  question: [
    'the top cause of churn this quarter',
    'which pipeline deals need attention',
    'the highlights from yesterday\'s calls',
    'why our product isn\'t selling',
    'today\'s news about our competitors',
  ],
};


/** Amusing, time-aware greetings — one per day of the week (Mon→Sun). */
const MORNING_GREETINGS = [
  "Good mornin'",
  "Rise and grind",
  "Top of the mornin'",
  "Wakey wakey",
  "Let's get after it",
  "Morning sunshine",
  "Up and at 'em",
];
const AFTERNOON_GREETINGS = [
  "Afternoon",
  "Still crushin' it",
  "Half the day down",
  "Keepin' the momentum",
  "Powerin' through",
  "Let's finish strong",
  "Here we go",
];
const EVENING_GREETINGS = [
  "Super evenin' ain't it",
  "Evenin'",
  "Night owl mode",
  "Burnin' the midnight oil",
  "Still at it",
  "One more push",
  "Wind-down time",
];

function getGreeting(): string {
  const now = new Date();
  const dayIndex = (now.getDay() + 6) % 7; // Mon=0 … Sun=6
  const h = now.getHours();
  if (h < 12) return MORNING_GREETINGS[dayIndex];
  if (h < 18) return AFTERNOON_GREETINGS[dayIndex];
  return EVENING_GREETINGS[dayIndex];
}

export function WorkspaceLanding({ onStartSession, onOpenAgent, onOpenSession, autoFocusComposer, connectedIntegrations }: WorkspaceLandingProps) {
  const [prompt, setPrompt] = useState('');
  // Persist the landing pill choice across visits so a user who picks
  // "Ask a question" once stays in question mode on subsequent loads.
  const [mode, setModeState] = useState<Mode>(() => {
    if (typeof window === 'undefined') return 'agent';
    const v = window.localStorage.getItem('vee.workspace.landingMode');
    return v === 'question' ? 'question' : 'agent';
  });
  const setMode = (m: Mode) => {
    setModeState(m);
    try { window.localStorage.setItem('vee.workspace.landingMode', m); } catch {}
  };
  const [isFocused, setIsFocused] = useState(false);
  const [suffixIndex, setSuffixIndex] = useState(0);
  const reducedMotion = useReducedMotion();
  const { settings, getDefaultModel } = useIntelligenceSettings();
  // Map workspace-level Intelligence defaults onto the landing model picker so
  // the chat composer matches the user's chosen provider/tier on first paint.
  const defaultSelection = (() => {
    const providerKeyMap: Record<string, string> = { google: 'gemini', openai: 'openai', anthropic: 'anthropic' };
    const wantedProviderKey = providerKeyMap[settings.defaultProvider] ?? 'gemini';
    const wantedModelId = getDefaultModel(); // e.g. "gemini-2.5-pro"
    const provider = LANDING_PROVIDERS.find(p => p.key === wantedProviderKey) ?? LANDING_PROVIDERS[0];
    const variant = provider.variants.find(v => v.id.endsWith(`/${wantedModelId}`)) ?? provider.variants[0];
    return { provider, variant };
  })();
  const [selectedProvider, setSelectedProvider] = useState<LandingModelProvider>(defaultSelection.provider);
  const [selectedVariant, setSelectedVariant] = useState<LandingModelVariant>(defaultSelection.variant);
  const [trending, setTrending] = useState<StarLibraryAgent[]>([]);
  const [previewAgent, setPreviewAgent] = useState<StarLibraryAgent | null>(null);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  /** Lower-cased agent name → cover_image_url for agents the user has saved
   *  with a cover. Lets the workspace trending cards reuse the user's own
   *  cover artwork instead of falling back to the gradient placeholder.
   *  Matched by name (not from_library_id) because agents created via the
   *  canvas builder or client-side templates have a null from_library_id. */
  const [coverByName, setCoverByName] = useState<Map<string, string>>(new Map());
  const [addingId, setAddingId] = useState<string | null>(null);
  const appsCount = connectedIntegrations?.length ?? 0;
  const { toast } = useToast();
  const { workspace, workspacePreferences } = useAppBootstrap();
  const queryClient = useQueryClient();

  // Files the user has attached but not yet submitted.
  const [attachments, setAttachments] = useState<File[]>([]);

  // Chat history drawer — lets the user resume a previous chat from the
  // landing screen, mirroring the same drawer in WorkspaceChat.
  const { sessions } = useWorkspaceSessions();
  const [historyOpen, setHistoryOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleProviderSelect = (provider: LandingModelProvider) => {
    setSelectedProvider(provider);
    setSelectedVariant(provider.variants[0]);
  };
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const navigate = useNavigate();
  const { user } = useUser();

  // Load top 4 trending agents from the library to show beneath the composer.
  // Replaces the old Recent / My Agents / Discover tabs.
  useEffect(() => {
    supabase
      .from('star_library')
      .select('*')
      .order('value_score', { ascending: false })
      .limit(4)
      .then(({ data }) => {
        if (!data) return;
        setTrending(data as unknown as StarLibraryAgent[]);
        for (const agent of data) {
          if (agent.cover_image_url) {
            const img = new window.Image();
            img.src = agent.cover_image_url;
          }
        }
      });
  }, []);

  // Pull the user's saved star_definitions to populate two things:
  //   1. addedIds — flips the preview modal CTA to "Added" when the user has
  //      already added a given library template (matched by from_library_id).
  //   2. coverByName — maps agent name → cover artwork so trending cards
  //      mirror what the user sees on My Agents. Matching by name (rather
  //      than from_library_id) handles agents created via the canvas
  //      builder or client-side templates, which have a null FK.
  //
  // Uses the same SECURITY DEFINER RPC that the registry uses
  // (`get_star_definitions_for_org`) — a direct table query gets filtered
  // by RLS and silently returns nothing, so the previous attempt left every
  // card on the gradient fallback.
  useEffect(() => {
    if (!user?.id || !workspace?.organization_id) return;
    (supabase.rpc as any)('get_star_definitions_for_org', {
      p_user_id: user.id,
      p_org_id: workspace.organization_id,
    }).then(({ data }: { data: { name: string; from_library_id: string | null; cover_image_url: string | null }[] | null }) => {
      if (!data) return;
      const added = new Set<string>();
      const covers = new Map<string, string>();
      for (const row of data) {
        if (row.from_library_id) added.add(row.from_library_id);
        if (row.cover_image_url && row.name) covers.set(row.name.trim().toLowerCase(), row.cover_image_url);
      }
      setAddedIds(added);
      setCoverByName(covers);
    });
  }, [user?.id, workspace?.organization_id]);

  // Clone an agent template into the workspace — mirrors DiscoverTab.handleAdd
  // so the Workspace trending row behaves identically to /discover (QA round 7).
  const handleAdd = async (agent: StarLibraryAgent) => {
    if (!user || addingId || !workspace?.organization_id) return;
    setAddingId(agent.id);
    try {
      const { data: productData } = await (supabase as any)
        .from('products')
        .select('id')
        .eq('organization_id', workspace.organization_id)
        .limit(1)
        .single();

      const { error } = await supabase.rpc('create_star_definition', {
        p_user_id: user.id,
        p_organization_id: workspace.organization_id,
        p_name: agent.name,
        p_description: agent.description ?? '',
        p_direction: mapDirection(agent.direction),
        p_trigger_type: agent.trigger_type,
        p_trigger_config: {},
        p_context_scope: (agent.context_scope as string[]) ?? [],
        p_action_chain: [],
        p_autonomy_level: 'auto',
        p_delivery_channels: (agent.delivery_channels as string[]) ?? [],
        p_product_id: productData?.id ?? null,
        p_canvas_data: agent.canvas_data ?? null,
        p_from_library_id: agent.id,
      } as any);
      if (error) throw error;

      setAddedIds(prev => new Set([...prev, agent.id]));
      queryClient.invalidateQueries({ queryKey: ['star-definitions'] });
      toast({ title: 'Agent added', description: `"${agent.name}" is now in My Agents.` });
    } catch (err: any) {
      toast({ title: 'Failed to add agent', description: err.message, variant: 'destructive' });
    } finally {
      setAddingId(null);
    }
  };

  const firstName = user?.firstName || user?.fullName?.split(' ')[0] || '';

  const handleFilesPicked = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const arr = Array.from(files);
    const validation = validateFiles(arr, attachments.length);
    if (!validation.ok) {
      toast({ title: 'Cannot attach files', description: validation.reason, variant: 'destructive' });
      return;
    }
    setAttachments(prev => [...prev, ...arr]);
  };

  const removeAttachment = (idx: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    let processed: ProcessedAttachment[] = [];
    if (attachments.length > 0) {
      processed = await processAttachments(attachments);
      if (processed.length < attachments.length) {
        toast({
          title: 'Some files could not be read',
          description: 'They were skipped. Sending the rest.',
          variant: 'destructive',
        });
      }
    }
    onStartSession(trimmed, selectedVariant.id, processed, mode);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  }, [prompt]);

  // Reset suffix index when mode changes
  useEffect(() => { setSuffixIndex(0); }, [mode]);

  // Cycle suffix every 3.5s; pause when focused or prompt has content
  useEffect(() => {
    if (prompt || isFocused) return;
    const t = setInterval(() =>
      setSuffixIndex(i => (i + 1) % PLACEHOLDER_SUFFIXES[mode].length), 3500);
    return () => clearInterval(t);
  }, [prompt, isFocused, mode]);

  return (
    <div className="flex-1 flex flex-col items-center justify-start overflow-y-auto relative">
      {/* Chat history button — fixed top-right of the workspace area so the
          user can always jump back into a previous chat. Mirrors the drawer
          living inside WorkspaceChat. */}
      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetTrigger asChild>
          <button
            type="button"
            aria-label="Chat history"
            className="absolute top-4 right-4 z-30 flex items-center justify-center h-9 w-9 rounded-full bg-card/70 backdrop-blur-md border border-white/60 shadow-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <History className="h-4 w-4" />
          </button>
        </SheetTrigger>
        <SheetContent side="right" className="w-[88vw] sm:w-96 p-0 flex flex-col">
          <SheetHeader className="px-4 py-3 border-b">
            <SheetTitle className="text-base">Chats</SheetTitle>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto py-1">
            {sessions.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted-foreground text-center">
                No previous chats yet.
              </p>
            ) : (
              sessions.map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setHistoryOpen(false);
                    onOpenSession?.(s.id);
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-muted/60 transition-colors"
                >
                  <p className="text-sm font-medium text-foreground truncate">{s.title}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {formatDistanceToNow(new Date(s.updated_at), { addSuffix: true })}
                  </p>
                </button>
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>

      <style>{`
        @keyframes ws-ph-wipe {
          0%   { clip-path: inset(0 100% 0 0); }
          12%  { clip-path: inset(0 0%   0 0); }
          85%  { clip-path: inset(0 0%   0 0); }
          100% { clip-path: inset(0 100% 0 0); }
        }
      `}</style>

      {/* ── Content ── */}
      <div className="w-full flex flex-col items-center pt-[12vh] px-6 pb-12">

        {/* Hero prompt area */}
        <div className="w-full max-w-3xl space-y-6">
          <div className="text-center space-y-3">
            <div className="flex items-center justify-center gap-3 mb-1">
              <img
                src="/lovable-uploads/Vee_symbol-color.svg"
                alt="Vee"
                className="h-8 w-8"
              />
            </div>
            <h1 className="text-[40px] font-extrabold leading-tight tracking-tight relative">
              <motion.span
                className="bg-clip-text text-transparent inline-block"
                style={{
                  backgroundImage: 'linear-gradient(90deg, #594CE8 0%, #9D8DFF 50%, #594CE8 100%)',
                  backgroundSize: '200% 100%',
                }}
                animate={reducedMotion ? undefined : { backgroundPosition: ['0% 50%', '200% 50%'] }}
                transition={{ duration: 8, ease: 'linear', repeat: Infinity }}
              >
                {getGreeting()}{firstName ? ` ${firstName}` : ''}
              </motion.span>
              {/* Hero sparkles — pure decoration, paused for reduced-motion users */}
              {!reducedMotion && (
                <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
                  {[
                    { top: '-12px', left: '12%', delay: 0 },
                    { top: '4px', left: '92%', delay: 1.4 },
                    { top: '32px', left: '4%', delay: 2.8 },
                    { top: '-8px', left: '78%', delay: 4 },
                  ].map((s, i) => (
                    <motion.span
                      key={i}
                      className="absolute w-1 h-1 rounded-full bg-[#594CE8]"
                      style={{ top: s.top, left: s.left }}
                      animate={{ y: [-4, 4, -4], opacity: [0.3, 0.85, 0.3], scale: [0.8, 1.2, 0.8] }}
                      transition={{ duration: 6, repeat: Infinity, delay: s.delay, ease: 'easeInOut' }}
                    />
                  ))}
                </span>
              )}
            </h1>

            {/* Mode toggle — DS §5.2 segmented control. */}
            <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)} className="w-fit mx-auto">
              <TabsList>
                <TabsTrigger value="agent" className="gap-1.5">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5">
                    <path d="M4.77637 6.63133C5.19627 6.0582 5.68482 5.5388 6.2281 5.0791" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M3.32681 9.5459C3.06413 10.5091 2.9497 11.528 3.02831 12.5797" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M6.85181 19.3612C5.4956 18.4239 4.41003 17.1174 3.73242 15.5791" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M17.5634 19.0859C16.2072 20.1486 14.5325 20.8362 12.6848 20.9745C11.7743 21.0421 10.8868 20.9705 10.041 20.7805" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M19.6446 16.7241C20.554 15.2555 21.0615 13.5192 20.9898 11.6635C20.7988 6.69133 16.6137 2.81573 11.6406 3.00677" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                  Build an agent
                </TabsTrigger>
                <TabsTrigger value="question" className="gap-1.5">
                  <BookOpen className="h-3.5 w-3.5" />
                  Ask a question
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {/* Pill composer — mirrors the chat composer so the workspace feels
              consistent from first touch through to an active session. */}
          <div>
            {/* Hidden multi-file input — triggered by the Plus button. */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPT_ATTRIBUTE}
              className="hidden"
              onChange={(e) => {
                handleFilesPicked(e.target.files);
                if (e.target) e.target.value = '';
              }}
            />

            {/* Selected-attachment chips, rendered above the prompt row. */}
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {attachments.map((file, idx) => (
                  <span
                    key={`${file.name}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card/70 pl-2.5 pr-1 py-1 text-[11px] text-foreground shadow-sm"
                  >
                    <Paperclip className="h-3 w-3 text-muted-foreground" />
                    <span className="max-w-[160px] truncate">{file.name}</span>
                    <span className="text-muted-foreground">{formatBytes(file.size)}</span>
                    <button
                      type="button"
                      onClick={() => removeAttachment(idx)}
                      className="inline-flex h-4 w-4 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                      aria-label={`Remove ${file.name}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div
              className="relative flex items-center gap-2 px-2 py-1 border border-border/50 bg-card/60 transition-all focus-within:border-ring shadow-sm"
              style={{ borderRadius: 40 }}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
            >
              {/* Plus button — only action is "Add files or photos". */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-9 w-9 rounded-full p-0 text-muted-foreground hover:text-foreground shrink-0">
                    <Plus className="h-4 w-4" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" side="bottom" sideOffset={8} className="w-56 p-1.5 border-white/60 rounded-2xl" style={glassPanelStyle}>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-2.5 w-full px-3 py-2 text-sm rounded-md hover:bg-white/40 transition-colors text-foreground"
                  >
                    <Paperclip className="h-4 w-4 text-muted-foreground" />
                    Add files or photos
                  </button>
                </PopoverContent>
              </Popover>

              {/* Text input with animated placeholder overlay */}
              <div className="relative flex-1 flex items-center py-1.5 text-sm min-h-[32px]" style={{ lineHeight: '1.4' }}>
                {!prompt && !isFocused && (
                  <div
                    className="absolute inset-0 pointer-events-none flex items-center text-sm select-none overflow-hidden text-muted-foreground whitespace-nowrap"
                    style={{ zIndex: 1 }}
                  >
                    {/* Mobile: static, simple prompt — there isn't enough room
                        for the wiping suffix to read cleanly on a 360-414px
                        viewport. Desktop keeps the animated suffix. */}
                    <span className="sm:hidden">
                      {mode === 'agent' ? 'Build me an agent that…' : 'Tell me…'}
                    </span>
                    <span className="hidden sm:inline-flex items-center" style={{ whiteSpace: 'pre' }}>
                      <span>{PLACEHOLDER_PREFIXES[mode]}</span>
                      <span
                        key={`${mode}-${suffixIndex}`}
                        style={{ display: 'inline-block', animation: 'ws-ph-wipe 3.5s linear forwards' }}
                      >
                        {PLACEHOLDER_SUFFIXES[mode][suffixIndex]}
                      </span>
                    </span>
                  </div>
                )}
                <SemanticComposer
                  value={prompt}
                  onChange={setPrompt}
                  onSubmit={handleSubmit}
                  placeholder=""
                  rows={1}
                  maxHeight={120}
                  showPlanPreview={false}
                  autoFocus={autoFocusComposer}
                />
              </div>

              {/* Cog — model & variant picker, sits 8px to the left of the
                  send button inside the composer pill. */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 w-9 rounded-full p-0 text-muted-foreground hover:text-foreground shrink-0 mr-1"
                    title="Model & options"
                    aria-label="Model & options"
                  >
                    <ComposerCogIcon />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  side="bottom"
                  sideOffset={8}
                  className="w-72 p-3 border-white/60 rounded-2xl space-y-3"
                  style={glassPanelStyle}
                >
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-[#918EB1] font-semibold mb-1.5">Model</p>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button className="w-full flex items-center justify-between gap-2 text-xs text-foreground bg-white/40 hover:bg-white/60 transition-colors rounded-lg px-3 py-2">
                          <span className="flex items-center gap-2">
                            <img src={getIntegrationIcon(selectedProvider.icon)} alt="" className="h-4 w-4" />
                            {selectedProvider.label}
                          </span>
                          <ChevronDown className="h-3 w-3 opacity-60" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="min-w-[260px] border-white/60 p-1.5 rounded-2xl" style={glassPanelStyle}>
                        {LANDING_PROVIDERS.map((p) => (
                          <DropdownMenuItem
                            key={p.key}
                            onClick={() => handleProviderSelect(p)}
                            className="gap-2 text-xs rounded-lg focus:bg-white/50"
                          >
                            <img src={getIntegrationIcon(p.icon)} alt="" className="h-4 w-4" />
                            {p.label}
                            {p.key === selectedProvider.key && <Check className="h-3 w-3 ml-auto text-primary" />}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-[#918EB1] font-semibold mb-1.5">Variant</p>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button className="w-full flex items-center justify-between gap-2 text-xs text-foreground bg-white/40 hover:bg-white/60 transition-colors rounded-lg px-3 py-2">
                          <span>{selectedVariant.label}</span>
                          <ChevronDown className="h-3 w-3 opacity-60" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="min-w-[260px] border-white/60 p-1.5 rounded-2xl" style={glassPanelStyle}>
                        {selectedProvider.variants.map((v) => (
                          <DropdownMenuItem
                            key={v.id}
                            onClick={() => setSelectedVariant(v)}
                            className="gap-2 text-xs rounded-lg focus:bg-white/50"
                          >
                            {v.label}
                            {v.id === selectedVariant.id && <Check className="h-3 w-3 ml-auto text-primary" />}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </PopoverContent>
              </Popover>

              {/* Send button — same Violet Black treatment as the chat composer */}
              <Button
                size="sm"
                onClick={handleSubmit}
                disabled={!prompt.trim()}
                className="h-9 w-9 p-0 shrink-0 text-white border border-white/20 hover:opacity-90 disabled:opacity-30"
                style={{
                  borderRadius: 40,
                  background: 'linear-gradient(180deg, #46446C 0%, #323052 100%)',
                  boxShadow: '0 6px 16px rgba(50,48,82,0.30)',
                }}
              >
                <SendArrowIcon />
              </Button>
            </div>

            {/* Apps-connected glass bar — workspace defaults floated first */}
            <AppsConnectedBar
              connectedIntegrations={connectedIntegrations ?? []}
              workspacePreferences={workspacePreferences}
              onOpenIntegrations={() => navigate('/integrations')}
            />
          </div>


          {/* Contextual suggestion cards — only shown in "Ask a question" mode */}
          {mode === 'question' && (
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 sm:justify-center">
              {COMMON_QUESTIONS.map(card => (
                <button
                  key={card.title}
                  onClick={() => setPrompt(card.prompt)}
                  className="vee-liquid-surface flex flex-col items-start gap-2 px-4 py-3 rounded-[12px] bg-card/40 text-left hover:bg-card/55 transition-all duration-200 hover:-translate-y-0.5 w-full sm:w-[180px]"
                >
                  <div className="flex w-full items-start justify-between gap-3">
                    <span className="text-xs font-semibold text-foreground leading-tight">{card.title}</span>
                    <div className="flex gap-1 mt-0.5 shrink-0">
                      {card.integrations.map(name => (
                        <img
                          key={name}
                          src={getIntegrationIcon(name)}
                          alt={name}
                          className="h-4 w-4 object-contain opacity-80"
                        />
                      ))}
                    </div>
                  </div>
                  <span className="text-[11px] text-muted-foreground leading-tight">{card.description}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Trending Agents — single horizontal row, max 4 cards.
            Replaces the old Recent / My Agents / Discover tabs. */}
        {mode === 'agent' && trending.length > 0 && (
          <div className="w-full max-w-6xl mt-12">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#52c49d] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#52c49d]" />
                </span>
                <h2 className="text-sm font-semibold text-foreground">Trending Agents</h2>
              </div>
              <button
                onClick={() => navigate('/agentstore')}
                className="flex items-center gap-1 text-xs font-medium text-primary hover:text-primary/80 transition-colors"
              >
                View all 170+
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {trending.map((agent, i) => (
                // QA round 7 — clicking an agent here must preview it in a
                // modal (mirroring /discover), not navigate away to the
                // /agents detail route.
                <RevealOnScroll key={agent.id} delay={i * 0.06}>
                  <AgentLibraryCard
                    agent={agent}
                    onClick={() => setPreviewAgent(agent)}
                    coverImageUrl={coverByName.get(agent.name.trim().toLowerCase()) ?? agent.cover_image_url ?? null}
                  />
                </RevealOnScroll>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Preview modal — shared with DiscoverTab so the two entry points feel
          identical. */}
      <AgentPreviewModal
        agent={previewAgent}
        open={!!previewAgent}
        onClose={() => setPreviewAgent(null)}
        onUseTemplate={agent => {
          handleAdd(agent);
          setPreviewAgent(null);
        }}
        isAdded={previewAgent ? addedIds.has(previewAgent.id) : false}
        isAdding={previewAgent ? addingId === previewAgent.id : false}
      />
    </div>
  );
}

// ─── Apps-connected bar ──────────────────────────────────────────────────────
//
// Single horizontal frosted strip beneath the composer. Order of priority:
// workspace defaults (CRM, dev tracker, knowledge base, support tool) come
// first, then the rest of the connected integrations in their natural order.
// "+N more" opens a popover listing every connected app. A trailing filter
// button deep-links to /integrations.
//
// `connectedIntegrations` arrives as lowercase slugs (e.g. 'hubspot',
// 'productboard'); we normalise them through `normalizeNodeSource` so the
// pill labels and icons resolve to the canonical display names ('HubSpot',
// 'Productboard') registered in `integrationIcons`.

interface WorkspacePrefsLite {
  default_crm?: string;
  default_dev_tracker?: string;
  default_knowledge_base?: string;
  default_support_tool?: string;
}

function AppsConnectedBar({
  connectedIntegrations,
  workspacePreferences,
  onOpenIntegrations,
}: {
  connectedIntegrations: string[];
  workspacePreferences: WorkspacePrefsLite;
  onOpenIntegrations: () => void;
}) {
  const navigate = useNavigate();
  const total = connectedIntegrations.length;

  // Operate on lowercase slugs throughout — both `connectedIntegrations` and
  // `workspacePreferences.default_*` are slugs from the same source of truth.
  const orderedSlugs = (() => {
    const defaultSlugs = [
      workspacePreferences.default_crm,
      workspacePreferences.default_dev_tracker,
      workspacePreferences.default_knowledge_base,
      workspacePreferences.default_support_tool,
    ]
      .filter((s): s is string => !!s)
      .filter((s) => connectedIntegrations.includes(s));
    const seen = new Set<string>(defaultSlugs);
    const rest = connectedIntegrations.filter((s) => !seen.has(s));
    return [...defaultSlugs, ...rest];
  })();

  const visible = orderedSlugs.slice(0, 5);
  const overflow = orderedSlugs.slice(5);

  return (
    <div
      className="mt-2 flex items-center gap-2 px-3 py-2 overflow-hidden"
      style={{
        ...glassPanelStyle,
        borderRadius: 9999,
      }}
    >
      <button
        type="button"
        onClick={onOpenIntegrations}
        className="flex items-center gap-1.5 shrink-0 hover:opacity-80 transition-opacity"
        title={`${total} apps connected — manage`}
      >
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full rounded-full bg-[#52c49d] opacity-60 animate-ping" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-[#52c49d]" />
        </span>
        <span className="text-[12px] text-foreground font-medium whitespace-nowrap">
          {total} apps connected
        </span>
      </button>

      <div className="h-4 w-px bg-foreground/15 shrink-0" />

      <div className="flex items-center gap-1 min-w-0 flex-1 overflow-hidden">
        {visible.map((slug) => {
          const display = normalizeNodeSource(slug);
          if (!display) return null;
          return (
            <button
              key={slug}
              type="button"
              onClick={() => navigate(`/integrations/${slug}`)}
              className="flex items-center gap-1.5 rounded-full hover:bg-white/40 transition-colors shrink-0"
              style={{ paddingLeft: '0.5rem', paddingRight: '0.5rem', paddingTop: '0.25rem', paddingBottom: '0.25rem' }}
              title={`Open ${display} integration`}
            >
              <img
                src={getIntegrationIcon(display)}
                alt=""
                className="h-4 w-4 object-contain"
                onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
              />
              <span className="text-[12px] text-foreground/80 whitespace-nowrap">{display}</span>
            </button>
          );
        })}
      </div>

      {overflow.length > 0 && (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="rounded-full text-[12px] text-foreground/80 hover:text-foreground hover:bg-white/40 transition-colors shrink-0"
              style={{ paddingLeft: '0.5rem', paddingRight: '0.5rem', paddingTop: '0.25rem', paddingBottom: '0.25rem' }}
              title="See all connected apps"
            >
              +{overflow.length} more
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-72 p-2 border-white/60 rounded-2xl"
            style={glassPanelStyle}
          >
            <p className="text-[10px] uppercase tracking-widest text-[#918EB1] font-semibold px-2 py-1">All connected apps</p>
            <div className="max-h-80 overflow-y-auto">
              {orderedSlugs.map((slug) => {
                const display = normalizeNodeSource(slug);
                if (!display) return null;
                return (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => navigate(`/integrations/${slug}`)}
                    className="w-full flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-white/50 transition-colors text-left"
                  >
                    <img
                      src={getIntegrationIcon(display)}
                      alt=""
                      className="h-4 w-4 object-contain"
                      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                    />
                    <span className="text-xs text-foreground">{display}</span>
                  </button>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>
      )}

      {/* Manage filter — deep-link to /integrations, mirrors the trailing
          icon in the reference design. */}
      <button
        type="button"
        onClick={onOpenIntegrations}
        className="flex items-center justify-center h-7 w-7 rounded-full hover:bg-white/40 transition-colors shrink-0 text-foreground/70 hover:text-foreground"
        title="Manage integrations"
        aria-label="Manage integrations"
      >
        <ConnectedAppsIcon />
      </button>
    </div>
  );
}
