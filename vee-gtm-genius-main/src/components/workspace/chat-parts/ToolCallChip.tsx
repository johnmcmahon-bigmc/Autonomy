import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Check, X, AlertTriangle } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { cn } from '@/lib/utils';
import { getIntegrationIcon } from '@/lib/integrationIcons';
import type { ToolCallPart, ToolCallStatus } from './types';

const ACCENT = '#594CE8';

interface Props {
  part: ToolCallPart;
  /** Optional rendered result body — table, entity card, chart — folded
   *  into the same accordion as the args so the collapsed chip is the
   *  only thing on the timeline. */
  resultBody?: ReactNode;
}

// Friendly labels for the tools we ship today. Fall back to the raw name for
// anything unknown (e.g. future additions).
const TOOL_LABELS: Record<string, string> = {
  generate_flow: 'Generate workflow',
  update_flow: 'Update workflow',
  clarify_context: 'Ask clarification',
  generate_document: 'Generate document',
  generate_chart: 'Chart Requested',
  query_systems: 'Query data',
  query_knowledge: 'Look up context',
  propose_update: 'Propose update',
  schedule_agent: 'Schedule agent',
};

// Brand-cased display labels for the `target` hint on a chip. The model
// emits raw lowercase identifiers like "hubspot" / "productboard"; rendering
// those literally reads as a typo. Anything missing here falls through to a
// title-cased version of the raw value.
const TARGET_LABELS: Record<string, string> = {
  hubspot:         'HubSpot',
  hubspot_service: 'HubSpot Service',
  hubspot_sales:   'HubSpot Sales',
  hubspot_marketing: 'HubSpot Marketing',
  linear:          'Linear',
  productboard:    'Productboard',
  jira:            'Jira',
  canny:           'Canny',
  zendesk:         'Zendesk',
  intercom:        'Intercom',
  notion:          'Notion',
  slack:           'Slack',
  pipedrive:       'Pipedrive',
  salesforce:      'Salesforce',
};

function displayTarget(target: string | undefined): string | undefined {
  if (!target) return undefined;
  const key = target.toLowerCase();
  if (TARGET_LABELS[key]) return TARGET_LABELS[key];
  // Title-case fallback: "azure_devops" → "Azure Devops", "google_drive" → "Google Drive".
  return key
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

// Map a chip's `target` (a freeform hint from the tool args) to an integration
// logo, falling back to the Vee mark.
function targetIcon(target: string | undefined): string {
  if (!target) return getIntegrationIcon('Vee');
  const normalised = target.charAt(0).toUpperCase() + target.slice(1).toLowerCase();
  return getIntegrationIcon(normalised);
}

function StatusIcon({ status }: { status: ToolCallStatus }) {
  if (status === 'pending' || status === 'running') {
    return <Loader2 className="h-3 w-3 animate-spin" style={{ color: ACCENT }} />;
  }
  if (status === 'done') return <Check className="h-3 w-3 text-[#52c49d]" />;
  if (status === 'rejected') return <X className="h-3 w-3 text-muted-foreground" />;
  if (status === 'error') return <AlertTriangle className="h-3 w-3 text-[#594CE8]" />;
  return null;
}

export function ToolCallChip({ part, resultBody }: Props) {
  const [expanded, setExpanded] = useState(false);
  const label = TOOL_LABELS[part.name] ?? part.name;
  const pretty = (() => {
    try {
      return JSON.stringify(JSON.parse(part.argsJson), null, 2);
    } catch {
      return part.argsJson;
    }
  })();
  const hasArgs = part.argsJson.trim().length > 0;
  const hasResult = !!resultBody;
  const isExpandable = hasArgs || hasResult;

  const isActive = part.status === 'pending' || part.status === 'running';

  return (
    <div className="my-1 max-w-full">
      {/* Full-width row matching the Thinking accordion shape: 50px tall,
          12px corner radius, light-violet bg + border, chevron-left. The
          previous inline pill read as debug chrome next to the polished
          ReasoningBlock; the row treatment unifies the visual language. */}
      <button
        type="button"
        onClick={() => isExpandable && setExpanded((v) => !v)}
        className={cn(
          'group flex items-center gap-2 h-[50px] w-full px-4 rounded-ds-12 transition-colors',
          'bg-[#F5F3FF]/60 hover:bg-[#F5F3FF] border border-[#E1DBFF]/60',
          'text-[14px] font-medium leading-none',
          isExpandable ? 'cursor-pointer' : 'cursor-default',
        )}
      >
        {isExpandable ? (
          expanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          )
        ) : (
          // Spacer keeps the icon column aligned with expandable rows so a
          // mixed list of chips doesn't jump.
          <span className="w-3.5 h-3.5 shrink-0" />
        )}
        <img
          src={targetIcon(part.target)}
          alt=""
          className={cn(
            'h-4 w-4 rounded-ds-4 object-contain shrink-0',
            isActive && 'animate-[tool-breathe_1.6s_ease-in-out_infinite]',
          )}
        />
        <span className="text-foreground truncate text-left flex-1" style={{ color: '#46446C' }}>
          {label}
          {part.target && (
            <span className="text-muted-foreground font-normal ml-1.5">
              · {displayTarget(part.target)}
            </span>
          )}
        </span>
        <span className="shrink-0 inline-flex items-center"><StatusIcon status={part.status} /></span>
      </button>
      {expanded && (
        <div className="mt-1.5 ml-1 space-y-2">
          {/* Result body is the primary content of the accordion — that's
              what the user actually asked for. Raw JSON args (the debug
              payload like `{"system":"hubspot",...}`) reads as terminal
              output and crowds the surface, so when there *is* a result,
              args stay hidden behind a "View query" toggle. If the call
              has no result yet (still running, or args-only tool), we
              render the args inline because there'd be nothing else to
              show. */}
          {hasResult && <div className="max-w-full">{resultBody}</div>}
          {hasArgs && hasResult && <RawArgsToggle pretty={pretty} />}
          {hasArgs && !hasResult && (
            <pre
              className="text-[11px] leading-relaxed rounded-ds-8 px-3 py-2 overflow-x-auto max-w-[560px] whitespace-pre-wrap break-words"
              style={{
                backgroundColor: '#10141A',
                color: '#F5F3FF',
                fontFamily: 'Menlo, "Times New Roman", Arial, monospace',
                border: '1px solid rgba(255,255,255,0.06)',
              }}
            >
              {pretty}
            </pre>
          )}
        </div>
      )}
      {part.resultSummary && (
        <p className="mt-1 ml-2 text-[11px] text-muted-foreground">{part.resultSummary}</p>
      )}
    </div>
  );
}

/** Toggle-revealed raw JSON args. Hidden by default so the chip's primary
 *  content is the *result* of the call, not the dispatch payload. */
function RawArgsToggle({ pretty }: { pretty: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="text-[10px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
      >
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        {open ? 'Hide query' : 'View query'}
      </button>
      {open && (
        <pre
          className="text-[11px] leading-relaxed rounded-ds-8 px-3 py-2 overflow-x-auto max-w-[560px] whitespace-pre-wrap break-words"
          style={{
            backgroundColor: '#10141A',
            color: '#F5F3FF',
            fontFamily: 'Menlo, "Times New Roman", Arial, monospace',
            border: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          {pretty}
        </pre>
      )}
    </div>
  );
}
