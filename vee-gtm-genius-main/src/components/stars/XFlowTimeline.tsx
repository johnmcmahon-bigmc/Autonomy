import { useState } from 'react';
import { XCircle, Clock, AlertCircle, ExternalLink, GitBranch, ChevronDown, ChevronRight } from "@/components/icons/ds";
import { Loader2, SkipForward } from "lucide-react";
import { motion, useReducedMotion } from 'framer-motion';
import { VeeCircleCheck } from '@/components/icons/VeeIcons';
import { cn } from '@/lib/utils';
import { useXFlow, type XFlowNode } from '@/hooks/useXFlow';
import { NODE_THOUGHT_CAPTIONS, TIMELINE_STAGGER } from './timeline-script';
import { AgentXFlowTimeline } from './AgentXFlowTimeline';

const nodeTypeLabels: Record<string, string> = {
  triggerNode: 'TRIGGER',
  dataSourceNode: 'DATA SOURCE',
  intelligenceNode: 'INTELLIGENCE',
  thinkNode: 'THINK',
  assetNode: 'ASSET',
  gatekeeperNode: 'GATEKEEPER',
  deliveryNode: 'DELIVERY',
  conditionsNode: 'CONDITION',
  routerNode: 'ROUTER',
  aggregatorNode: 'AGGREGATOR',
  loopNode: 'LOOP',
  delayNode: 'DELAY',
  dataFormatterNode: 'FORMATTER',
  systemUpdateNode: 'SYSTEM UPDATE',
  outcomeAgentNode: 'OUTCOME AGENT',
  endNode: 'END',
};

// Colours aligned with CATEGORY_META in nodeLibrary.ts
const nodeTypeColors: Record<string, string> = {
  triggerNode: '#594CE8',       // violet — triggers
  dataSourceNode: '#0D4BA8',    // blue — data
  intelligenceNode: '#594CE8',  // amber — think
  thinkNode: '#594CE8',         // amber — think
  assetNode: '#0D4BA8',         // sky — assets
  gatekeeperNode: '#594CE8',    // amber/orange — logic
  deliveryNode: '#594CE8',      // indigo — delivery
  conditionsNode: '#594CE8',    // amber/orange — logic
  routerNode: '#594CE8',        // amber/orange — logic
  aggregatorNode: '#594CE8',    // amber/orange — logic
  loopNode: '#594CE8',          // amber/orange — logic
  delayNode: '#594CE8',         // amber/orange — logic
  dataFormatterNode: '#594CE8', // amber/orange — logic
  systemUpdateNode: '#594CE8',  // violet — system updates
  outcomeAgentNode: '#0F766E',  // teal — bounded outcome agents
  endNode: '#c9201d',           // rose — end
};

// ── Types ─────────────────────────────────────────────────────────────────────

/** A branch section groups consecutive nodes that share the same branch handle */
interface BranchSection {
  branch: string;       // e.g. "true", "false", "route-0"
  label: string;        // e.g. "TRUE", "FALSE", "High-value deals"
  nodes: XFlowNode[];
  wasTaken: boolean;    // true if the condition/router node took this branch in this execution
}

/** Either a standalone node (no branch) or a branch section */
type TimelineEntry =
  | { type: 'node'; node: XFlowNode }
  | { type: 'branch'; section: BranchSection };

interface XFlowTimelineProps {
  executionId: string | null;
  onNodeClick: (node: XFlowNode) => void;
  /** Cinematic replay counter. Bump to re-trigger entrance + caption animation. */
  cinematicKey?: number;
}

// ── Main component ────────────────────────────────────────────────────────────

export function XFlowTimeline({ executionId, onNodeClick, cinematicKey = 0 }: XFlowTimelineProps) {
  const { data: nodes, isLoading, isError, error, refetch } = useXFlow(executionId);
  const reducedMotion = useReducedMotion();

  if (!executionId) {
    return (
      <div className="flex flex-col items-center justify-center h-40 gap-2 text-center px-6">
        <AlertCircle className="w-8 h-8 text-muted-foreground/40" />
        <p className="text-xs text-muted-foreground">Select an execution to view its XFlow.</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span className="text-xs">Loading XFlow…</span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex min-h-40 flex-col items-center justify-center gap-3 px-6 py-8 text-center" role="alert">
        <AlertCircle className="h-8 w-8 text-mt-critical" />
        <div>
          <p className="text-sm font-semibold text-mt-ink">Node progression could not be loaded</p>
          <p className="mt-1 max-w-md break-words text-xs leading-5 text-mt-ink-muted">
            {error instanceof Error ? error.message : 'The XFlow execution state request failed.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          className="min-h-11 rounded-ds-8 border border-mt-border bg-white px-4 text-xs font-semibold text-mt-accent-strong hover:bg-mt-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent"
        >
          Retry
        </button>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex min-h-40 flex-col items-center justify-center gap-3 px-6 py-8 text-center" role="alert">
        <AlertCircle className="h-8 w-8 text-mt-critical" />
        <div>
          <p className="text-sm font-semibold text-mt-ink">Node progression could not be loaded</p>
          <p className="mt-1 max-w-md break-words text-xs leading-5 text-mt-ink-muted">
            {error instanceof Error ? error.message : 'The XFlow execution state request failed.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          className="min-h-11 rounded-ds-8 border border-mt-border bg-white px-4 text-xs font-semibold text-mt-accent-strong hover:bg-mt-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mt-accent"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!nodes?.length) {
    return (
      <div className="flex flex-col items-center justify-center h-40 gap-2 text-center px-6">
        <AlertCircle className="w-8 h-8 text-muted-foreground/40" />
        <p className="text-xs text-muted-foreground">No node executions found for this run.</p>
      </div>
    );
  }

  // ── Group nodes into timeline entries (standalone nodes + branch sections) ──
  //
  // After a condition/router node, we collect ALL downstream nodes that belong
  // to that condition source (regardless of sort-order interleaving), group them
  // by branch, and render skipped branches first, taken branches second.
  const entries: TimelineEntry[] = [];
  const consumed = new Set<string>(); // nodes already placed inside a branch section

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (consumed.has(node.nodeId)) continue;

    const isConditionOrRouter = node.nodeType === 'conditionsNode' || node.nodeType === 'routerNode';

    if (isConditionOrRouter) {
      // Render the condition node itself as a standalone row
      entries.push({ type: 'node', node });

      // Collect ALL nodes from this condition source across all branches
      const condId = node.nodeId;
      const branchBuckets = new Map<string, { label: string; nodes: XFlowNode[] }>();

      for (let j = i + 1; j < nodes.length; j++) {
        const downstream = nodes[j];
        if (downstream.conditionSource !== condId) continue;
        consumed.add(downstream.nodeId);
        const branchKey = downstream.branch ?? '__unknown__';
        if (!branchBuckets.has(branchKey)) {
          branchBuckets.set(branchKey, {
            label: downstream.branchLabel ?? branchKey.toUpperCase(),
            nodes: [],
          });
        }
        branchBuckets.get(branchKey)!.nodes.push(downstream);
      }

      // Authoritative branch decision recorded by the condition/router node at run-time.
      // Falls back to "any child ran" if the condition hasn't decided yet (pending/running)
      // or for very old executions where the field wasn't written.
      const takenHandle =
        (node.outputSnapshot as { branch?: string } | null)?.branch ?? null;

      // Sort branch sections: skipped branches first, then taken branches
      const sections = Array.from(branchBuckets.entries()).map(([branch, bucket]) => {
        const wasTaken = takenHandle != null
          ? branch === takenHandle
          : bucket.nodes.some(n => n.status !== 'skipped' && n.status !== 'pending');
        return { branch, label: bucket.label, nodes: bucket.nodes, wasTaken } as BranchSection;
      });
      sections.sort((a, b) => {
        if (!a.wasTaken && b.wasTaken) return -1;
        if (a.wasTaken && !b.wasTaken) return 1;
        return 0;
      });

      for (const section of sections) {
        entries.push({ type: 'branch', section });
      }
    } else if (!node.branch) {
      // Regular non-branched node
      entries.push({ type: 'node', node });
    } else {
      // Branched node that wasn't consumed (edge case: orphaned branch node)
      entries.push({ type: 'node', node });
    }
  }

  return (
    <div key={cinematicKey} className="p-4 space-y-0">
      {entries.map((entry, idx) => {
        if (entry.type === 'node') {
          return (
            <NodeRow
              key={entry.node.nodeId}
              node={entry.node}
              executionId={executionId}
              isLast={idx === entries.length - 1}
              onNodeClick={onNodeClick}
              ordinal={idx}
              cinematic={cinematicKey > 0 && !reducedMotion}
            />
          );
        }
        return (
          <BranchSectionRow
            key={`branch-${entry.section.branch}-${idx}`}
            section={entry.section}
            executionId={executionId}
            isLast={idx === entries.length - 1}
            onNodeClick={onNodeClick}
            ordinal={idx}
            cinematic={cinematicKey > 0 && !reducedMotion}
          />
        );
      })}
    </div>
  );
}

// ── Branch section (collapsible) ──────────────────────────────────────────────

function BranchSectionRow({
  section,
  executionId,
  isLast,
  onNodeClick,
  ordinal = 0,
  cinematic = false,
}: {
  section: BranchSection;
  executionId: string | null;
  isLast: boolean;
  onNodeClick: (node: XFlowNode) => void;
  ordinal?: number;
  cinematic?: boolean;
}) {
  // Skipped branches start collapsed, taken branches start expanded
  const [expanded, setExpanded] = useState(section.wasTaken);
  const skippedCount = section.nodes.filter(n => n.status === 'skipped').length;
  const isTaken = section.wasTaken;

  return (
    <div className="mb-1">
      {/* Branch header — clickable to expand/collapse */}
      <button
        type="button"
        onClick={() => setExpanded(prev => !prev)}
        className={cn(
          'flex items-center gap-2 w-full rounded-ds-8 px-3 py-2 transition-colors',
          !section.wasTaken
            ? 'bg-[#F8F8FF] hover:bg-[#F5F3FF] border border-[#E1DBFF]/60'
            : 'bg-[#F5F3FF]/50 hover:bg-[#F5F3FF] border border-[#E1DBFF]/40',
        )}
      >
        {expanded ? (
          <ChevronDown className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/60 shrink-0" />
        )}
        <GitBranch className={cn(
          'w-3.5 h-3.5 shrink-0',
          isTaken ? 'text-[#52c49d]' : 'text-[#918EB1]',
        )} />
        <span className={cn(
          'text-[11px] font-bold tracking-wide uppercase',
          isTaken ? 'text-[#52c49d]' : 'text-[#676597]',
        )}>
          Branch: {section.label}
        </span>
        {!section.wasTaken && (
          <span className="text-[10px] font-medium text-[#918EB1] bg-[#E1DBFF]/60 rounded-full px-2 py-0.5 ml-1">
            Skipped
          </span>
        )}
        {!section.wasTaken && skippedCount > 0 && (
          <span className="text-[10px] text-[#918EB1] ml-auto">
            {skippedCount} node{skippedCount !== 1 ? 's' : ''} skipped
          </span>
        )}
      </button>

      {/* Expanded content — the branch's nodes */}
      {expanded && (
        <div className="ml-4 mt-0.5 pl-3 border-l-2 border-dashed border-[#E1DBFF]/80">
          {section.nodes.map((node, ni) => (
            <NodeRow
              key={node.nodeId}
              node={node}
              executionId={executionId}
              isLast={ni === section.nodes.length - 1}
              onNodeClick={onNodeClick}
              dimmed={!section.wasTaken}
              ordinal={ordinal + ni + 1}
              cinematic={cinematic}
            />
          ))}
        </div>
      )}

      {/* Vertical connector to next entry */}
      {!isLast && (
        <div className="flex justify-start pl-[23px]">
          <div className="w-px h-2 bg-border/60" />
        </div>
      )}
    </div>
  );
}

// ── Single node row ───────────────────────────────────────────────────────────

function NodeRow({
  node,
  executionId,
  isLast,
  onNodeClick,
  dimmed = false,
  ordinal = 0,
  cinematic = false,
}: {
  node: XFlowNode;
  executionId: string | null;
  isLast: boolean;
  onNodeClick: (node: XFlowNode) => void;
  dimmed?: boolean;
  ordinal?: number;
  cinematic?: boolean;
}) {
  const isSkipped = node.status === 'skipped' || dimmed;
  const isRunning = node.status === 'running' && !dimmed;
  const thoughtCaption = NODE_THOUGHT_CAPTIONS[node.nodeType];

  const motionInitial = cinematic ? { opacity: 0, x: -8 } : false;
  const motionAnimate = cinematic ? { opacity: 1, x: 0 } : { opacity: 1, x: 0 };
  const motionTransition = cinematic
    ? { duration: 0.32, delay: ordinal * TIMELINE_STAGGER, ease: [0.2, 0, 0, 1] as const }
    : { duration: 0 };

  return (
    <motion.div className="flex gap-3" initial={motionInitial} animate={motionAnimate} transition={motionTransition}>
      {/* Vertical line + status dot */}
      <div className="flex flex-col items-center pt-[11px] relative">
        {/* Halo pulse for currently-running node */}
        {isRunning && (
          <motion.span
            aria-hidden="true"
            className="absolute -top-[1px] left-1/2 -translate-x-1/2 w-4 h-4 rounded-full pointer-events-none"
            animate={{ boxShadow: ['0 0 0 0 rgba(89,76,232,0.55)', '0 0 0 12px rgba(89,76,232,0)'] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
            style={{ marginTop: 11 }}
          />
        )}
        <StatusDot status={dimmed ? 'skipped' : node.status} />
        {!isLast && (
          cinematic ? (
            <motion.div
              className="w-px flex-1 bg-border/60 mt-1 origin-top"
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ duration: 0.32, delay: ordinal * TIMELINE_STAGGER + 0.16, ease: [0.2, 0, 0, 1] }}
            />
          ) : (
            <div className="w-px flex-1 bg-border/60 mt-1" />
          )
        )}
      </div>

      {/* Node info */}
      <div className="min-w-0 flex-1">
        <div className="flex">
      <button
        type="button"
        onClick={() => onNodeClick(node)}
        className={cn(
          'flex-1 text-left rounded-ds-8 px-3 py-2 transition-colors min-w-0',
          isSkipped && 'opacity-45',
          node.status === 'failed' ? 'hover:bg-[#F5F3FF]/50 cursor-pointer' : 'hover:bg-accent/40 cursor-pointer',
        )}
      >
        <div className="flex items-center gap-2">
          <span className={cn(
            'text-xs font-semibold truncate',
            isSkipped ? 'text-muted-foreground line-through' : 'text-foreground',
          )}>
            {node.label}
          </span>
          {isSkipped && (
            <span className="text-[9px] font-normal text-muted-foreground/50 italic shrink-0">
              Did not execute
            </span>
          )}
          <span
            className="text-[8px] font-bold tracking-[0.1em] uppercase ml-auto shrink-0"
            style={{ color: isSkipped ? '#918EB1' : (nodeTypeColors[node.nodeType] ?? '#676597') }}
          >
            {nodeTypeLabels[node.nodeType] ?? node.nodeType}
          </span>
        </div>
        {node.status === 'failed' && node.errorMessage && (
          <p className="text-[10px] text-[#c9201d] mt-1 max-w-[300px] whitespace-pre-wrap leading-relaxed bg-[#F5F3FF] border border-[#E1DBFF] rounded px-2 py-1.5" title={node.errorMessage}>
            {node.errorMessage}
          </p>
        )}
        {node.status === 'awaiting_async' && node.outputSnapshot?.polling && (
          <p className="text-[10px] text-[#594CE8] mt-0.5 truncate max-w-[300px]">
            Polling HeyGen — attempt {String(node.outputSnapshot.attempt ?? '?')}/{String(node.outputSnapshot.max_attempts ?? '?')}
            {node.outputSnapshot.video_status ? ` · ${String(node.outputSnapshot.video_status)}` : ''}
          </p>
        )}
        {!isSkipped && node.status === 'completed' && node.outputSnapshot && (
          node.outputSnapshot.pageUrl ? (
            <a href={String(node.outputSnapshot.pageUrl)} target="_blank" rel="noopener noreferrer"
               onClick={e => e.stopPropagation()}
               className="text-[10px] text-primary hover:underline mt-0.5 truncate max-w-[300px] flex items-center gap-1">
              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
              {summariseOutput(node.outputSnapshot)}
            </a>
          ) : (
            <p className="text-[10px] text-muted-foreground mt-0.5 truncate max-w-[300px]">
              {summariseOutput(node.outputSnapshot)}
            </p>
          )
        )}
        {/* Cinematic thought caption — fades in beside node when replay is firing */}
        {cinematic && thoughtCaption && !isSkipped && (
          <motion.p
            className="text-[10px] italic text-[#594CE8]/80 mt-1 truncate max-w-[300px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.32, delay: ordinal * TIMELINE_STAGGER + 0.24, ease: [0.2, 0, 0, 1] }}
          >
            {thoughtCaption}
          </motion.p>
        )}
      </button>
        </div>

        {/* Outcome Agent audit sub-timeline — the governed action-by-action trail */}
        {node.nodeType === 'outcomeAgentNode' && executionId && !isSkipped && (
          <div className="mt-2">
            <AgentXFlowTimeline executionId={executionId} parentNodeId={node.nodeId} label={node.label} />
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ── Status dot icon ───────────────────────────────────────────────────────────

function StatusDot({ status }: { status: XFlowNode['status'] }) {
  switch (status) {
    case 'completed':
    case 'cached':
      return <VeeCircleCheck className="w-4 h-4 text-[#52c49d] shrink-0" />;
    case 'running':
      return <Loader2 className="w-4 h-4 text-[#0D4BA8] animate-spin shrink-0" />;
    case 'failed':
      return <XCircle className="w-4 h-4 text-[#c9201d] shrink-0" />;
    case 'awaiting_async':
      return <Clock className="w-4 h-4 text-[#0F766E] shrink-0" />;
    case 'skipped':
      return <SkipForward className="w-4 h-4 text-muted-foreground/40 shrink-0" />;
    default:
      return <div className="w-4 h-4 rounded-full border-2 border-muted-foreground/30 shrink-0" />;
  }
}

// ── Output summary helper ─────────────────────────────────────────────────────

function summariseOutput(output: Record<string, unknown>): string {
  if (output.content && typeof output.content === 'string') {
    return output.content.slice(0, 80) + (output.content.length > 80 ? '…' : '');
  }
  if (output.pageUrl) return `Page: ${output.pageUrl}`;
  if (output.assetUrl) return `Asset: ${output.assetUrl}`;
  if (output.count !== undefined) return `${output.count} records`;
  if (output.totalItems !== undefined) return `${output.totalItems} items processed`;
  return output.status as string ?? '';
}
