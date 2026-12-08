import { memo, type ReactNode } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  Compass, ClipboardList, Rocket,
  Reply, MessageCircle, LifeBuoy,
} from 'lucide-react';
import { MessageSquare } from '@/components/icons/ds';

/**
 * Conversation node family (PRD 5) — the synchronous, citizen-facing front of a
 * public-service routine. These primitives render the conversational "front
 * door" on the canvas and hand off to the asynchronous governed DAG at the
 * Procedure Invocation boundary. Visual/serialisation only in Phase 0; the
 * execution engine treats them as pass-through.
 *
 * Shared accent is the Public Sector conversation cyan (#0E7490). Escalation
 * carries an amber accent because it transfers responsibility for a live case.
 */

const CONVERSATION_ACCENT = '#0E7490'; // cyan-700 — citizen conversation
const ESCALATION_ACCENT = '#B45309'; // amber-700 — transfer of responsibility

interface ConversationNodeShellProps {
  selected?: boolean;
  accent: string;
  badge: string;
  icon: ReactNode;
  title: string;
  subtitle?: string;
  meta?: ReactNode;
  /** Render the input (left) target handle. Triggers omit it. */
  hasInput?: boolean;
  /** When set, adds a second amber "fallback / low-confidence" source handle. */
  hasFallback?: boolean;
  /** Dashed border signals the sync→async handoff boundary (Procedure Invocation). */
  dashed?: boolean;
}

function ConversationNodeShell({
  selected, accent, badge, icon, title, subtitle, meta,
  hasInput = true, hasFallback = false, dashed = false,
}: ConversationNodeShellProps) {
  return (
    <div
      className={`vee-glass-node p-4 min-w-[200px] max-w-[248px] transition-all
        ${selected ? 'ring-2 shadow-card' : ''}`}
      style={{
        borderColor: accent,
        borderStyle: dashed ? 'dashed' : undefined,
        ...(selected ? { ['--tw-ring-color' as string]: accent } : {}),
      }}
    >
      {hasInput && (
        <Handle type="target" position={Position.Left} style={{ backgroundColor: accent }} />
      )}

      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="min-w-0">
          <span
            className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em]"
            style={{ color: accent }}
          >
            {badge}
          </span>
          <p className="text-xs font-semibold text-foreground mt-1.5 truncate" title={title}>
            {title}
          </p>
        </div>
        <div className="vee-node-icon shrink-0" style={{ color: accent }}>
          {icon}
        </div>
      </div>

      {subtitle ? (
        <p className="text-[10px] text-muted-foreground leading-snug mb-1 line-clamp-2" title={subtitle}>
          {subtitle}
        </p>
      ) : (
        <p className="text-[10px] text-muted-foreground/60 italic mb-1">Not configured</p>
      )}

      {meta && <div className="flex flex-wrap items-center gap-1.5 mt-2">{meta}</div>}

      {/* Primary source (right). Fallback handle sits lower when present. */}
      <Handle
        id="out"
        type="source"
        position={Position.Right}
        style={{ top: hasFallback ? '38%' : '50%', backgroundColor: accent }}
      />
      {hasFallback && (
        <Handle
          id="fallback"
          type="source"
          position={Position.Right}
          style={{ top: '74%', backgroundColor: ESCALATION_ACCENT }}
          title="Low confidence / clarify / escalate"
        />
      )}
    </div>
  );
}

function Chip({ children, color = '#676597' }: { children: ReactNode; color?: string }) {
  return (
    <span
      className="text-[9px] font-medium rounded px-1.5 py-0.5"
      style={{ color, backgroundColor: `${color}14` }}
    >
      {children}
    </span>
  );
}

// ── 1. Conversation Trigger ──────────────────────────────────────────────────
export const ConversationTriggerNode = memo(function ConversationTriggerNode({ data, selected }: NodeProps) {
  const d = data as { label?: string; channel?: string; actor?: string };
  return (
    <ConversationNodeShell
      selected={selected}
      accent={CONVERSATION_ACCENT}
      badge="Conversation"
      icon={<MessageSquare className="h-4 w-4" />}
      title={d.label || 'Resident message'}
      subtitle={d.channel ? `Channel: ${d.channel}` : 'Citizen starts a conversation'}
      hasInput={false}
      meta={d.actor ? <Chip color={CONVERSATION_ACCENT}>{d.actor}</Chip> : undefined}
    />
  );
});

// ── 2. Intent Router ─────────────────────────────────────────────────────────
export const IntentRouterNode = memo(function IntentRouterNode({ data, selected }: NodeProps) {
  const d = data as { label?: string; serviceArea?: string; confidenceThreshold?: number; candidateProcedures?: string[] };
  const count = d.candidateProcedures?.length ?? 0;
  return (
    <ConversationNodeShell
      selected={selected}
      accent={CONVERSATION_ACCENT}
      badge="Intent Router"
      icon={<Compass className="h-4 w-4" />}
      title={d.label || 'Route conversation'}
      subtitle={d.serviceArea ? `${d.serviceArea} · retrieves candidate procedures` : 'Classify intent → candidate procedure'}
      hasFallback
      meta={
        <>
          {count > 0 && <Chip color={CONVERSATION_ACCENT}>{count} candidate{count === 1 ? '' : 's'}</Chip>}
          {typeof d.confidenceThreshold === 'number' && <Chip>≥ {d.confidenceThreshold}</Chip>}
        </>
      }
    />
  );
});

// ── 3. Capture / Clarify ─────────────────────────────────────────────────────
export const CaptureClarifyNode = memo(function CaptureClarifyNode({ data, selected }: NodeProps) {
  const d = data as { label?: string; procedureName?: string; fields?: unknown[] };
  const n = d.fields?.length ?? 0;
  return (
    <ConversationNodeShell
      selected={selected}
      accent={CONVERSATION_ACCENT}
      badge="Capture / Clarify"
      icon={<ClipboardList className="h-4 w-4" />}
      title={d.label || 'Collect details'}
      subtitle={d.procedureName ? `for ${d.procedureName}` : 'Collect required information, consent & evidence'}
      meta={n > 0 ? <Chip color={CONVERSATION_ACCENT}>{n} field{n === 1 ? '' : 's'}</Chip> : undefined}
    />
  );
});

// ── 4. Procedure Invocation (sync → async boundary) ──────────────────────────
export const ProcedureInvocationNode = memo(function ProcedureInvocationNode({ data, selected }: NodeProps) {
  const d = data as { label?: string; procedureName?: string; procedureVersion?: string };
  return (
    <ConversationNodeShell
      selected={selected}
      accent={CONVERSATION_ACCENT}
      badge="Invoke procedure"
      icon={<Rocket className="h-4 w-4" />}
      title={d.label || 'Start governed procedure'}
      subtitle={d.procedureName ? `${d.procedureName}${d.procedureVersion ? ` ${d.procedureVersion}` : ''}` : 'Hand off to the governed DAG'}
      dashed
      meta={<Chip color={CONVERSATION_ACCENT}>async handoff</Chip>}
    />
  );
});

// ── 5. Conversation Handback ─────────────────────────────────────────────────
export const ConversationHandbackNode = memo(function ConversationHandbackNode({ data, selected }: NodeProps) {
  const d = data as { label?: string; handbackType?: string; recipient?: string };
  return (
    <ConversationNodeShell
      selected={selected}
      accent={CONVERSATION_ACCENT}
      badge="Handback"
      icon={<Reply className="h-4 w-4" />}
      title={d.label || 'Ask resident mid-flow'}
      subtitle={d.handbackType ? `${d.handbackType}${d.recipient ? ` · ${d.recipient}` : ''}` : 'Pause the DAG and ask for information'}
      hasFallback
    />
  );
});

// ── 6. Conversation Response ─────────────────────────────────────────────────
export const ConversationResponseNode = memo(function ConversationResponseNode({ data, selected }: NodeProps) {
  const d = data as { label?: string; tone?: string; grounded?: boolean };
  return (
    <ConversationNodeShell
      selected={selected}
      accent={CONVERSATION_ACCENT}
      badge="Response"
      icon={<MessageCircle className="h-4 w-4" />}
      title={d.label || 'Reply to resident'}
      subtitle={d.tone ? `Tone: ${d.tone}` : 'Grounded, plain-English answer'}
      meta={d.grounded ? <Chip color={CONVERSATION_ACCENT}>grounded</Chip> : undefined}
    />
  );
});

// ── 7. Conversation Escalation ───────────────────────────────────────────────
export const ConversationEscalationNode = memo(function ConversationEscalationNode({ data, selected }: NodeProps) {
  const d = data as { label?: string; destination?: string; slaTarget?: string };
  return (
    <ConversationNodeShell
      selected={selected}
      accent={ESCALATION_ACCENT}
      badge="Escalation"
      icon={<LifeBuoy className="h-4 w-4" />}
      title={d.label || 'Transfer to a human'}
      subtitle={d.destination ? `→ ${d.destination}` : 'Hand a live case to a human or specialist team'}
      meta={d.slaTarget ? <Chip color={ESCALATION_ACCENT}>SLA: {d.slaTarget}</Chip> : undefined}
    />
  );
});
