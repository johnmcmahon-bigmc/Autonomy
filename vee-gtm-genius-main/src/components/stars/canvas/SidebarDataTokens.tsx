/**
 * Shared sidebar components for Available Data sections across node modals.
 * Uses small colored circles instead of complex icons for a cleaner look.
 */
import { useState } from 'react';
import { ChevronDown, Check, BookOpen, Database } from "@/components/icons/ds";
import { cn } from '@/lib/utils';
import { getNodeLogo } from '@/lib/integrationIcons';
import type { CanvasVariable } from '@/lib/variableResolver';
import type { Segment, PillSegment } from '@/types/thinkNode';

// QA round 9 — shared header icons for the sidebar panels. The Available
// Data panel uses a database/stack; Available Assets uses an open book. Both
// render in the DS accent ink so the headers read as paired affordances.
export function AvailableDataHeaderIcon({ className }: { className?: string }) {
  return <Database className={cn('w-3.5 h-3.5 text-[#594CE8] shrink-0', className)} />;
}

export function AvailableAssetsHeaderIcon({ className }: { className?: string }) {
  return <BookOpen className={cn('w-3.5 h-3.5 text-[#594CE8] shrink-0', className)} />;
}

// ── Group color mapping ───────────────────────────────────────────────────────

const GROUP_COLORS: Record<string, string> = {
  Flow:            '#594CE8', // indigo
  Trigger:         '#594CE8', // amber
  Data:            '#52c49d', // emerald (fallback for data sources)
  'Think Outputs': '#594CE8', // orange
  Assets:          '#594CE8', // violet
};

/**
 * Raw node `source` keys (e.g. `mri_housing`) must never reach the UI.
 * Render friendly product names instead, preserving known acronyms.
 */
const GROUP_NAME_OVERRIDES: Record<string, string> = {
  mri_housing: 'MRI Housing',
  govuk_notify: 'GOV.UK Notify',
  govuk_pay: 'GOV.UK Pay',
  cx_feedback: 'CX Feedback',
  ms_teams: 'MS Teams',
  hubspot: 'HubSpot',
  linkedin: 'LinkedIn',
  powerpoint: 'PowerPoint',
  heygen: 'HeyGen',
  sendgrid: 'SendGrid',
  whatsapp: 'WhatsApp',
  elevenlabs: 'ElevenLabs',
};

export function formatGroupName(group: string): string {
  const suffixSplit = group.split(' · ');
  const base = suffixSplit[0];
  const key = base.trim().toLowerCase().replace(/[\s-]+/g, '_');
  const pretty =
    GROUP_NAME_OVERRIDES[key] ??
    base
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase())
      .trim();
  return [pretty, ...suffixSplit.slice(1)].join(' · ');
}

function getGroupColor(group: string): string {
  return GROUP_COLORS[group] ?? '#918EB1'; // slate fallback
}

/** Small colored dot used as group icon */
export function GroupDot({ group }: { group: string }) {
  const color = getGroupColor(group);
  return (
    <span
      className="w-2 h-2 rounded-full shrink-0 inline-block"
      style={{ backgroundColor: color }}
    />
  );
}

/** Group header icon: shows product logo if available, otherwise colored dot.
 *  Falls back to the dot on image load failure (e.g. ad blocker blocking a CDN)
 *  instead of showing a broken-image placeholder.
 */
export function GroupHeaderIcon({ group }: { group: string }) {
  const [failed, setFailed] = useState(false);
  const logoUrl = getNodeLogo(group);
  if (logoUrl && !failed) {
    return (
      <img
        src={logoUrl}
        alt={group}
        className="w-4 h-4 shrink-0 object-contain"
        onError={() => setFailed(true)}
      />
    );
  }
  return <GroupDot group={group} />;
}


interface SidebarTokenRowProps {
  group: string;
  label: string;
  token: string;
  onInsert?: (variable: { token: string; label: string; group: string }) => void;
}

export function SidebarTokenRow({ group, label, token, onInsert }: SidebarTokenRowProps) {
  const [inserted, setInserted] = useState(false);

  function handleClick() {
    if (onInsert) {
      onInsert({ token, label, group });
    } else {
      // Fallback: copy to clipboard
      navigator.clipboard?.writeText(token).catch(() => {});
    }
    setInserted(true);
    setTimeout(() => setInserted(false), 1500);
  }

  return (
    <div className="flex items-center justify-between py-2 pl-8 pr-3">
      <div className="flex items-center gap-2 min-w-0">
        <GroupDot group={group} />
        <span className="text-xs font-medium text-foreground leading-snug truncate">{label}</span>
      </div>
      <button
        type="button"
        title={`Insert ${label}`}
        onClick={handleClick}
        className="w-6 h-6 shrink-0 flex items-center justify-center rounded-full border border-[#E1DBFF] bg-white text-[#594CE8] hover:bg-[#594CE8] hover:text-white hover:border-[#594CE8] transition-colors"
      >
        {inserted
          ? <Check className="w-3 h-3 text-[#52c49d]" />
          : (
            // QA round 9 — the raw "+" glyph sits a hair high inside the
            // circle; a 2 px bottom-pad pushes the baseline onto the optical
            // centre across all type renderers.
            <span className="text-[13px] font-semibold leading-none pb-[2px]">+</span>
          )
        }
      </button>
    </div>
  );
}

// ── Grouped variable list with collapsible sections ───────────────────────────

interface AvailableDataPanelProps {
  groupedVars: Record<string, { label: string; token: string; group?: string }[]>;
  openGroups: Record<string, boolean>;
  onToggleGroup: (group: string) => void;
  onInsertVariable?: (variable: { token: string; label: string; group: string }) => void;
}

export function AvailableDataPanel({
  groupedVars,
  openGroups,
  onToggleGroup,
  onInsertVariable,
}: AvailableDataPanelProps) {
  if (Object.keys(groupedVars).length === 0) {
    return (
      <p className="text-[11px] text-muted-foreground italic leading-snug">
        No upstream data connected. Add a Data Source node upstream to see variables.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-[24px] bg-[#F5F3FF] p-3">
      {Object.entries(groupedVars).map(([group, vars]) => {
        const isOpen = openGroups[group] ?? false;
        return (
          <div
            key={group}
            className="rounded-[12px] bg-white border border-[#E1DBFF] overflow-hidden"
          >
            <button
              type="button"
              onClick={() => onToggleGroup(group)}
              className="flex items-center justify-between w-full py-2.5 px-3 hover:bg-[#F5F3FF]/60 transition-colors"
            >
              <div className="flex items-center gap-2">
                <GroupHeaderIcon group={group} />
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#323052]">{formatGroupName(group)}</p>
              </div>
              {/* QA round 9 — single chevron + rotate-180 for the open state
                  so open/closed share one glyph. Reads as a smooth toggle. */}
              <span className="w-6 h-6 shrink-0 flex items-center justify-center rounded-full border border-[#E1DBFF] bg-white text-[#594CE8]">
                <ChevronDown
                  className={cn(
                    'w-3 h-3 transition-transform duration-200',
                    isOpen && 'rotate-180',
                  )}
                />
              </span>
            </button>
            {isOpen && vars.length > 0 && (
              <div className="border-t border-[#E1DBFF]/60 divide-y divide-[#E1DBFF]/60">
                {vars.map(v => (
                  <SidebarTokenRow
                    key={v.token}
                    group={group}
                    label={v.label}
                    token={v.token}
                    onInsert={onInsertVariable}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Helper: build a PillSegment from a variable insert ────────────────────────

export function buildPillFromInsert(
  v: { token: string; label: string; group: string },
): PillSegment {
  const pillId = v.token.replace(/^\{\{/, '').replace(/\}\}$/, '');
  return {
    type: 'pill',
    variableId: pillId,
    label: v.label,
    sourceGroup: v.group,
    sourceIconKey: v.group,
    resolvedPath: v.token,
  };
}

/** Append a pill to an existing segment array, returns new array */
export function appendPillToSegments(
  segments: Segment[],
  v: { token: string; label: string; group: string },
): Segment[] {
  const pill = buildPillFromInsert(v);
  return [...segments, pill];
}
