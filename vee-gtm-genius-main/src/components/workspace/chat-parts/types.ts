// Message-part discriminated union for WorkspaceChat.
// Each assistant message is now a list of parts rather than a single string.
// Keeps the backward-compatible "content" string as `TextPart.text` so the
// rest of the app (markdown rendering, copy-to-clipboard) keeps working.

export type ToolCallStatus = 'pending' | 'running' | 'done' | 'rejected' | 'error';

/** Plain markdown text rendered as a ReactMarkdown bubble. */
export interface TextPart {
  type: 'text';
  text: string;
}

/** Inline pill showing a tool invocation as it executes. */
export interface ToolCallPart {
  type: 'tool_call';
  /** A stable id so we can update status without re-inserting the chip. */
  id: string;
  name: string;
  /** Human-friendly target (e.g. "HubSpot", "Linear", "Productboard"). */
  target?: string;
  /** Serialized JSON args as they stream in (may be partial until status === 'done'). */
  argsJson: string;
  status: ToolCallStatus;
  /** Optional result summary shown when expanded. */
  resultSummary?: string;
}

/** Structured tabular result (columns + rows) rendered as a ResultTableCard. */
export interface ResultCardPart {
  type: 'result_card';
  toolCallId: string;
  title: string;
  columns: string[];
  rows: Array<Record<string, unknown>>;
}

/** Inline Confirm / Reject card tied to a propose_update tool call. */
export interface HitlCardPart {
  type: 'hitl_card';
  /** Stable id, usually the tool call id, so render stays stable across
   *  re-renders and status transitions. */
  id: string;
  system: 'hubspot' | 'productboard' | 'linear' | 'jira' | 'canny';
  action: string;
  /** Raw payload the agent proposed — passed straight to the write edge
   *  function on Confirm. */
  payload: Record<string, unknown>;
  /** Proposed diff, rendered as a field/before/after list. */
  diff: Array<{ field: string; before?: unknown; after: unknown }>;
  summary: string;
  /** Lifecycle — updated when the user confirms/rejects. */
  status: 'pending' | 'confirmed' | 'rejected' | 'error';
  /** Error message if the write failed after confirm. */
  error?: string;
}

/** Chart visualisation rendered inline (bar / horizontal-bar / donut /
 *  stacked-bar). When `seriesKeys` is set, each data entry carries one
 *  numeric field per series key instead of a single `value`, and the
 *  chart renders as stacked bars (single bar per `label`, segmented by
 *  series). When omitted, the chart is single-series and each entry has
 *  a plain `value`. */
export interface ChartCardPart {
  type: 'chart_card';
  id: string;
  /** When present, this chart is grouped under the originating tool-call chip. */
  toolCallId?: string;
  kind: 'bar' | 'hbar' | 'donut' | 'stacked_bar';
  title: string;
  subtitle?: string;
  /** Single-series points have `{label, value}`. Stacked points have
   *  `{label, [seriesA]: number, [seriesB]: number, …}`. */
  data: Array<{ label: string; value?: number; color?: string; [series: string]: unknown }>;
  /** Distinct series names in render order, for stacked layouts. */
  seriesKeys?: string[];
  valueFormat?: 'currency' | 'percent' | 'number';
  /** ISO 4217 currency code (e.g. 'GBP', 'USD', 'EUR') used when
   *  valueFormat === 'currency'. Defaults to 'USD' when missing.
   *  Set from the workspace's base_currency preference at the dispatch
   *  site so charts always render in the org's actual currency. */
  currency?: string;
}

/** Rich single-row detail card auto-rendered when a query returns exactly
 *  one record and we can infer the source system. */
export interface EntityCardPart {
  type: 'entity_card';
  id: string;
  /** When present, this card is grouped under the originating tool-call chip. */
  toolCallId?: string;
  system: 'linear' | 'hubspot' | 'productboard' | 'jira' | 'canny';
  row: Record<string, unknown>;
}

/** Rich tappable choice panel rendered inline in the chat. Replaces the
 *  old text-list clarify_context flow with a visual single-tap surface.
 *
 *  Single-select panels: tapping an option instantly registers the choice,
 *  collapses the panel into a "resolved" state with an Undo affordance,
 *  and fires the chosen option's `prompt` (or its `label`) into the chat.
 *
 *  Multi-select panels: options act as toggles and a Confirm button
 *  animates in. Confirming sends a single composite message.
 *
 *  "Other" option: locks the panel into an "Awaiting input" state and
 *  the next text the user types into the floating pill becomes the
 *  custom answer for that panel. */
export interface ChoiceOption {
  /** Stable id for selection encoding (server uses this to disambiguate). */
  id: string;
  /** Bold primary label rendered on the option row. */
  label: string;
  /** Optional muted secondary line under the title. */
  subtitle?: string;
  /** Optional emoji or short string rendered as the leading icon glyph. */
  icon?: string;
  /** Optional integration / asset name resolvable via getIntegrationIcon. */
  iconAsset?: string;
  /** When tapped, fire this prompt into the chat. Defaults to the label. */
  prompt?: string;
  /** When true, this option triggers the Other / custom-input flow. */
  other?: boolean;
}

export interface ChoicePanelPart {
  type: 'choice_panel';
  id: string;
  /** Bold header at the top of the card (e.g. "Select target persona"). */
  title: string;
  /** Optional secondary line under the title. */
  subtitle?: string;
  /** When true the panel is multi-select and shows a Confirm button. */
  multiSelect?: boolean;
  options: ChoiceOption[];
  /** Lifecycle. `pending` = awaiting tap. `awaiting_input` = "Other" was
   *  picked and we're waiting for the next user message. `resolved` = a
   *  selection has been registered (single or multi). */
  status: 'pending' | 'awaiting_input' | 'resolved';
  /** Selected option ids (single-tap → length 1). */
  selectedIds?: string[];
  /** Final free-text capture when an "Other" option resolved into typing. */
  customAnswer?: string;
}

/** Confirm-to-deploy card for a scheduled agent proposed by the chat.
 *  Only fires the actual save when the user clicks Confirm. */
export interface SchedulePart {
  type: 'schedule_card';
  id: string;
  agentName: string;
  agentDescription?: string;
  cron: string;
  nodes: unknown[];
  edges: unknown[];
  deliveryChannels?: string[];
  autonomyLevel?: 'auto' | 'notify' | 'approve';
  status: 'pending' | 'confirmed' | 'rejected' | 'error';
  error?: string;
  /** The created star_id once confirmed — allows deep-linking into it. */
  starId?: string;
}

export type MessagePart =
  | TextPart
  | ToolCallPart
  | ResultCardPart
  | HitlCardPart
  | ChartCardPart
  | EntityCardPart
  | SchedulePart
  | ChoicePanelPart;

export interface ChatMessagePartsModel {
  role: 'user' | 'assistant';
  parts: MessagePart[];
}

/** Contextual chip rendered above the input pill. Tapping fires the
 *  `prompt` (or label) into the chat as a normal user turn. */
export interface ChatSuggestionChip {
  id: string;
  label: string;
  prompt?: string;
  icon?: string;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Concatenate all text parts — used for clipboard copy and backend payload. */
export function partsToText(parts: MessagePart[]): string {
  return parts
    .map((p) => {
      if (p.type === 'text') return p.text;
      if (p.type === 'tool_call') return '';
      if (p.type === 'result_card') return '';
      if (p.type === 'hitl_card') return p.summary ?? '';
      if (p.type === 'chart_card') return p.title ? `\n\n${p.title}\n` : '';
      if (p.type === 'entity_card') return '';
      if (p.type === 'schedule_card') return p.agentName ?? '';
      if (p.type === 'choice_panel') return p.title ?? '';
      return '';
    })
    .join('');
}

/** Produce a simple { role, content } shape for the backend.
 *  @deprecated Use {@link compileWireHistory} instead. This helper drops
 *  tool_call and result_card parts entirely, which means follow-up turns
 *  see only the assistant's prose summary — not the rows of data the
 *  agent actually fetched. The model then has to either re-query or
 *  fabricate. {@link compileWireHistory} preserves the OpenAI tool-use
 *  shape (assistant.tool_calls + tool.tool_call_id) across turns. */
export function partsToWireMessage(m: ChatMessagePartsModel): { role: string; content: string } {
  return { role: m.role, content: partsToText(m.parts) };
}

/** Wire shape sent to the workspace-chat edge function. Mirrors the
 *  OpenAI Chat Completions tool-use schema so the model receives the
 *  exact same conversation structure across turns that it sees within a
 *  single agent-loop iteration. The Gemini / OpenAI SDKs the edge
 *  function dispatches to consume this shape natively. */
export interface WireMessage {
  role: 'user' | 'assistant' | 'tool' | 'system';
  /** Required for user/system, optional for assistant (must be empty string
   *  when tool_calls are present), required for tool. */
  content: string;
  /** Present on assistant messages that invoke tools. */
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
  /** Present on tool messages — the id matches one of the tool_calls in the
   *  preceding assistant message. */
  tool_call_id?: string;
}

/** How many of the most recent tool results we keep in the wire history.
 *  10 covers the typical "ask, table, chart, refine, re-chart" loop with
 *  headroom; older results get dropped from the LLM's view but the user
 *  still sees them in the rendered transcript. The ContextDial in the
 *  header surfaces this fill level so the user can plan around it. */
export const MAX_TOOL_RESULTS_IN_HISTORY = 10;

/** Per-result content cap to bound token usage. Mirrors the same cap the
 *  edge function applies inside a single agent-loop iteration
 *  (workspace-chat/index.ts ~line 1821) so behaviour is symmetric. */
export const TOOL_RESULT_BYTES_CAP = 8000;

/** Compile a chat-message history into the OpenAI tool-use wire format.
 *
 *  This is the function that fixes the "agent forgets the data" bug. The
 *  prior helper (`partsToWireMessage`) flattened each assistant turn to
 *  just its prose synthesis, dropping `tool_call` and `result_card` parts
 *  entirely. So when a user said "now chart that data" on turn 2, the
 *  LLM never saw the rows on turn 1 — it had to invent. This compiler
 *  emits the same `assistant.tool_calls` + `tool.tool_call_id` pair the
 *  agent loop produces inside one turn, so the model sees:
 *
 *    user:      "deals closing in May"
 *    assistant: tool_calls=[{id:tc-1, name:query_systems, args:…}]
 *    tool:      tool_call_id=tc-1, content={columns,rows}  ← the rows
 *    assistant: "I found 22 deals…"
 *    user:      "now chart that"
 *
 *  Strategy: walk each assistant message's parts, group tool_calls with
 *  their matching result_card by id, emit them as a tool-use block, then
 *  append the prose text as a trailing assistant message.
 *
 *  Cap: only the most recent {@link MAX_TOOL_RESULTS_IN_HISTORY} tool
 *  results are kept. Older ones are silently dropped from the wire
 *  output (their result_card stays visible in the rendered transcript
 *  via the parts model — only the LLM's view is bounded).
 */
export function compileWireHistory(
  messages: ChatMessagePartsModel[],
  maxToolResults: number = MAX_TOOL_RESULTS_IN_HISTORY,
): { wire: WireMessage[]; toolCallsKept: number; toolCallsDropped: number } {
  // First pass: count tool_call parts so we know how many to drop.
  let totalToolCalls = 0;
  for (const m of messages) {
    if (m.role !== 'assistant') continue;
    for (const p of m.parts) if (p.type === 'tool_call') totalToolCalls++;
  }
  const toDrop = Math.max(0, totalToolCalls - maxToolResults);
  let dropped = 0;

  const wire: WireMessage[] = [];

  for (const m of messages) {
    if (m.role === 'user') {
      const content = partsToText(m.parts);
      if (content) wire.push({ role: 'user', content });
      continue;
    }

    // Assistant message: split parts into text + tool calls + their results.
    const textBuf: string[] = [];
    const toolCallsKept: ToolCallPart[] = [];
    const resultsByToolId = new Map<string, ResultCardPart>();

    for (const p of m.parts) {
      if (p.type === 'text') {
        if (p.text) textBuf.push(p.text);
        continue;
      }
      if (p.type === 'tool_call') {
        if (dropped < toDrop) {
          dropped++;
          continue; // drop this tool call from history
        }
        toolCallsKept.push(p);
        continue;
      }
      if (p.type === 'result_card' && p.toolCallId) {
        resultsByToolId.set(p.toolCallId, p);
      }
    }

    if (toolCallsKept.length > 0) {
      // OpenAI requires content to be a string when tool_calls are present
      // (empty string is allowed). Models reject `null` content.
      wire.push({
        role: 'assistant',
        content: '',
        tool_calls: toolCallsKept.map((tc) => ({
          id: tc.id,
          type: 'function',
          function: { name: tc.name, arguments: tc.argsJson || '{}' },
        })),
      });
      // Each tool_call MUST be followed by a matching tool message (in order)
      // before the next assistant message — OpenAI rejects mismatched pairs.
      for (const tc of toolCallsKept) {
        const rc = resultsByToolId.get(tc.id);
        const payload = rc
          ? JSON.stringify({ columns: rc.columns, rows: rc.rows, title: rc.title }).slice(0, TOOL_RESULT_BYTES_CAP)
          : '{}';
        wire.push({ role: 'tool', tool_call_id: tc.id, content: payload });
      }
    }

    const text = textBuf.join('').trim();
    if (text) {
      wire.push({ role: 'assistant', content: text });
    }
  }

  return {
    wire,
    toolCallsKept: totalToolCalls - dropped,
    toolCallsDropped: dropped,
  };
}

/** Append text to the last text part, or create a new text part if the last isn't text. */
export function appendText(parts: MessagePart[], text: string): MessagePart[] {
  const last = parts[parts.length - 1];
  if (last?.type === 'text') {
    return parts.map((p, i) =>
      i === parts.length - 1 ? { ...(p as TextPart), text: (p as TextPart).text + text } : p,
    );
  }
  return [...parts, { type: 'text', text }];
}

/** Upsert a tool-call part by id. */
export function upsertToolCall(
  parts: MessagePart[],
  patch: Partial<ToolCallPart> & { id: string; name?: string },
): MessagePart[] {
  const existingIdx = parts.findIndex((p) => p.type === 'tool_call' && p.id === patch.id);
  if (existingIdx === -1) {
    const fresh: ToolCallPart = {
      type: 'tool_call',
      id: patch.id,
      name: patch.name ?? '',
      target: patch.target,
      argsJson: patch.argsJson ?? '',
      status: patch.status ?? 'pending',
      resultSummary: patch.resultSummary,
    };
    return [...parts, fresh];
  }
  return parts.map((p, i) => {
    if (i !== existingIdx || p.type !== 'tool_call') return p;
    return { ...p, ...patch } as ToolCallPart;
  });
}
