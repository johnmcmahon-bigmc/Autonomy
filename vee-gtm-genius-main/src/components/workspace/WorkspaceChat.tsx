import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { ShareChatDialog } from './ShareChatDialog';
import { Plus, Maximize2, ChevronDown, ChevronLeft, Copy, Check, Paperclip, Database, FileText, History } from "@/components/icons/ds";
import { useWorkspaceSessions } from "@/hooks/useWorkspaceSessions";
import { formatDistanceToNow } from "date-fns";
import { Minimize2, Settings as SettingsIcon, Pin, PinOff, Share2, ThumbsUp, ThumbsDown, Volume2, VolumeX } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useNavigate } from 'react-router-dom';

function ConnectedAppsIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" width="13" height="13">
      <path fill="currentColor" strokeWidth="0.5" d="M17.75 20.5c-1.05 0-1.9375-.3625-2.6625-1.0875C14.3625 18.6875 14 17.8 14 16.75s.3625-1.9375 1.0875-2.6625C15.8125 13.3625 16.7 13 17.75 13s1.9375.3625 2.6625 1.0875C21.1375 14.8125 21.5 15.7 21.5 16.75s-.3625 1.9375-1.0875 2.6625C19.6875 20.1375 18.8 20.5 17.75 20.5Zm0-1.5c.63335 0 1.16665-.21665 1.6-.65.43335-.43335.65-.96665.65-1.6 0-.63335-.21665-1.16665-.65-1.6-.43335-.43335-.96665-.65-1.6-.65-.63335 0-1.16665.21665-1.6.65-.43335.43335-.65.96665-.65 1.6 0 .63335.21665 1.16665.65 1.6.43335.43335.96665.65 1.6.65ZM3 17.5v-1.5h9v1.5H3Zm3.25-6.5c-1.05 0-1.9375-.3625-2.6625-1.0875C2.8625 9.1875 2.5 8.3 2.5 7.25s.3625-1.9375 1.0875-2.6625C4.3125 3.8625 5.2 3.5 6.25 3.5s1.9375.3625 2.6625 1.0875C9.6375 5.3125 10 6.2 10 7.25s-.3625 1.9375-1.0875 2.6625C8.1875 10.6375 7.3 11 6.25 11Zm0-1.5c.63335 0 1.16665-.21665 1.6-.65.43335-.43335.65-.96665.65-1.6 0-.63335-.21665-1.16665-.65-1.6-.43335-.43335-.96665-.65-1.6-.65-.63335 0-1.16665.21665-1.6.65-.433335.43335-.65.96665-.65 1.6 0 .63335.216665 1.16665.65 1.6.43335.43335.96665.65 1.6.65ZM12 8V6.5h9V8H12Z"/>
    </svg>
  );
}

function SendArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M18.07 8.50989L9.51002 4.22989C3.76002 1.34989 1.40002 3.70989 4.28002 9.45989L5.15002 11.1999C5.40002 11.7099 5.40002 12.2999 5.15002 12.8099L4.28002 14.5399C1.40002 20.2899 3.75002 22.6499 9.51002 19.7699L18.07 15.4899C21.91 13.5699 21.91 10.4299 18.07 8.50989ZM14.84 12.7499H9.44002C9.03002 12.7499 8.69002 12.4099 8.69002 11.9999C8.69002 11.5899 9.03002 11.2499 9.44002 11.2499H14.84C15.25 11.2499 15.59 11.5899 15.59 11.9999C15.59 12.4099 15.25 12.7499 14.84 12.7499Z" fill="currentColor"/>
    </svg>
  );
}
import { ChatMarkdown } from './chat-parts/ChatMarkdown';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { getIntegrationIcon, getNodeLogo, normalizeNodeSource } from '@/lib/integrationIcons';
import { SemanticComposer, type SemanticComposerHandle } from './SemanticComposer';
import { parseSemanticEntities } from '@/lib/semanticParser';
import { getNodeRegistryPayload } from '@/components/stars/canvas/nodeLibrary';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useAppBootstrap } from '@/contexts/AppBootstrapContext';
import type { Node, Edge } from '@xyflow/react';
import type { ChartCardPart, MessagePart, ToolCallPart, ToolCallStatus } from './chat-parts/types';
import {
  appendText,
  compileWireHistory,
  MAX_TOOL_RESULTS_IN_HISTORY,
  partsToText,
  upsertToolCall,
  type WireMessage,
} from './chat-parts/types';
import { ToolCallChip } from './chat-parts/ToolCallChip';
import { ResultTableCard } from './chat-parts/ResultTableCard';
import { HitlCard, type HitlSystem } from './chat-parts/HitlCard';
import { ReasoningBlock } from './chat-parts/ReasoningBlock';
import { ChunkedMarkdown } from './chat-parts/ChunkedMarkdown';
import { ThinkingIndicator } from './chat-parts/ThinkingIndicator';
import { ChartCard, type ChartSpec } from './chat-parts/ChartCard';
import { aggregateRowsForChart, type AggregatedChartPoint } from '@/lib/chartAggregator';
import { EntityDetailCard, inferEntitySystem } from './chat-parts/EntityDetailCard';
import { ScheduleCard } from './chat-parts/ScheduleCard';
import { ClarificationPanel } from './chat-parts/ClarificationPanel';
import { SourceChip, type SourceChipData } from './chat-parts/SourceChip';
import { ContextDial } from './chat-parts/ContextDial';
import { detectShape } from './chat-parts/detectShape';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { ensureRLSContext } from '@/lib/supabaseRLS';
import { useIntelligenceSettings } from '@/hooks/useIntelligenceSettings';
import {
  ACCEPT_ATTRIBUTE,
  formatBytes,
  processAttachments,
  validateFiles,
  type ProcessedAttachment,
} from '@/lib/attachmentProcessor';

export interface ChatMessage {
  role: 'user' | 'assistant';
  parts: MessagePart[];
}

interface ClarificationQuestion {
  question: string;
  options?: string[];
}

interface WorkspaceChatProps {
  initialPrompt?: string;
  /** Model id chosen on the WorkspaceLanding selector — used to seed the
      provider/variant state so the first response uses the user's choice. */
  initialModel?: string;
  /** Files attached on the landing composer — consumed once on mount and
      sent alongside the first message. */
  initialAttachments?: ProcessedAttachment[];
  /** When set, the chat hydrates with the messages from this saved session
      (resumed from the History drawer) instead of starting empty. */
  initialSessionId?: string | null;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  /** Chat shell mode. 'question' = ChatGPT-style centred full-width chat (no
   *  canvas right-pane). 'agent' = split chat + canvas. Drives the
   *  workspace_mode persisted on the session row so deep-links resume in the
   *  right shell. Defaults to 'agent' for backwards compatibility. */
  mode?: 'agent' | 'question';
  onFlowGenerated: (nodes: Node[], edges: Edge[], name?: string, description?: string) => void;
  onDocumentGenerated?: (title: string, content: string) => void;
  agentName?: string;
  agentDescription?: string;
  onBack?: () => void;
  canvasNodes?: Node[];
  canvasEdges?: Edge[];
  nodeContext?: string | null;
  onNodeContextConsumed?: () => void;
  connectedIntegrations?: string[];
}

interface ModelVariant {
  id: string;
  label: string;
}

interface ModelProvider {
  key: string;
  label: string;
  icon: string;
  variants: ModelVariant[];
}

const PROVIDERS: ModelProvider[] = [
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
      // Opus 4.7 — Anthropic's flagship, now live via the Lovable AI
      // gateway (see https://lovable.dev/blog/opus-4-7-now-in-lovable).
      { id: 'anthropic/claude-opus-4-7', label: 'Opus 4.7' },
      { id: 'anthropic/claude-sonnet-4-6', label: 'Sonnet 4.6' },
      { id: 'anthropic/claude-haiku-4-5-20251001', label: 'Haiku 4.5' },
    ],
  },
];

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/workspace-chat`;

async function streamChat({
  messages,
  model,
  canvasContext,
  parsedEntities,
  schemaRegistry,
  activeIntegrations,
  productId,
  userId,
  organizationId,
  sessionId,
  workspacePreferences,
  memberPersona,
  attachments,
  onDelta,
  onToolCallStart,
  onToolCallDelta,
  onToolCall,
  onToolResult,
  onDone,
  onError,
}: {
  /** OpenAI tool-use shape — see `compileWireHistory` in chat-parts/types.ts.
   *  Includes assistant tool_calls and tool messages so prior query_systems
   *  results survive across turns. */
  messages: WireMessage[];
  model: string;
  canvasContext?: { nodes: Node[]; edges: Edge[] } | null;
  parsedEntities?: Record<string, string[]> | null;
  schemaRegistry?: any[];
  activeIntegrations?: string[];
  productId?: string | null;
  userId?: string | null;
  organizationId?: string | null;
  /** Chat session id. Forwarded to the edge function so token-based credit
   *  consumption can be aggregated per-thread (My Chats shows a credits
   *  badge sourced from `workspace_sessions.credits_used`). */
  sessionId?: string | null;
  /** Workspace defaults (currency / FY / default tools per category). The
   *  edge function injects them as a single short system message so the
   *  agent stops asking "Linear or Jira?" when there's an authoritative
   *  answer at the workspace level. */
  workspacePreferences?: Record<string, unknown> | null;
  /** Caller's job-function tag (sales_exec / sdr / customer_support / …).
   *  Drives the persona-specific vocabulary block. */
  memberPersona?: string | null;
  /** Processed attachments — text/image/binary — for the current turn only. */
  attachments?: ProcessedAttachment[];
  onDelta: (text: string) => void;
  /** Fires as soon as the model starts a tool call (name known, args may be partial). */
  onToolCallStart?: (id: string, name: string) => void;
  /** Fires on each argument-fragment chunk so the UI can reveal partial JSON. */
  onToolCallDelta?: (id: string, argsFragment: string) => void;
  /** Fires once when arguments are fully parseable (or at [DONE] / finish_reason). */
  onToolCall: (name: string, args: any, id?: string) => void | Promise<void>;
  /** Fires when the server has executed a server-side tool and has a result.
   *  Only server-executable tools (Phase 4: query_systems) emit this. */
  onToolResult?: (id: string, name: string, args: any, result: any, error: string | null) => void | Promise<void>;
  onDone: () => void;
  onError: (err: string) => void;
}) {
  const resp = await fetch(CHAT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify({
      messages,
      model,
      canvas_context: canvasContext || undefined,
      parsed_entities: parsedEntities || undefined,
      schema_registry: schemaRegistry || undefined,
      active_integrations: activeIntegrations || undefined,
      product_id: productId ?? undefined,
      user_id: userId ?? undefined,
      organization_id: organizationId ?? undefined,
      session_id: sessionId ?? undefined,
      workspace_preferences: workspacePreferences || undefined,
      member_persona: memberPersona || undefined,
      attachments: attachments && attachments.length > 0 ? attachments : undefined,
    }),
  });

  if (resp.status === 429) { onError('Rate limit reached. Please wait a moment.'); onDone(); return; }
  if (resp.status === 402) { onError('Usage limit reached. Visit Settings → Billing to upgrade or add credits.'); onDone(); return; }
  if (!resp.ok || !resp.body) { onError('Failed to connect to AI.'); onDone(); return; }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let done = false;
  let toolCallName = '';
  let toolCallArgs = '';
  let toolCallId = '';
  let toolCallStartedEmitted = false;

  while (!done) {
    const { done: rd, value } = await reader.read();
    if (rd) break;
    buf += decoder.decode(value, { stream: true });

    let idx: number;
    while ((idx = buf.indexOf('\n')) !== -1) {
      let line = buf.slice(0, idx);
      buf = buf.slice(idx + 1);
      if (line.endsWith('\r')) line = line.slice(0, -1);
      if (line.startsWith(':') || line.trim() === '') continue;
      if (!line.startsWith('data: ')) continue;

      const json = line.slice(6).trim();
      if (json === '[DONE]') {
        done = true;
        if (toolCallName && toolCallArgs) {
          try { await Promise.resolve(onToolCall(toolCallName, JSON.parse(toolCallArgs), toolCallId || undefined)); } catch {}
        }
        break;
      }

      try {
        const parsed = JSON.parse(json);
        // Phase 4: Vee-namespaced envelope for server-executed tool results.
        if (parsed?.vee?.tool_result) {
          const tr = parsed.vee.tool_result;
          try {
            await Promise.resolve(
              onToolResult?.(tr.id, tr.name, tr.args, tr.result, tr.error ?? null),
            );
          } catch {}
          continue;
        }
        const choice = parsed.choices?.[0];
        if (choice?.delta?.content) onDelta(choice.delta.content);
        if (choice?.delta?.tool_calls?.[0]) {
          const tc = choice.delta.tool_calls[0];
          // Upstream emits a stable `id` (OpenAI) or a synthesised one; fall
          // back to the function name as the identifier so the chip can be
          // upserted consistently either way.
          if (tc.id && !toolCallId) toolCallId = tc.id;
          if (tc.function?.name) {
            toolCallName = tc.function.name;
            if (!toolCallId) toolCallId = `tc_${toolCallName}_${Date.now()}`;
            if (!toolCallStartedEmitted) {
              onToolCallStart?.(toolCallId, toolCallName);
              toolCallStartedEmitted = true;
            }
          }
          if (tc.function?.arguments) {
            toolCallArgs += tc.function.arguments;
            if (toolCallId) onToolCallDelta?.(toolCallId, tc.function.arguments);
          }
        }
        if (choice?.message?.content) onDelta(choice.message.content);
        if (choice?.message?.tool_calls?.[0]?.function) {
          const tc = choice.message.tool_calls[0].function;
          const id = (choice.message.tool_calls[0].id as string | undefined)
            ?? `tc_${tc.name}_${Date.now()}`;
          // Non-streaming tool response: surface start + final in one shot.
          if (!toolCallStartedEmitted) {
            onToolCallStart?.(id, tc.name);
            toolCallStartedEmitted = true;
          }
          onToolCallDelta?.(id, tc.arguments ?? '');
          try { onToolCall(tc.name, JSON.parse(tc.arguments), id); } catch {}
        }
        if (choice?.finish_reason === 'tool_calls' && toolCallName && toolCallArgs) {
          try { await Promise.resolve(onToolCall(toolCallName, JSON.parse(toolCallArgs), toolCallId || undefined)); } catch {}
          toolCallName = '';
          toolCallArgs = '';
          toolCallId = '';
          toolCallStartedEmitted = false;
        }
      } catch {
        buf = line + '\n' + buf;
        break;
      }
    }
  }
  onDone();
}

/** Format a chart total for an auto-generated subtitle. The aggregator
 *  returns the real total in raw units; we render it with the workspace's
 *  base currency so the subtitle and the bar axes agree. Defers to the
 *  same Intl.NumberFormat pipeline ChartCard uses (compact notation +
 *  ISO 4217 currency code) — keeping both in lockstep means the subtitle
 *  will never disagree with the bars on currency symbol or magnitude.
 *  `currency` falls back to USD when missing for back-compat with charts
 *  rendered before the workspace_preferences.base_currency wiring. */
function formatTotalForSubtitle(
  v: number,
  fmt?: 'currency' | 'percent' | 'number',
  currency?: string,
): string {
  if (fmt === 'currency') {
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: (currency || 'USD').toUpperCase(),
        notation: 'compact',
        maximumFractionDigits: 2,
      }).format(v);
    } catch {
      // Invalid ISO code defensively falls back to magnitude only.
      if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
      if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(1)}K`;
      return v.toLocaleString();
    }
  }
  if (fmt === 'percent') return `${v}%`;
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`;
  if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(1)}K`;
  return v.toLocaleString();
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button
      onClick={handleCopy}
      className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-md hover:bg-muted text-muted-foreground"
      title="Copy"
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

// Friendly target labels for source-chip rendering. Mirrors ToolCallChip's
// table so the chip below the message reads as "HubSpot deals" not
// "hubspot deals". Anything missing falls back to a title-cased version.
const SOURCE_TARGET_LABELS: Record<string, string> = {
  hubspot:        'HubSpot',
  hubspot_sales:  'HubSpot Sales',
  hubspot_marketing: 'HubSpot Marketing',
  hubspot_service: 'HubSpot Service',
  linear:         'Linear',
  productboard:   'Productboard',
  jira:           'Jira',
  canny:          'Canny',
  zendesk:        'Zendesk',
  intercom:       'Intercom',
  notion:         'Notion',
  slack:          'Slack',
  pipedrive:      'Pipedrive',
  salesforce:     'Salesforce',
};

function prettyTarget(target: string): string {
  const key = target.toLowerCase();
  if (SOURCE_TARGET_LABELS[key]) return SOURCE_TARGET_LABELS[key];
  return key
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

/**
 * Collect a de-duplicated list of source chips for an assistant message.
 *
 * Pulls integration targets from `tool_call` parts and any "source"-shaped
 * field from `result_card` rows ("source", "file", "doc", "url"). The agent
 * doesn't ship a dedicated "citations" tool yet, so this reads from data
 * the model already emits. If a row carries a `source` we emit one chip per
 * distinct source rather than one per row.
 */
function collectSourcesFromParts(parts: MessagePart[]): SourceChipData[] {
  const seen = new Map<string, SourceChipData>();
  for (const p of parts) {
    if (p.type === 'tool_call' && p.target) {
      const label = prettyTarget(p.target);
      const id = `tool:${label}`;
      if (!seen.has(id)) {
        seen.set(id, { id, label, integration: label });
      }
    }
    if (p.type === 'result_card') {
      // If the table has a recognisable source column, surface those as
      // distinct chips. Otherwise fall back to the table title as a single
      // chip (so "Sources: 25 HubSpot deals" type narratives render right).
      const candidates = ['source', 'file', 'document', 'doc', 'url', 'reference'];
      const sourceCol = p.columns.find((c) => candidates.includes(c.toLowerCase()));
      if (sourceCol) {
        for (const r of p.rows) {
          const raw = r[sourceCol];
          if (typeof raw !== 'string' || !raw.trim()) continue;
          const id = `row:${raw}`;
          if (!seen.has(id)) {
            seen.set(id, { id, label: raw });
          }
        }
      }
    }
  }
  return Array.from(seen.values()).slice(0, 6);
}

interface MessageActionsProps {
  text: string;
  parts: MessagePart[];
  /** Stable id for the per-message vote state. */
  messageKey: string;
}

/**
 * Action toolbar rendered under each assistant message. Mirrors the
 * ChatGPT-style row: Copy + 👍 / 👎 + 🔊 with group-hover reveal so the
 * transcript stays clean until the user hovers a turn.
 */
function MessageActions({ text, parts, messageKey }: MessageActionsProps) {
  const [vote, setVote] = useState<'up' | 'down' | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const sources = useMemo(() => collectSourcesFromParts(parts), [parts]);

  // Wire 🔊 to the browser's built-in TTS — no extra dependency, no
  // backend, and free-tier voices are good enough for the "read this back"
  // moment we're going for. Pause/cancel resets the speaking flag.
  const handleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    setSpeaking(true);
  };

  const handleVote = (next: 'up' | 'down') => {
    setVote((prev) => (prev === next ? null : next));
    // Telemetry hook — a future PR can ship this to the feedback API. We log
    // the message key + chosen direction now so the wiring is in place.
    console.info('[chat] feedback', { messageKey, direction: next });
  };

  return (
    <div className="flex flex-col gap-1.5">
      {sources.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 px-1">
          <span className="text-[10px] font-medium uppercase tracking-[0.06em] text-muted-foreground mr-1">
            Sources
          </span>
          {sources.map((s) => (
            <SourceChip key={s.id} source={s} />
          ))}
        </div>
      )}
      <div className="h-6 flex items-center gap-0.5">
        <CopyButton text={text} />
        <button
          type="button"
          onClick={() => handleVote('up')}
          aria-pressed={vote === 'up'}
          className={cn(
            'opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-md hover:bg-muted',
            vote === 'up' ? 'text-foreground opacity-100' : 'text-muted-foreground',
          )}
          title="Helpful"
        >
          <ThumbsUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => handleVote('down')}
          aria-pressed={vote === 'down'}
          className={cn(
            'opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-md hover:bg-muted',
            vote === 'down' ? 'text-foreground opacity-100' : 'text-muted-foreground',
          )}
          title="Not helpful"
        >
          <ThumbsDown className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleSpeak}
          aria-pressed={speaking}
          className={cn(
            'opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-md hover:bg-muted',
            speaking ? 'text-foreground opacity-100' : 'text-muted-foreground',
          )}
          title={speaking ? 'Stop' : 'Read aloud'}
        >
          {speaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );
}

export function WorkspaceChat({
  initialPrompt,
  initialModel,
  isFullscreen,
  onToggleFullscreen,
  onFlowGenerated,
  onDocumentGenerated,
  agentName,
  agentDescription,
  onBack,
  canvasNodes,
  canvasEdges,
  nodeContext,
  onNodeContextConsumed,
  connectedIntegrations,
  initialAttachments,
  initialSessionId,
  mode = 'agent',
}: WorkspaceChatProps) {
  // Resolve the landing-page model id (e.g. "anthropic/claude-opus-4-7") to a
  // PROVIDERS entry so the dropdown reflects the user's choice on first paint.
  // When no `initialModel` is supplied (e.g. user opens chat directly without
  // first picking a model on the landing screen), fall back to the workspace
  // Intelligence default so behaviour matches Settings → Intelligence.
  const { settings: intelligenceSettings, getDefaultModel } = useIntelligenceSettings();
  const resolveInitialSelection = (): { provider: ModelProvider; variant: ModelVariant } => {
    if (initialModel) {
      for (const p of PROVIDERS) {
        const v = p.variants.find((x) => x.id === initialModel);
        if (v) return { provider: p, variant: v };
      }
    }
    const providerKeyMap: Record<string, string> = { google: 'gemini', openai: 'openai', anthropic: 'anthropic' };
    const wantedProviderKey = providerKeyMap[intelligenceSettings.defaultProvider] ?? 'gemini';
    const wantedModelId = getDefaultModel();
    const provider = PROVIDERS.find(p => p.key === wantedProviderKey) ?? PROVIDERS[0];
    const variant = provider.variants.find(v => v.id.endsWith(`/${wantedModelId}`)) ?? provider.variants[0];
    return { provider, variant };
  };
  const initialSelection = useRef(resolveInitialSelection()).current;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const loadingStartRef = useRef<number>(0);
  const [clarifications, setClarifications] = useState<ClarificationQuestion[]>([]);
  const [clarificationAnswers, setClarificationAnswers] = useState<Record<number, string>>({});
  const [selectedProvider, setSelectedProvider] = useState<ModelProvider>(initialSelection.provider);
  const [selectedVariant, setSelectedVariant] = useState<ModelVariant>(initialSelection.variant);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Imperative handle on the SemanticComposer so the send-message handler
  // can force-clear the editor in addition to the React state path. Belt
  // and suspenders — the prior reactive `value=''` clear was sometimes
  // racing the disabled flip and leaving the just-sent text in place.
  const composerRef = useRef<SemanticComposerHandle | null>(null);
  const hasProcessedInitial = useRef(false);
  // One-time toast guard: if persistence is broken (e.g. RLS regression), tell
  // the user once instead of spamming a destructive toast for every save call.
  const persistFailureNotifiedRef = useRef(false);
  const { toast } = useToast();
  const { user } = useAuth();
  const { workspace, workspacePreferences, memberPersona } = useAppBootstrap();
  const productId = workspace?.current_product_id;
  const navigate = useNavigate();

  // ── Chat-history persistence (drawer + session lifecycle)
  const { sessions, createSession, saveMessage, loadMessages, updateSessionTitle, togglePin } = useWorkspaceSessions();
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [loadingSession, setLoadingSession] = useState(false);

  const ensureSession = useCallback(async (firstUserText: string): Promise<string | null> => {
    if (currentSessionId) return currentSessionId;
    try {
      const title = firstUserText.trim().slice(0, 60) || 'New Chat';
      // Persist `workspace_mode` matching the shell the user is currently in,
      // so /chats/:sessionId deep-links and history-drawer resumes land in
      // the same layout the chat was created in. (Question = ChatGPT-style
      // centred chat; agent = split chat + canvas.)
      const session = await createSession.mutateAsync({
        title,
        workspaceMode: mode === 'question' ? 'question' : 'agent',
      });
      setCurrentSessionId(session.id);
      return session.id;
    } catch (e) {
      console.error('Could not create session', e);
      return null;
    }
  }, [currentSessionId, createSession, mode]);

  const openSession = useCallback(async (sessionId: string) => {
    setLoadingSession(true);
    setHistoryOpen(false);
    try {
      const rows = await loadMessages(sessionId);
      const restored: ChatMessage[] = rows.map((r) => {
        // Prefer the full multi-modal parts array when the row has one
        // (assistant turns persisted by the new save path). Fall back to
        // a single text part for legacy rows.
        const persistedParts = Array.isArray(r.parts) ? (r.parts as MessagePart[]) : null;
        return {
          role: r.role as 'user' | 'assistant',
          parts: persistedParts && persistedParts.length > 0
            ? persistedParts
            : [{ type: 'text', text: r.content }],
        };
      });
      setMessages(restored);
      setCurrentSessionId(sessionId);
    } catch (e) {
      toast({ title: 'Could not load chat', description: String(e), variant: 'destructive' });
    } finally {
      setLoadingSession(false);
    }
  }, [loadMessages, toast]);

  const startNewChat = useCallback(() => {
    setMessages([]);
    setCurrentSessionId(null);
    setHistoryOpen(false);
  }, []);

  // Pin / Share affordances for the active session.
  const currentSession = currentSessionId
    ? sessions.find((s) => s.id === currentSessionId) ?? null
    : null;
  const isPinned = !!currentSession?.is_pinned;

  const handleTogglePin = useCallback(async () => {
    if (!currentSessionId) return;
    await togglePin(currentSessionId);
  }, [currentSessionId, togglePin]);

  // Share dialog (replaces the prior clipboard-only share). The dialog
  // surfaces the chat title, the systems queried (HubSpot / Linear / …),
  // and Copy / Email / Slack / Teams channels. See ShareChatDialog.
  const [shareOpen, setShareOpen] = useState(false);
  const handleShareChat = useCallback(() => {
    if (!currentSessionId) {
      toast({ title: 'Send a message first', description: 'Share is available once the chat is saved.' });
      return;
    }
    setShareOpen(true);
  }, [currentSessionId, toast]);

  // Distinct integration targets the chat actually queried, used as the
  // logo strip on the share dialog so the recipient knows what data the
  // chat looked at.
  const toolsUsedInChat = useMemo(() => {
    const seen = new Set<string>();
    for (const m of messages) {
      if (m.role !== 'assistant') continue;
      for (const p of m.parts) {
        if (p.type === 'tool_call' && p.target) seen.add(p.target.toLowerCase());
      }
    }
    return Array.from(seen);
  }, [messages]);

  // Tool-result memory budget tracking. Each result_card part represents
  // one query_systems response that survives in the LLM's view across
  // turns (see compileWireHistory in chat-parts/types.ts). The dial
  // surfaces fill level so the user can see when older results are
  // about to drop off. Counting result_card (not tool_call) because
  // result_card is the meaningful "data in memory" unit — tools like
  // clarify_context make tool_calls but don't produce data.
  const toolResultCount = useMemo(() => {
    let n = 0;
    for (const m of messages) {
      if (m.role !== 'assistant') continue;
      for (const p of m.parts) if (p.type === 'result_card') n++;
    }
    return n;
  }, [messages]);
  const memoryAtCap = toolResultCount >= MAX_TOOL_RESULTS_IN_HISTORY;

  // Active session metadata — title for the share dialog headline + an
  // "updated X ago" timestamp shown under the chat label in the header so
  // the user has a visible cue that the chat persisted (matches the
  // "Created 2 minutes ago" affordance in the design references).
  const activeSession = useMemo(
    () => sessions.find((s) => s.id === currentSessionId) ?? null,
    [sessions, currentSessionId],
  );
  const activeSessionTitle = activeSession?.title;

  const userAvatarUrl = user?.imageUrl || user?.profileImageUrl;
  const appsCount = connectedIntegrations?.length ?? 0;

  // Header is always visible. The previous auto-hide-on-scroll behavior
  // caused a feedback loop on mobile: hiding the header changed the scroll
  // container size, which fired more scroll events, which re-toggled the
  // header — manifesting as the screen "vibrating".
  const headerVisible = true;

  // ── Swipe-back gesture (left-edge → router.back) with z-axis layering
  const swipeStart = useRef<{ x: number; y: number; active: boolean } | null>(null);
  const [swipeDx, setSwipeDx] = useState(0);
  const [swipingBack, setSwipingBack] = useState(false);
  useEffect(() => {
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      if (t.clientX <= 24) {
        swipeStart.current = { x: t.clientX, y: t.clientY, active: true };
      }
    };
    const onMove = (e: TouchEvent) => {
      const s = swipeStart.current;
      if (!s?.active) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x;
      const dy = Math.abs(t.clientY - s.y);
      if (dx > 10 && dy < 60) {
        setSwipingBack(true);
        setSwipeDx(Math.min(dx, window.innerWidth));
      }
    };
    const onEnd = () => {
      const dx = swipeDx;
      swipeStart.current = null;
      if (dx > window.innerWidth * 0.35) {
        setSwipeDx(window.innerWidth);
        setTimeout(() => {
          setSwipingBack(false);
          setSwipeDx(0);
          navigate(-1);
        }, 220);
      } else {
        setSwipeDx(0);
        setSwipingBack(false);
      }
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, [navigate, swipeDx]);

  // Files attached to the next outgoing message (cleared after submit).
  const [pendingAttachments, setPendingAttachments] = useState<File[]>([]);

  // Memoize schema registry (stable across renders)
  const schemaRegistry = useRef(getNodeRegistryPayload()).current;

  useEffect(() => {
    // Use 'auto' (instant) — smooth scroll on every message tick fights with
    // streaming content reflow and creates a visible "vibrating" effect.
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'auto' });
  }, [messages]);

  useEffect(() => {
    if (initialPrompt && !hasProcessedInitial.current) {
      hasProcessedInitial.current = true;
      // Forward any landing-screen attachments through to the first turn.
      sendMessage(initialPrompt, initialAttachments);
    }
  }, [initialPrompt]);

  // Hydrate from a resumed session (chosen via the History drawer on the
  // landing screen). Runs once per distinct session id.
  const hydratedSessionId = useRef<string | null>(null);
  useEffect(() => {
    if (initialSessionId && hydratedSessionId.current !== initialSessionId) {
      hydratedSessionId.current = initialSessionId;
      hasProcessedInitial.current = true; // suppress initialPrompt path
      openSession(initialSessionId);
    }
  }, [initialSessionId, openSession]);

  // Handle node context injected from canvas click
  useEffect(() => {
    if (nodeContext && !isLoading) {
      sendMessage(nodeContext);
      onNodeContextConsumed?.();
    }
  }, [nodeContext]);

  const handleProviderSelect = (provider: ModelProvider) => {
    setSelectedProvider(provider);
    setSelectedVariant(provider.variants[0]);
  };

  // Shared persistence-failure handler: log every error, but only surface the
  // toast once per session so a broken RLS path doesn't spam users with the
  // same message for every turn.
  const handlePersistError = useCallback(
    (label: string) => (err: unknown) => {
      console.error(`[chat] saveMessage(${label}) failed:`, err);
      if (persistFailureNotifiedRef.current) return;
      persistFailureNotifiedRef.current = true;
      toast({
        title: "Couldn't save this chat",
        description: 'Your messages may not appear in My Chats. Try again or refresh.',
        variant: 'destructive',
      });
    },
    [toast],
  );

  const sendMessage = useCallback(async (text: string, attachments?: ProcessedAttachment[]) => {
    const userMsg: ChatMessage = { role: 'user', parts: [{ type: 'text', text }] };
    const allMessages = [...messages, userMsg];
    setMessages(allMessages);
    setInput('');
    // Imperative clear immediately — don't wait for React to flush the
    // value='' prop into SemanticComposer. The prior reactive path had a
    // race with the disabled flip that left the message text in the input.
    composerRef.current?.clear();
    setClarifications([]);
    setClarificationAnswers({});
    loadingStartRef.current = Date.now();
    setIsLoading(true);

    // Persist user turn (creates a session lazily on the first message).
    const sessionId = await ensureSession(text);
    if (sessionId) {
      saveMessage(sessionId, 'user', text).catch(handlePersistError('user'));
    }

    // Build canvas context if we have nodes
    const canvasContext = canvasNodes && canvasNodes.length > 0
      ? { nodes: canvasNodes, edges: canvasEdges || [] }
      : null;

    // Parse semantic entities from the user's message
    const { planHints } = parseSemanticEntities(text);
    const hasEntities = Object.values(planHints).some(arr => arr.length > 0);
    const parsedEntities = hasEntities ? planHints : null;

    // Streaming upsert — append text to the last assistant message's last
    // text part, or start a new assistant message if the tail is a user turn.
    // Also mirror into a local `assistantText` closure so tool-call handlers
    // below can check whether the model emitted any narrative before it fired
    // a tool (matches the previous behaviour).
    let assistantText = '';
    const upsertText = (chunk: string) => {
      assistantText += chunk;
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.role === 'assistant') {
          return prev.map((m, i) =>
            i === prev.length - 1 ? { ...m, parts: appendText(m.parts, chunk) } : m,
          );
        }
        return [...prev, { role: 'assistant', parts: [{ type: 'text', text: chunk }] }];
      });
    };

    // Upsert a ToolCallPart on the tail assistant message (creating one if
    // the tail is a user turn).
    const upsertTail = (
      patch: Partial<ToolCallPart> & { id: string; name?: string },
    ) => {
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.role === 'assistant') {
          return prev.map((m, i) =>
            i === prev.length - 1 ? { ...m, parts: upsertToolCall(m.parts, patch) } : m,
          );
        }
        return [...prev, { role: 'assistant', parts: upsertToolCall([], patch) }];
      });
    };

    const setToolStatus = (id: string, status: ToolCallStatus, resultSummary?: string) => {
      upsertTail({ id, status, resultSummary });
    };

    // Append a rendered result (table / entity card / markdown) into the
    // tail assistant message right after the matching tool-call chip.
    //
    // Phase 5: a single-row result from a known system (linear / hubspot /
    // productboard) auto-promotes to an EntityDetailCard for a richer read.
    const appendToolResult = (
      toolCallId: string,
      toolName: string,
      args: Record<string, unknown> | undefined,
      result: unknown,
    ) => {
      const shape = detectShape(toolName, args, result);
      if (shape.kind === 'none') return;
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.role !== 'assistant') return prev;
        const newParts: MessagePart[] = [];
        if (shape.kind === 'table') {
          const ALLOWED = ['linear', 'hubspot', 'productboard', 'jira', 'canny'] as const;
          const hintedSystem = String((args as any)?.system ?? '').toLowerCase();
          const inferSys = (row: Record<string, unknown>) =>
            (ALLOWED as readonly string[]).includes(hintedSystem)
              ? (hintedSystem as typeof ALLOWED[number])
              : (inferEntitySystem(row) as typeof ALLOWED[number] | null);

          // ≤5 rows with an inferable system → render each as a rich
          // EntityDetailCard. >5 rows → use the searchable table card.
          if (shape.rows.length > 0 && shape.rows.length <= 5) {
            const sys = inferSys(shape.rows[0] as Record<string, unknown>);
            if (sys) {
              shape.rows.forEach((row, idx) => {
                newParts.push({
                  type: 'entity_card',
                  id: `ec-${toolCallId}-${idx}`,
                  toolCallId,
                  system: sys,
                  row: row as Record<string, unknown>,
                });
              });
            }
          }

          if (newParts.length === 0) {
            newParts.push({
              type: 'result_card',
              toolCallId,
              title: shape.title,
              columns: shape.columns,
              rows: shape.rows,
            });
          }
        } else if (shape.kind === 'markdown') {
          newParts.push({ type: 'text', text: `\n\n${shape.text}\n` });
        } else if (shape.kind === 'kv') {
          const md = shape.pairs.map((p) => `- **${p.key}**: ${JSON.stringify(p.value)}`).join('\n');
          newParts.push({ type: 'text', text: `\n\n${md}\n` });
        }
        if (newParts.length === 0) return prev;
        return prev.map((m, i) =>
          i === prev.length - 1 ? { ...m, parts: [...m.parts, ...newParts] } : m,
        );
      });
    };

    // Back-compat alias for the existing handler code below.
    const upsert = upsertText;

    try {
      // Track the id of the tool call that's currently streaming so onToolCall
      // can mark it `done` at the end.
      let currentToolCallId: string | null = null;
      // Compile history into the OpenAI tool-use wire shape so prior
      // query_systems results are visible to the LLM on follow-up turns
      // (see compileWireHistory in chat-parts/types.ts). Without this the
      // model only sees the assistant's prose summary and ends up
      // fabricating chart data on "now plot that".
      const { wire: wireMessages } = compileWireHistory(allMessages);
      await streamChat({
        messages: wireMessages,
        model: selectedVariant.id,
        canvasContext,
        productId,
        userId: user?.id ?? null,
        organizationId: workspace?.organization_id ?? null,
        sessionId,
        workspacePreferences: workspacePreferences as unknown as Record<string, unknown>,
        memberPersona,
        parsedEntities,
        schemaRegistry,
        activeIntegrations: connectedIntegrations,
        attachments,
        onDelta: upsert,
        onToolCallStart: (id, name) => {
          currentToolCallId = id;
          // Surface the chip immediately in `pending` state. Target is derived
          // when the first arg fragment arrives (see onToolCallDelta).
          upsertTail({ id, name, status: 'pending', argsJson: '' });
        },
        onToolCallDelta: (id, argsFragment) => {
          setMessages((prev) => {
            const last = prev[prev.length - 1];
            if (last?.role !== 'assistant') return prev;
            const tail = last.parts[last.parts.length - 1];
            const prevArgs =
              tail?.type === 'tool_call' && tail.id === id ? tail.argsJson : '';
            const nextArgs = prevArgs + argsFragment;
            // Opportunistically parse the (possibly partial) JSON to pull a
            // target hint — e.g. args.system = "hubspot" → chip reads "HubSpot".
            let target: string | undefined;
            try {
              const parsed = JSON.parse(nextArgs);
              target = (parsed?.system ?? parsed?.target ?? parsed?.integration) as string | undefined;
            } catch { /* partial JSON, ignore */ }
            return prev.map((m, i) =>
              i === prev.length - 1
                ? {
                    ...m,
                    parts: upsertToolCall(m.parts, {
                      id,
                      argsJson: nextArgs,
                      status: 'running',
                      ...(target ? { target } : {}),
                    }),
                  }
                : m,
            );
          });
        },
        onToolCall: async (name, args, id) => {
          const chipId = id ?? currentToolCallId ?? `tc_${name}_${Date.now()}`;
          // Normalize any dataSourceNode `source` emitted by the AI:
          // - object-type names ("deals", "tickets") get mapped back to their parent system
          // - the resolved integration logo (if any) is stamped onto data.logo so the
          //   canvas renders the correct icon immediately and keeps it on round-trip.
          const normalizeDataSourceNodes = (nodes: any[]): any[] =>
            (nodes ?? []).map((n) => {
              if (n?.type !== 'dataSourceNode') return n;
              const rawSource = (n.data?.source as string | undefined) ?? '';
              const normalizedSource = normalizeNodeSource(rawSource);
              const logoUrl = getNodeLogo(normalizedSource || rawSource);
              return {
                ...n,
                data: {
                  ...n.data,
                  source: normalizedSource || rawSource,
                  ...(logoUrl ? { logo: logoUrl } : {}),
                },
              };
            });

          if (name === 'generate_flow' && args?.nodes && args?.edges) {
            const normalizedNodes = normalizeDataSourceNodes(args.nodes);
            onFlowGenerated(normalizedNodes, args.edges, args.agent_name, args.agent_description);
            if (!assistantText) {
              upsert("I've generated the workflow on the canvas. You can click on any node to configure it, or tell me what to change.");
            }
          }
          if (name === 'update_flow' && args) {
            // Merge updates into existing canvas
            const updatedNodes = [...(canvasNodes || [])];
            const updatedEdges = [...(canvasEdges || [])];

            // Remove nodes
            const removeIds = new Set((args.remove_node_ids || []) as string[]);
            const filteredNodes = updatedNodes.filter(n => !removeIds.has(n.id));
            const filteredEdges = updatedEdges.filter(e => !removeIds.has(e.source) && !removeIds.has(e.target));

            // Add new nodes (normalized so data-source icons survive)
            if (args.add_nodes) filteredNodes.push(...normalizeDataSourceNodes(args.add_nodes));
            // Add new edges
            if (args.add_edges) filteredEdges.push(...args.add_edges);

            // Update existing nodes
            if (args.update_nodes) {
              for (const update of args.update_nodes as any[]) {
                const idx = filteredNodes.findIndex(n => n.id === update.id);
                if (idx >= 0) {
                  const merged = {
                    ...filteredNodes[idx],
                    ...(update.position && { position: update.position }),
                    data: { ...filteredNodes[idx].data, ...update.data },
                  };
                  // Re-normalize if the updated node is a data source
                  if (merged.type === 'dataSourceNode') {
                    filteredNodes[idx] = normalizeDataSourceNodes([merged])[0];
                  } else {
                    filteredNodes[idx] = merged;
                  }
                }
              }
            }

            onFlowGenerated(filteredNodes, filteredEdges, args.agent_name, args.agent_description);
            if (!assistantText) {
              upsert("I've updated the workflow. Let me know if you'd like further changes.");
            }
          }
          if (name === 'clarify_context') {
            // Support both single-question (legacy) and batched questions
            if (args?.questions && Array.isArray(args.questions)) {
              setClarifications(args.questions.slice(0, 5));
            } else if (args?.question) {
              setClarifications([{ question: args.question, options: args.options }]);
            }
          }
          if (name === 'generate_document' && args?.content) {
            onDocumentGenerated?.(args.title || 'Document', args.content);
            if (!assistantText) {
              upsert(`I've generated "${args.title || 'the document'}" — you can see it in the preview panel.`);
            }
          }

          // ── query_systems ────────────────────────────────────────────────
          // Phase 4: tool dispatch moved to the server. The chip sticks in
          // 'running' until workspace-chat emits a `vee.tool_result` SSE
          // event, which onToolResult (below) consumes.
          if (name === 'query_systems') {
            // Intentionally no-op on the client side — the server handles it.
          }

          // ── schedule_agent ───────────────────────────────────────────────
          // Client-side tool. The model emits the full canvas + cron schedule
          // and we render a Confirm/Reject card. Confirm → create_star_definition
          // RPC + canvas_data update + enabled=true.
          if (name === 'schedule_agent' && args && typeof args === 'object') {
            const a = args as any;
            const nodes = Array.isArray(a.nodes) ? a.nodes : [];
            const edges = Array.isArray(a.edges) ? a.edges : [];
            if (a.agent_name && a.cron && nodes.length > 0) {
              setMessages((prev) => {
                const last = prev[prev.length - 1];
                const newPart: MessagePart = {
                  type: 'schedule_card',
                  id: chipId,
                  agentName: String(a.agent_name),
                  agentDescription: a.agent_description ? String(a.agent_description) : undefined,
                  cron: String(a.cron),
                  nodes,
                  edges,
                  deliveryChannels: Array.isArray(a.delivery_channels)
                    ? (a.delivery_channels as string[])
                    : undefined,
                  autonomyLevel: ['auto', 'notify', 'approve'].includes(a.autonomy_level)
                    ? (a.autonomy_level as 'auto' | 'notify' | 'approve')
                    : undefined,
                  status: 'pending',
                };
                if (last?.role === 'assistant') {
                  return prev.map((m, i) =>
                    i === prev.length - 1 ? { ...m, parts: [...m.parts, newPart] } : m,
                  );
                }
                return [...prev, { role: 'assistant', parts: [newPart] }];
              });
            }
          }

          // ── generate_chart ───────────────────────────────────────────────
          // Two paths:
          //   (a) `args.source.tool_call_id` provided → declarative
          //       aggregation. We look up the rows from the prior result_card
          //       in our message history and let aggregateRowsForChart
          //       compute the chart data deterministically. Model never
          //       passes numbers; this is the path that fixes the
          //       fabricated-chart bug.
          //   (b) `args.data` provided (legacy / ad-hoc) → use the data the
          //       model passed. Still supported for charts that aren't
          //       derived from a tool result.
          if (name === 'generate_chart' && args && typeof args === 'object') {
            const a = args as Record<string, unknown>;
            const kindRaw = String(a.kind ?? 'bar').toLowerCase();
            const validKind = (
              ['bar', 'hbar', 'donut', 'stacked_bar'] as const
            ).includes(kindRaw as any)
              ? (kindRaw as 'bar' | 'hbar' | 'donut' | 'stacked_bar')
              : 'bar';
            const valueFormat = (
              ['currency', 'percent', 'number'] as const
            ).includes(a.valueFormat as any)
              ? (a.valueFormat as 'currency' | 'percent' | 'number')
              : undefined;
            const title = String(a.title ?? 'Chart');
            const userSubtitle = typeof a.subtitle === 'string' ? a.subtitle : undefined;

            const sourceArg = a.source && typeof a.source === 'object'
              ? (a.source as Record<string, unknown>)
              : null;

            setMessages((prev) => {
              // Resolve chart data either from the source spec or from
              // ad-hoc model-provided `data`.
              let chartData: AggregatedChartPoint[] = [];
              let seriesKeys: string[] | undefined;
              let resolvedSubtitle = userSubtitle;
              let toolCallIdForGroup: string = chipId;

              if (sourceArg && typeof sourceArg.tool_call_id === 'string') {
                const sourceToolCallId = sourceArg.tool_call_id;
                // Walk prev (latest message state) for the result_card
                // matching the tool_call_id the model referenced.
                let foundRows: Array<Record<string, unknown>> | null = null;
                for (const m of prev) {
                  if (m.role !== 'assistant') continue;
                  for (const p of m.parts) {
                    if (p.type === 'result_card' && p.toolCallId === sourceToolCallId) {
                      foundRows = p.rows;
                      break;
                    }
                  }
                  if (foundRows) break;
                }
                if (foundRows) {
                  toolCallIdForGroup = sourceToolCallId;
                  const metric = (sourceArg.metric as Record<string, unknown> | undefined) ?? {};
                  const result = aggregateRowsForChart(foundRows, {
                    group_by: String(sourceArg.group_by ?? ''),
                    series_by: typeof sourceArg.series_by === 'string'
                      ? sourceArg.series_by
                      : undefined,
                    metric: {
                      field: String(metric.field ?? ''),
                      aggregate: (
                        ['sum', 'count', 'avg', 'min', 'max'] as const
                      ).includes(metric.aggregate as any)
                        ? (metric.aggregate as 'sum' | 'count' | 'avg' | 'min' | 'max')
                        : 'sum',
                    },
                    sort_by: (
                      ['label_asc', 'label_desc', 'value_asc', 'value_desc'] as const
                    ).includes(sourceArg.sort_by as any)
                      ? (sourceArg.sort_by as 'label_asc' | 'label_desc' | 'value_asc' | 'value_desc')
                      : undefined,
                  });
                  chartData = result.data;
                  seriesKeys = result.seriesKeys;
                  // Build a trustable subtitle that reports the actual
                  // total + row count — this is the line the model used
                  // to fabricate. Computing it here means it can never be
                  // wrong relative to the data.
                  //
                  // For currency charts we ALWAYS overwrite any model-
                  // supplied subtitle. The system prompt forbids the
                  // model from writing totals into the subtitle, but in
                  // practice it sometimes still emits e.g. "$353,028
                  // across 16 deals" — and that text then disagrees with
                  // the bars when the workspace currency isn't USD. So
                  // for the source-aggregation path we trust the
                  // server-side computed total + the workspace's actual
                  // currency, not whatever string the model chose. Non-
                  // currency formats keep the model's subtitle when set
                  // (no symbol-mismatch failure mode there).
                  const totalStr = formatTotalForSubtitle(
                    result.totalValue,
                    valueFormat,
                    workspacePreferences?.base_currency as string | undefined,
                  );
                  const autoSubtitle = `${result.rowCount} row${result.rowCount === 1 ? '' : 's'} · ${totalStr} total`;
                  if (valueFormat === 'currency' || !resolvedSubtitle) {
                    resolvedSubtitle = autoSubtitle;
                  }
                  if (result.warning) {
                    console.warn('[generate_chart] aggregation warning:', result.warning);
                  }
                } else {
                  console.warn(
                    '[generate_chart] source.tool_call_id did not match any result_card in history:',
                    sourceToolCallId,
                  );
                }
              }

              // Fallback: model-provided data path. Only use when source
              // didn't resolve, so we don't double-render.
              if (chartData.length === 0 && Array.isArray(a.data)) {
                chartData = (a.data as Array<Record<string, unknown>>)
                  .map((d) => ({
                    label: String(d?.label ?? ''),
                    value: Number(d?.value ?? 0),
                    ...(typeof d?.color === 'string' ? { color: d.color } : {}),
                  }))
                  .filter((d) => d.label && Number.isFinite(d.value as number)) as AggregatedChartPoint[];
              }

              if (chartData.length === 0) {
                // Nothing to chart — drop the call rather than render an
                // empty card. The model will see this as a failed tool call
                // and can recover (re-query, explain in text, etc.).
                return prev;
              }

              // For a single-series result the kind we land on is whatever
              // the model picked; for a multi-series result, force
              // 'stacked_bar' regardless so the layout matches.
              const finalKind: ChartCardPart['kind'] =
                seriesKeys && seriesKeys.length > 0 ? 'stacked_bar' : validKind;

              // Resolve workspace currency at chart-build time so the
              // ChartCard formatter uses the right ISO code for axes /
              // tooltips / legends. Falls back to undefined (== USD)
              // when the workspace hasn't set a base_currency yet.
              const workspaceCurrency = (workspacePreferences?.base_currency as string | undefined) || undefined;

              const newPart: MessagePart = {
                type: 'chart_card',
                id: chipId,
                toolCallId: toolCallIdForGroup,
                kind: finalKind,
                title,
                subtitle: resolvedSubtitle,
                data: chartData as ChartCardPart['data'],
                ...(seriesKeys && seriesKeys.length > 0 ? { seriesKeys } : {}),
                ...(valueFormat ? { valueFormat } : {}),
                ...(workspaceCurrency ? { currency: workspaceCurrency } : {}),
              };
              const last = prev[prev.length - 1];
              if (last?.role === 'assistant') {
                return prev.map((m, i) =>
                  i === prev.length - 1 ? { ...m, parts: [...m.parts, newPart] } : m,
                );
              }
              return [...prev, { role: 'assistant', parts: [newPart] }];
            });
          }

          // ── propose_update ──────────────────────────────────────────────
          // Produces a pending HitlCardPart that the user confirms / rejects
          // inline. The write only fires on Confirm (see handleHitlConfirm).
          if (name === 'propose_update' && args?.system && args?.action) {
            const system = String(args.system).toLowerCase() as HitlSystem;
            if (
              system === 'hubspot' ||
              system === 'productboard' ||
              system === 'linear' ||
              system === 'jira' ||
              system === 'canny'
            ) {
              const diffEntries = Array.isArray((args as any).diff)
                ? ((args as any).diff as Array<{ field: string; before?: unknown; after: unknown }>)
                : Object.entries((args as any).payload ?? {}).map(([field, after]) => ({
                    field,
                    after,
                  }));
              setMessages((prev) => {
                const last = prev[prev.length - 1];
                const newPart: MessagePart = {
                  type: 'hitl_card',
                  id: chipId,
                  system,
                  action: String(args.action),
                  payload: (args as any).payload ?? {},
                  diff: diffEntries,
                  summary: String((args as any).summary ?? `${args.action} in ${system}`),
                  status: 'pending',
                };
                if (last?.role === 'assistant') {
                  return prev.map((m, i) =>
                    i === prev.length - 1 ? { ...m, parts: [...m.parts, newPart] } : m,
                  );
                }
                return [...prev, { role: 'assistant', parts: [newPart] }];
              });
            }
          }

          // Mark the chip done after the tool's side-effects have been applied
          // so the user sees the spinner → check transition at the right
          // moment. query_systems is an exception — it is dispatched on the
          // server, so its chip waits in 'running' until onToolResult fires.
          if (name !== 'query_systems') {
            setToolStatus(chipId, 'done');
          }
        },
        // Server-side tool completion. Today only query_systems fires this.
        onToolResult: (id, toolName, toolArgs, result, errorMsg) => {
          if (errorMsg) {
            setToolStatus(id, 'error', errorMsg);
            setMessages((prev) => {
              const last = prev[prev.length - 1];
              if (last?.role !== 'assistant') return prev;
              return prev.map((m, i) =>
                i === prev.length - 1
                  ? { ...m, parts: appendText(m.parts, `\n\nQuery failed: ${errorMsg}`) }
                  : m,
              );
            });
            return;
          }
          setToolStatus(id, 'done');
          appendToolResult(id, toolName, toolArgs as Record<string, unknown> | undefined, result);
        },
        onDone: () => {
          setIsLoading(false);
          if (sessionId) {
            // Persist the assistant turn with its full multi-modal parts
            // array so reload restores tool calls / result tables / charts
            // instead of dropping everything but text.
            setMessages((prev) => {
              const last = prev[prev.length - 1];
              if (last?.role === 'assistant') {
                const flat = partsToText(last.parts).trim();
                if (flat || last.parts.length > 0) {
                  saveMessage(sessionId, 'assistant', flat || assistantText, null, last.parts)
                    .catch(handlePersistError('assistant'));
                }
              } else if (assistantText.trim()) {
                saveMessage(sessionId, 'assistant', assistantText)
                  .catch(handlePersistError('assistant'));
              }
              return prev;
            });
          }
        },
        onError: (err) => {
          toast({ title: 'AI Error', description: err, variant: 'destructive' });
          setIsLoading(false);
        },
      });
    } catch (err) {
      console.error('Chat error:', err);
      setIsLoading(false);
    }
  }, [messages, selectedVariant, onFlowGenerated, onDocumentGenerated, toast, canvasNodes, canvasEdges, schemaRegistry, connectedIntegrations, ensureSession, saveMessage, handlePersistError]);

  const handleFilesPicked = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const arr = Array.from(files);
    const validation = validateFiles(arr, pendingAttachments.length);
    if (!validation.ok) {
      toast({ title: 'Cannot attach files', description: validation.reason, variant: 'destructive' });
      return;
    }
    setPendingAttachments((prev) => [...prev, ...arr]);
  };

  const removePendingAttachment = (idx: number) => {
    setPendingAttachments((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    let processed: ProcessedAttachment[] | undefined;
    if (pendingAttachments.length > 0) {
      processed = await processAttachments(pendingAttachments);
      if (processed.length < pendingAttachments.length) {
        toast({
          title: 'Some files could not be read',
          description: 'They were skipped. Sending the rest.',
          variant: 'destructive',
        });
      }
    }
    setPendingAttachments([]);
    sendMessage(trimmed, processed);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // Update the status of a HitlCardPart anywhere in the messages list.
  const patchHitlPart = useCallback(
    (id: string, patch: Partial<Extract<MessagePart, { type: 'hitl_card' }>>) => {
      setMessages((prev) =>
        prev.map((m) => ({
          ...m,
          parts: m.parts.map((p) =>
            p.type === 'hitl_card' && p.id === id ? { ...p, ...patch } : p,
          ),
        })),
      );
    },
    [],
  );

  // Confirm a propose_update HITL card — POSTs to the matching write edge
  // function (hubspot-write / productboard-write / linear-write / jira-write
  // / canny-write) and updates the card's status in place.
  const WRITE_FN: Record<HitlSystem, string> = {
    hubspot: 'hubspot-write',
    productboard: 'productboard-write',
    linear: 'linear-write',
    jira: 'jira-write',
    canny: 'canny-write',
  };
  const handleHitlConfirm = useCallback(
    async (id: string, system: HitlSystem, payload: Record<string, unknown>) => {
      const fn = WRITE_FN[system];
      try {
        const { data, error } = await supabase.functions.invoke(fn, { body: payload });
        if (error) throw error;
        if ((data as any)?.error) throw new Error((data as any).error);
        patchHitlPart(id, { status: 'confirmed' });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        patchHitlPart(id, { status: 'error', error: msg });
        throw err; // so HitlCard shows its error state
      }
    },
    [patchHitlPart],
  );

  const handleHitlReject = useCallback(
    async (id: string, _reason?: string) => {
      patchHitlPart(id, { status: 'rejected' });
    },
    [patchHitlPart],
  );

  // ── Schedule card handlers ──────────────────────────────────────────────
  // Mutates a SchedulePart by id (patch in place without needing the index).
  const patchSchedulePart = useCallback(
    (id: string, patch: Partial<Extract<MessagePart, { type: 'schedule_card' }>>) => {
      setMessages((prev) =>
        prev.map((m) => ({
          ...m,
          parts: m.parts.map((p) =>
            p.type === 'schedule_card' && p.id === id ? { ...p, ...patch } : p,
          ),
        })),
      );
    },
    [],
  );

  const handleScheduleConfirm = useCallback(
    async (id: string) => {
      // Look up the part to read its payload.
      const msgsSnapshot = await new Promise<ChatMessage[]>((resolve) =>
        setMessages((prev) => {
          resolve(prev);
          return prev;
        }),
      );
      const part = msgsSnapshot
        .flatMap((m) => m.parts)
        .find((p) => p.type === 'schedule_card' && p.id === id) as
        | Extract<MessagePart, { type: 'schedule_card' }>
        | undefined;
      if (!part) return;
      if (!user?.id || !workspace?.organization_id) {
        patchSchedulePart(id, { status: 'error', error: 'Not signed in.' });
        return;
      }

      try {
        // RLS session context is required before the RPC can see the user.
        await ensureRLSContext(user.id);

        const { data, error } = await (supabase.rpc as any)('create_star_definition', {
          p_user_id: user.id,
          p_organization_id: workspace.organization_id,
          p_name: part.agentName,
          p_description: part.agentDescription ?? null,
          p_direction: 'cross_functional',
          p_trigger_type: 'schedule',
          p_trigger_config: { cron: part.cron },
          p_context_scope: [],
          p_action_chain: [],
          p_autonomy_level: part.autonomyLevel ?? 'approve',
          p_delivery_channels: part.deliveryChannels ?? [],
          p_product_id: productId ?? null,
        });
        if (error) throw error;
        const row = Array.isArray(data) ? data[0] : data;
        const newStarId = (row?.id as string | undefined) ?? null;

        // Persist the canvas layout on the created row. The scheduler only
        // needs trigger_config; canvas_data is what the executor will hydrate
        // when the cron fires.
        if (newStarId) {
          await (supabase as any)
            .from('star_definitions')
            .update({
              canvas_data: { nodes: part.nodes, edges: part.edges },
              enabled: true,
            })
            .eq('id', newStarId);
        }

        patchSchedulePart(id, {
          status: 'confirmed',
          starId: newStarId ?? undefined,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        patchSchedulePart(id, { status: 'error', error: msg });
      }
    },
    [user?.id, workspace?.organization_id, productId, patchSchedulePart],
  );

  const handleScheduleReject = useCallback(
    async (id: string) => {
      patchSchedulePart(id, { status: 'rejected' });
    },
    [patchSchedulePart],
  );

  // Handle batched clarification answer selection
  const handleClarificationAnswer = (index: number, answer: string) => {
    setClarificationAnswers(prev => ({ ...prev, [index]: answer }));
  };

  // Submit all clarification answers as a single composite message
  const handleSubmitClarifications = () => {
    const answers = clarifications.map((q, i) => {
      const answer = clarificationAnswers[i];
      if (!answer) return null;
      return `${q.question}\n→ ${answer}`;
    }).filter(Boolean);

    if (answers.length === 0) return;
    sendMessage(answers.join('\n\n'));
  };

  // Clarifications are optional — many questions are conditional ("If Slack…",
  // "If Email…") and don't apply to every choice. Allow submission as long as
  // at least one answer is provided.
  const anyClarificationAnswered = clarifications.length > 0 &&
    clarifications.some((_, i) => !!clarificationAnswers[i]);

  const hasAgentIdentity = !!agentName;

  // ── Render helper for assistant-message parts ───────────────────────────
  // Groups the parts list into "reasoning segments" (contiguous text +
  // tool_call + result_card runs) wrapped in a collapsible ReasoningBlock,
  // plus a trailing synthesis text block rendered below.
  //
  // Segment boundary = the last text part after all tool_calls are done. Any
  // text that *follows* the final result_card counts as synthesis and is
  // rendered inline (not inside the collapsible wrapper), matching the
  // multi-step agent demos.
  const renderSinglePart = (
    part: MessagePart,
    key: string,
    opts?: { synthesisStreaming?: boolean; resultBody?: React.ReactNode },
  ): React.ReactNode => {
    if (part.type === 'text') {
      if (!part.text) return null;
      // Final synthesis text gets the chunked word-group reveal so the
      // user sees the answer building in natural cadence; reasoning-block
      // text is rendered plain since it's already inside a collapsible.
      if (opts?.synthesisStreaming !== undefined) {
        return (
          <ChunkedMarkdown key={key} text={part.text} streaming={opts.synthesisStreaming} />
        );
      }
      return <ChatMarkdown key={key} text={part.text} />;
    }
    if (part.type === 'tool_call') {
      // suggest_chips has no client-side renderer yet — its only artifact in
      // the timeline is a chip whose accordion exposes the raw JSON args.
      // That's noise, not value, so we skip rendering it. Once we ship the
      // tappable suggestion-chip row above the composer this guard can come
      // out and that component can subscribe to the same tool_call part.
      if (part.name === 'suggest_chips') return null;
      return <ToolCallChip key={key} part={part} resultBody={opts?.resultBody} />;
    }
    if (part.type === 'result_card') {
      return (
        <ResultTableCard
          key={key}
          title={part.title}
          columns={part.columns}
          rows={part.rows}
        />
      );
    }
    if (part.type === 'hitl_card') {
      return (
        <HitlCard
          key={key}
          system={part.system}
          action={part.action}
          summary={part.summary}
          diff={part.diff}
          initialStatus={part.status}
          onConfirm={() => handleHitlConfirm(part.id, part.system, part.payload)}
          onReject={(reason) => handleHitlReject(part.id, reason)}
        />
      );
    }
    if (part.type === 'chart_card') {
      return (
        <ChartCard
          key={key}
          spec={{
            kind: part.kind,
            title: part.title,
            subtitle: part.subtitle,
            data: part.data,
            seriesKeys: part.seriesKeys,
            valueFormat: part.valueFormat,
            // currency lives on the chart_card part (set at dispatch time
            // from workspacePreferences.base_currency) so the formatter
            // renders in the workspace's ISO 4217 code.
            currency: part.currency,
          }}
        />
      );
    }
    if (part.type === 'entity_card') {
      return <EntityDetailCard key={key} system={part.system} row={part.row} />;
    }
    if (part.type === 'schedule_card') {
      return (
        <ScheduleCard
          key={key}
          part={part}
          onConfirm={() => handleScheduleConfirm(part.id)}
          onReject={() => handleScheduleReject(part.id)}
          onOpenStar={(starId) => navigate(`/star-registry?open=${starId}`)}
        />
      );
    }
    return null;
  };

  const renderAssistantParts = (parts: MessagePart[], stillLoading: boolean, startTime?: number): React.ReactNode => {
    // Build a map of tool_call.id → ordered child parts so each tool chip can
    // render its own result body inside its accordion. ONLY entity_card folds
    // into the chip — entity cards are small single-record embellishments
    // that read best next to the call. Both result_card (table) AND
    // chart_card (visualisation) are PRIMARY content the user asked for —
    // folding them into the chip accordion meant users had to click to see
    // the data they actually requested (QA: "the chart is hidden inside the
    // jumbotron"). They render inline like a synthesis section instead.
    const childrenByToolId = new Map<string, MessagePart[]>();
    const isFoldableChild = (p: MessagePart): p is
      Extract<MessagePart, { type: 'entity_card' }> =>
      p.type === 'entity_card';
    const isResultChild = (p: MessagePart): p is
      | Extract<MessagePart, { type: 'result_card' }>
      | Extract<MessagePart, { type: 'entity_card' }>
      | Extract<MessagePart, { type: 'chart_card' }> =>
      p.type === 'result_card' || p.type === 'entity_card' || p.type === 'chart_card';
    for (const p of parts) {
      if (!isFoldableChild(p)) continue;
      const tid = (p as { toolCallId?: string }).toolCallId;
      if (!tid) continue;
      const arr = childrenByToolId.get(tid) ?? [];
      arr.push(p);
      childrenByToolId.set(tid, arr);
    }

    // Filter out parts that have been adopted by a tool call.
    const visibleParts = parts.filter((p) => {
      if (!isResultChild(p)) return true;
      const tid = (p as { toolCallId?: string }).toolCallId;
      return !(tid && childrenByToolId.has(tid));
    });

    // Find the index of the LAST non-trivial tool part within the visible
    // stream — anything after that is treated as the final synthesis.
    // HitlCard and ScheduleCard stay outside the reasoning block since they
    // require user action.
    //
    // ONLY `tool_call` counts as a "tool part" for the boundary. result_card
    // (the table the user actually asked for) is data, not reasoning — it
    // must surface in the synthesis section so it stays visible when the
    // reasoning trail is collapsed. entity/chart cards fold into their
    // chip's accordion above and are filtered out via childrenByToolId.
    let lastToolIdx = -1;
    for (let i = visibleParts.length - 1; i >= 0; i--) {
      const p = visibleParts[i];
      if (p.type === 'tool_call') {
        lastToolIdx = i;
        break;
      }
    }

    const renderToolPart = (p: MessagePart, k: string): React.ReactNode => {
      if (p.type !== 'tool_call') return renderSinglePart(p, k);
      const kids = childrenByToolId.get(p.id);
      const resultBody = kids && kids.length > 0
        ? <div className="flex flex-col gap-2">{kids.map((kp, i) => renderSinglePart(kp, `${k}-r-${i}`))}</div>
        : undefined;
      return renderSinglePart(p, k, { resultBody });
    };

    // No tool activity yet → flat render with chunked synthesis when live.
    if (lastToolIdx === -1) {
      return visibleParts.map((p, i) =>
        renderSinglePart(p, `p-${i}`, { synthesisStreaming: stillLoading }),
      );
    }

    const reasoningParts = visibleParts.slice(0, lastToolIdx + 1);
    const synthesisParts = visibleParts.slice(lastToolIdx + 1);

    return (
      <>
        <ReasoningBlock
          parts={reasoningParts}
          renderPart={renderToolPart}
          stillLoading={stillLoading}
          startTime={startTime}
        />
        {synthesisParts.map((p, i) =>
          renderSinglePart(p, `syn-${i}`, { synthesisStreaming: stillLoading }),
        )}
      </>
    );
  };

  // Gutters around the chat card so its top + bottom margins match the
  // inset from the sidebar on the left — prevents the clumsy
  // sidebar-full-height / chat-short mismatch.
  // When `isFullscreen` is true (mobile, or user maximised on desktop) we
  // collapse all gutters and the rounded card chrome so the chat truly
  // covers the viewport edge-to-edge.
  const OUTER_GUTTER = isFullscreen ? 0 : 16;
  const LEFT_GUTTER = isFullscreen ? 0 : 50;
  // Right gutter mirrors the top/bottom OUTER_GUTTER so the floating chat
  // card has breathing room on every side (apart from the wider 50px
  // left inset that visually anchors it next to the sidebar). Without
  // this, the card's drop-shadow ran flush against the canvas pane and
  // the layout looked unbalanced.
  const RIGHT_GUTTER = isFullscreen ? 0 : OUTER_GUTTER;
  const swipeProgress = Math.min(swipeDx / Math.max(typeof window !== 'undefined' ? window.innerWidth : 1, 1), 1);
  return (
    <div
      className={`flex flex-col overflow-hidden border-0 ${isFullscreen ? '' : 'shadow-[0_20px_60px_rgba(50,48,82,0.18)]'}`}
      style={{
        marginLeft: LEFT_GUTTER,
        marginRight: RIGHT_GUTTER,
        marginTop: OUTER_GUTTER,
        marginBottom: OUTER_GUTTER,
        height: `calc(100% - ${OUTER_GUTTER * 2}px)`,
        borderRadius: isFullscreen ? 0 : 24,
        background: isFullscreen
          ? 'hsl(var(--background))'
          : 'linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.35) 100%)',
        backdropFilter: isFullscreen ? undefined : 'blur(18px) saturate(140%)',
        WebkitBackdropFilter: isFullscreen ? undefined : 'blur(18px) saturate(140%)',
        transform: swipingBack
          ? `translateX(${swipeDx}px) scale(${1 - swipeProgress * 0.06})`
          : undefined,
        transformOrigin: 'left center',
        transition: swipeStart.current?.active ? 'none' : 'transform 220ms cubic-bezier(0.22,1,0.36,1)',
        willChange: swipingBack ? 'transform' : undefined,
      }}
    >
      {/* Header — auto-hides on scroll-down, returns on scroll-up */}
      <div
        className="flex items-center justify-between px-3 shrink-0 overflow-hidden transition-all duration-200 ease-out"
        style={{
          maxHeight: headerVisible ? 52 : 0,
          opacity: headerVisible ? 1 : 0,
          paddingTop: headerVisible ? 10 : 0,
          paddingBottom: headerVisible ? 10 : 0,
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          {onBack && (
            <Button variant="ghost" size="sm" onClick={onBack} className="h-8 w-8 p-0 text-muted-foreground shrink-0 rounded-full">
              <ChevronLeft className="h-4 w-4" />
            </Button>
          )}
          {hasAgentIdentity ? (
            <div className="flex items-center gap-2 min-w-0">
              <img src={getIntegrationIcon('Vee')} alt="Vee" className="h-5 w-5 rounded-full shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{agentName}</p>
                {agentDescription && (
                  <p className="text-[10px] text-muted-foreground truncate">{agentDescription}</p>
                )}
              </div>
            </div>
          ) : (
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground truncate">
                {activeSessionTitle || 'Chat'}
              </p>
              {activeSession && (
                <p className="text-[10px] text-muted-foreground truncate">
                  Updated {formatDistanceToNow(new Date(activeSession.updated_at), { addSuffix: true })}
                </p>
              )}
            </div>
          )}
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          {/* Context-memory dial. Only renders once the conversation has any
              tool results to surface — keeps the header quiet on a fresh
              chat. The dial fills as the LLM-visible tool-result history
              grows toward MAX_TOOL_RESULTS_IN_HISTORY (10) and warms /
              goes hot at 70% / 90% so the user can plan around the limit
              before older queries drop off. */}
          {toolResultCount > 0 && (
            <ContextDial
              used={Math.min(toolResultCount, MAX_TOOL_RESULTS_IN_HISTORY)}
              total={MAX_TOOL_RESULTS_IN_HISTORY}
            />
          )}
          {currentSessionId && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleTogglePin}
                className="h-8 w-8 p-0 text-muted-foreground rounded-full hover:bg-muted/60"
                aria-label={isPinned ? 'Unpin chat' : 'Pin chat'}
                title={isPinned ? 'Unpin chat' : 'Pin chat'}
              >
                {isPinned ? (
                  <PinOff className="h-4 w-4" style={{ color: '#594CE8' }} />
                ) : (
                  <Pin className="h-4 w-4" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleShareChat}
                className="h-8 w-8 p-0 text-muted-foreground rounded-full hover:bg-muted/60"
                aria-label="Share chat"
                title="Share chat"
              >
                <Share2 className="h-4 w-4" />
              </Button>
              {/* 1px divider between chat-specific actions and the global
                  history/fullscreen group — visually separates "this chat"
                  vs "all chats" intent. */}
              <span aria-hidden className="mx-1 h-5 w-px bg-border/60" />
            </>
          )}
          <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 text-muted-foreground rounded-full hover:bg-muted/60"
                aria-label="Chat history"
                title="Chat history"
              >
                <History className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[88vw] sm:w-96 p-0 flex flex-col">
              <SheetHeader className="px-4 py-3 border-b">
                <SheetTitle className="text-base">Chats</SheetTitle>
              </SheetHeader>
              <div className="px-3 py-2 border-b">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={startNewChat}
                  className="w-full justify-start h-9 text-sm"
                >
                  <Plus className="h-4 w-4 mr-2" /> New chat
                </Button>
              </div>
              <div className="flex-1 overflow-y-auto py-1">
                {sessions.length === 0 ? (
                  <p className="px-4 py-6 text-sm text-muted-foreground text-center">
                    No previous chats yet.
                  </p>
                ) : (
                  sessions.map((s) => {
                    const isActive = s.id === currentSessionId;
                    return (
                      <button
                        key={s.id}
                        onClick={() => openSession(s.id)}
                        className={`w-full text-left px-4 py-2.5 hover:bg-muted/60 transition-colors ${
                          isActive ? 'bg-muted/80' : ''
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          {s.is_pinned && (
                            <Pin className="h-3 w-3 shrink-0" style={{ color: '#594CE8' }} />
                          )}
                          <p className="text-sm font-medium text-foreground truncate">{s.title}</p>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {formatDistanceToNow(new Date(s.updated_at), { addSuffix: true })}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            </SheetContent>
          </Sheet>
          {/* Question mode is permanently full-screen with no expand affordance —
              the toggle would only let the user back into a 35% panel that's
              wrong for a single-column chat. Agent mode keeps the toggle. */}
          {mode !== 'question' && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleFullscreen}
              className="h-8 w-8 p-0 text-muted-foreground rounded-full hover:bg-muted/60 shrink-0"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </Button>
          )}
        </div>
      </div>


      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 && (
          // Friendly intro — rendered as plain assistant text against the
          // canvas (no bubble), matching ChatGPT/Claude/Gemini style.
          <div className="group flex items-start gap-2.5 max-w-[85%]">
            <img
              src={getIntegrationIcon('Vee')}
              alt="Vee"
              className="h-6 w-6 rounded-full mt-1 shrink-0"
            />
            <div className="text-sm text-foreground leading-relaxed">
              <p className="mb-2">Hi there! I'm Vee. I'm ready to help you build or update your GTM agent workflows.</p>
              <p className="mb-2">
                Since we're just getting started, what's on your mind? You can give me a direct command (like <em>"When a HubSpot deal closes, notify Slack"</em>) or describe a more strategic goal (like <em>"I want to build an agent that monitors my Pipedrive deals and drafts personalized follow-up emails in SendGrid"</em>).
              </p>
              <p>How can I help you today?</p>
            </div>
          </div>
        )}
        {messages.map((msg, i) => {
          const flatText = partsToText(msg.parts);
          return msg.role === 'user' ? (
            // ── User row: bubble + avatar grouped, anchored right via ml-auto
            <div key={i} className="group flex items-start gap-2.5 ml-auto w-fit max-w-[85%]">
              <div className="flex flex-col gap-0.5 items-end">
                <div
                  className="rounded-[12px] px-4 py-2.5 text-sm text-corp-violet-white"
                  style={{ backgroundColor: '#323052' }}
                >
                  <p className="whitespace-pre-wrap text-corp-violet-white">{flatText}</p>
                </div>
                <div className="h-5 flex items-center px-1">
                  <CopyButton text={flatText} />
                </div>
              </div>
              {userAvatarUrl && (
                <img
                  src={userAvatarUrl}
                  alt="You"
                  className="h-6 w-6 rounded-full mt-1 shrink-0"
                />
              )}
            </div>
          ) : (
            // ── Assistant row: plain text against canvas (no bubble), à la
            // ChatGPT/Claude/Gemini. Avatar stays for identity.
            <div key={i} className="group flex items-start gap-2.5 max-w-full">
              <img
                src={getIntegrationIcon('Vee')}
                alt="Vee"
                className="h-6 w-6 rounded-full mt-1 shrink-0"
              />
              <div className="flex flex-col gap-1 min-w-0 flex-1">
                <div className="text-sm text-foreground leading-relaxed">
                  <div className="prose prose-sm max-w-none dark:prose-invert [&>p]:mb-1 [&>ul]:mb-1 flex flex-col gap-1.5">
                    {renderAssistantParts(msg.parts, isLoading && i === messages.length - 1, i === messages.length - 1 ? (loadingStartRef.current || undefined) : undefined)}
                  </div>
                </div>
                {/* Sources + Copy/Vote/Speak toolbar — only render when the
                    assistant turn has actually finished streaming, otherwise
                    the toolbar pops in mid-stream and looks twitchy. */}
                {!(isLoading && i === messages.length - 1) && (
                  <MessageActions
                    text={flatText}
                    parts={msg.parts}
                    messageKey={`${currentSessionId ?? 'session'}-${i}`}
                  />
                )}
              </div>
            </div>
          );
        })}
        {isLoading && messages[messages.length - 1]?.role !== 'assistant' && (
          <div className="flex items-start gap-2.5">
            <img src={getIntegrationIcon('Vee')} alt="Vee" className="h-6 w-6 rounded-full mt-1 shrink-0" />
            <div className="text-sm text-muted-foreground pt-1">
              <ThinkingIndicator active={isLoading} />
            </div>
          </div>
        )}
      </div>

      {/* Batched clarification panels — expandable cards with system-icon
          headers, modelled on the AVAILABLE DATA / FLOW pattern. */}
      {clarifications.length > 0 && (
        <div className="mx-3 mb-2 space-y-2">
          <p className="px-1 text-[11px] text-muted-foreground">
            Answer whichever apply — questions are optional.
          </p>
          {clarifications.map((cq, i) => (
            <ClarificationPanel
              key={i}
              question={cq.question}
              options={cq.options}
              value={clarificationAnswers[i] || ''}
              onChange={(v) => handleClarificationAnswer(i, v)}
              onSubmit={() => {
                if (anyClarificationAnswered) handleSubmitClarifications();
              }}
              defaultOpen={i === 0}
            />
          ))}
          <Button
            size="sm"
            onClick={handleSubmitClarifications}
            disabled={!anyClarificationAnswered}
            className="w-full text-xs"
          >
            Submit
          </Button>
        </div>
      )}

      {/* Input area. Question mode (ChatGPT-style centred chat) gets the
          margins requested in QA: composer indented 25% L/R with 40px bottom
          gap so the prompt box anchors well below the transcript and reads
          as a deliberate footer, not a flush-to-edge bar. Agent mode keeps
          the tight 12px gutters so the 35%-width chat panel doesn't crush
          the text input. */}
      <div className={mode === 'question' ? 'mx-[25%] mb-10 pt-1 shrink-0' : 'px-3 pb-3 pt-1 shrink-0'}>
        {memoryAtCap && (
          // Soft inline notice when the LLM-visible tool-result memory has
          // hit the MAX_TOOL_RESULTS_IN_HISTORY cap. The transcript still
          // shows everything; this is purely about what the model sees on
          // the next turn. Keeping it text-only (no dismiss) so the user
          // doesn't accidentally hide the warning while it's still true.
          <div
            className="flex items-center gap-2 px-3 py-1.5 mb-2 rounded-ds-12 border text-[11px]"
            style={{
              background: 'rgba(217,119,6,0.06)',
              borderColor: 'rgba(217,119,6,0.25)',
              color: '#86510a',
            }}
          >
            <span className="font-semibold">Memory full</span>
            <span className="text-muted-foreground">
              · the next data query will drop the oldest of the {MAX_TOOL_RESULTS_IN_HISTORY} retained
              results from the model’s view. Re-ask if you need the original context back.
            </span>
          </div>
        )}
        {pendingAttachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2 px-1">
            {pendingAttachments.map((f, i) => (
              <div
                key={`${f.name}-${i}`}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-muted border border-border text-xs text-foreground max-w-[220px]"
              >
                <Paperclip className="h-3 w-3 text-muted-foreground shrink-0" />
                <span className="truncate" title={f.name}>{f.name}</span>
                <span className="text-muted-foreground shrink-0">{formatBytes(f.size)}</span>
                <button
                  type="button"
                  onClick={() => removePendingAttachment(i)}
                  className="ml-0.5 text-muted-foreground hover:text-foreground shrink-0"
                  aria-label={`Remove ${f.name}`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        <div
          className="relative flex items-end gap-2 px-2 py-1 transition-all border border-white/40 focus-within:border-white/60"
          style={{
            borderRadius: 28,
            background: 'linear-gradient(180deg, rgba(255,255,255,0.65) 0%, rgba(255,255,255,0.45) 100%)',
            backdropFilter: 'blur(14px) saturate(140%)',
            WebkitBackdropFilter: 'blur(14px) saturate(140%)',
            boxShadow: '0 18px 48px -12px rgba(50,48,82,0.28), 0 4px 12px rgba(50,48,82,0.10)',
          }}
        >
          {/* Plus button — single action: Add files or photos */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={ACCEPT_ATTRIBUTE}
            className="hidden"
            onChange={(e) => {
              handleFilesPicked(e.target.files);
              if (fileInputRef.current) fileInputRef.current.value = '';
            }}
          />
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 w-8 rounded-full p-0 text-muted-foreground hover:text-foreground shrink-0 mb-0.5">
                <Plus className="h-4 w-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" side="top" className="w-56 p-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2.5 w-full px-3 py-2 text-sm rounded-md hover:bg-muted transition-colors text-foreground"
              >
                <Paperclip className="h-4 w-4 text-muted-foreground" />
                Add files or photos
              </button>
            </PopoverContent>
          </Popover>

          {/* Text input — auto-expanding from a single line */}
          <div className="flex-1 flex items-center py-1.5 text-sm min-h-[28px] max-h-[160px]" style={{ lineHeight: '1.4' }}>
            <SemanticComposer
              ref={composerRef}
              value={input}
              onChange={setInput}
              onSubmit={handleSubmit}
              placeholder="Ask anything"
              rows={1}
              maxHeight={160}
              showPlanPreview={false}
              disabled={isLoading}
            />
          </div>

          {/* Settings drawer trigger — replaces footer model + apps row */}
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 rounded-full p-0 text-muted-foreground hover:text-foreground shrink-0 mb-0.5"
                title="Chat settings"
                aria-label="Chat settings"
              >
                <SettingsIcon className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="rounded-t-2xl max-h-[80vh]">
              <SheetHeader>
                <SheetTitle>Chat settings</SheetTitle>
              </SheetHeader>
              <div className="mt-4 space-y-5">
                {/* Model */}
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-2">Model</p>
                  <div className="flex items-center gap-2">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button className="flex items-center gap-2 text-sm text-foreground rounded-md px-2.5 py-2 border border-border hover:bg-muted/50">
                          <img src={getIntegrationIcon(selectedProvider.icon)} alt="" className="h-4 w-4" />
                          <span>{selectedProvider.label}</span>
                          <ChevronDown className="h-3 w-3" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="min-w-[160px]">
                        {PROVIDERS.map((p) => (
                          <DropdownMenuItem key={p.key} onClick={() => handleProviderSelect(p)} className="gap-2 text-sm">
                            <img src={getIntegrationIcon(p.icon)} alt="" className="h-4 w-4" />
                            {p.label}
                            {p.key === selectedProvider.key && <Check className="h-3 w-3 ml-auto text-primary" />}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button className="flex items-center gap-2 text-sm text-foreground rounded-md px-2.5 py-2 border border-border hover:bg-muted/50">
                          {selectedVariant.label}
                          <ChevronDown className="h-3 w-3" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="min-w-[140px]">
                        {selectedProvider.variants.map((v) => (
                          <DropdownMenuItem key={v.id} onClick={() => setSelectedVariant(v)} className="gap-2 text-sm">
                            {v.label}
                            {v.id === selectedVariant.id && <Check className="h-3 w-3 ml-auto text-primary" />}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>

                {/* Connected apps */}
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-2">Connected apps</p>
                  <button
                    onClick={() => navigate('/integrations')}
                    className="flex items-center justify-between w-full text-sm text-foreground rounded-md px-3 py-2.5 border border-border hover:bg-muted/50"
                  >
                    <span className="flex items-center gap-2">
                      <ConnectedAppsIcon />
                      {appsCount} {appsCount === 1 ? 'app' : 'apps'} connected
                    </span>
                    <ChevronDown className="h-3 w-3 -rotate-90" />
                  </button>
                </div>
              </div>
            </SheetContent>
          </Sheet>

          {/* Send button — glassmorphism on Violet Black */}
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={!input.trim() || isLoading}
            className="h-8 w-8 p-0 shrink-0 text-corp-violet-white border border-white/20 hover:opacity-90 disabled:opacity-30 mb-0.5"
            style={{
              borderRadius: 40,
              background: 'linear-gradient(180deg, #46446C 0%, #323052 100%)',
              boxShadow: '0 6px 16px rgba(50,48,82,0.30)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
            }}
          >
            <SendArrowIcon />
          </Button>
        </div>

      </div>

      <ShareChatDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        sessionId={currentSessionId}
        title={activeSessionTitle}
        toolsUsed={toolsUsedInChat}
      />
    </div>
  );
}
