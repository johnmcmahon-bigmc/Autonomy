/**
 * Shared modal chrome for Canvas node configuration dialogs.
 *
 * QA: every node modal must use the SAME header treatment and the SAME
 * "Available Data" sidebar as the Think node. These primitives exist so new
 * node types compose them instead of inventing a bespoke pattern each time.
 */
import { useState, type ReactNode } from 'react';
import { X, Database } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getNodeLogo } from '@/lib/integrationIcons';
import { AvailableDataPanel } from './SidebarDataTokens';

export type NodeModalVariable = { label: string; token: string; group?: string };

const LOGO_ALIASES: Record<string, string> = {
  'MRI Housing': 'MRI',
};

// ── Header ───────────────────────────────────────────────────────────────────

interface NodeModalHeaderProps {
  /** Display name used to resolve the product logo (connector / provider name). */
  logoKey?: string;
  /** Explicit logo URL, wins over logoKey. */
  logoUrl?: string;
  title: string;
  badge?: string;
  description?: string;
  onClose?: () => void;
  className?: string;
}

export function NodeModalHeader({
  logoKey,
  logoUrl,
  title,
  badge,
  description,
  onClose,
  className,
}: NodeModalHeaderProps) {
  const [failed, setFailed] = useState(false);
  const resolvedLogoKey = logoKey ? (LOGO_ALIASES[logoKey] ?? logoKey) : undefined;
  const resolved = logoUrl ?? (resolvedLogoKey ? getNodeLogo(resolvedLogoKey) : undefined);

  return (
    <div className={cn('relative shrink-0 border-b border-border/30 px-6 pt-5 pb-4', className)}>
      <div className="flex items-center gap-3.5">
        <div className="w-10 h-10 shrink-0 rounded-ds-12 bg-white border border-black/8 shadow-[0_2px_8px_rgba(0,0,0,0.08)] flex items-center justify-center p-1.5">
          {resolved && !failed ? (
            <img
              src={resolved}
              alt={title}
              className="w-full h-full object-contain"
              onError={() => setFailed(true)}
            />
          ) : (
            <Database className="w-5 h-5 text-[#594CE8]" />
          )}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-[15px] font-black text-foreground tracking-tight">{title}</p>
            {badge && (
              <span className="text-[10px] font-bold tracking-[0.12em] text-[#594CE8] bg-[#594CE8]/10 border border-[#594CE8]/25 rounded-full px-2 py-0.5 uppercase">
                {badge}
              </span>
            )}
          </div>
          {description && (
            <p className="mt-0.5 text-xs text-muted-foreground leading-snug">{description}</p>
          )}
        </div>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-full p-2 text-muted-foreground hover:bg-muted transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

// ── Section label (matches Think node meta labels) ───────────────────────────

export function NodeModalLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn('text-[10px] font-bold uppercase tracking-[0.14em] text-[#676597]', className)}>
      {children}
    </p>
  );
}

// ── Sidebar ──────────────────────────────────────────────────────────────────

interface NodeModalSidebarProps {
  /** Grouped upstream variables, same shape the Think node passes. */
  groupedVars: Record<string, NodeModalVariable[]>;
  onInsertVariable?: (variable: { token: string; label: string; group: string }) => void;
  /** Optional outputs this node makes available to later steps. */
  outputs?: { label: string; token: string }[];
  title?: string;
  emptyHint?: string;
  footerHint?: ReactNode;
  className?: string;
}

export function NodeModalSidebar({
  groupedVars,
  onInsertVariable,
  outputs,
  title = 'Available Data',
  emptyHint = 'No upstream data connected. Add a Data Source node upstream to see variables.',
  footerHint,
  className,
}: NodeModalSidebarProps) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const hasVars = Object.keys(groupedVars).length > 0;

  return (
    <div
      className={cn(
        'hidden min-w-0 w-full lg:flex flex-col gap-4 overflow-y-auto border-l border-border/30 bg-[#F8F8FF] px-5 py-5',
        className,
      )}
    >
      <div>
        <div className="flex items-center gap-1.5 mb-3">
          <Database className="w-3.5 h-3.5 text-[#594CE8]" />
          <NodeModalLabel>{title}</NodeModalLabel>
        </div>
        {hasVars ? (
          <AvailableDataPanel
            groupedVars={groupedVars}
            openGroups={openGroups}
            onToggleGroup={(group) => setOpenGroups((prev) => ({ ...prev, [group]: !prev[group] }))}
            onInsertVariable={onInsertVariable}
          />
        ) : (
          <p className="text-xs text-muted-foreground italic leading-snug">{emptyHint}</p>
        )}
      </div>

      {outputs && outputs.length > 0 && (
        <div>
          <NodeModalLabel className="mb-3">Outputs</NodeModalLabel>
          <div className="flex flex-col gap-2">
            {outputs.map((output) => (
              <div key={output.token} className="rounded-[12px] border border-[#E1DBFF] bg-white p-3">
                <p className="text-xs font-medium text-foreground leading-snug">{output.label}</p>
                <p className="mt-1 break-all font-mono text-[10px] text-[#676597]">{output.token}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {footerHint && (
        <p className="text-xs text-muted-foreground mt-auto pt-3 border-t border-border/30">{footerHint}</p>
      )}
    </div>
  );
}
