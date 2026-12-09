import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { RouterIcon } from '../icons/FlowIcons';
import { ROUTE_COLORS, type AnyRouterBranch, type RouterBranch } from '@/types/routerNode';

function RouterNodeComponent({ data, selected }: NodeProps) {
  const d = data as {
    label?: string;
    // v2 structured branches
    branches?: AnyRouterBranch[];
    // v1 / shared derived field — kept in sync by the modal on every save
    routes?: string[];
    // legacy v1 fields (still present on nodes created before v2)
    condition?: string;
    ifLabel?: string;
    elseLabel?: string;
  };

  // Derive route labels from whichever data format is present
  const routes: string[] =
    d.branches && d.branches.length > 0
      ? d.branches.map(b => b.handleLabel)
      : d.routes && d.routes.length > 0
        ? d.routes
        : [d.ifLabel ?? 'Condition met', d.elseLabel ?? 'Otherwise'];

  // Summary preview line — v2 shows "N branches", v1 shows the condition snippet
  const preview: string | null =
    d.branches && d.branches.length > 0
      ? (() => {
          const named = d.branches.filter(b => !b.isOtherwise) as RouterBranch[];
          const totalConds = named.reduce((sum, b) => sum + b.conditions.length, 0);
          return `${named.length} branch${named.length !== 1 ? 'es' : ''} · ${totalConds} condition${totalConds !== 1 ? 's' : ''}`;
        })()
      : d.condition
        ? d.condition.trim().slice(0, 52) + (d.condition.trim().length > 52 ? '…' : '')
        : null;

  // Evenly distribute handles across 30%–80% of the node height
  const handlePositions = routes.map((_, i) => {
    if (routes.length === 1) return 50;
    const start = 30;
    const end = 80;
    return start + (i * (end - start)) / (routes.length - 1);
  });

  return (
    <div
      className={`vee-glass-node p-4 min-w-[180px] max-w-[240px] transition-all
        ${selected ? 'ring-2 ring-[#52c49d] shadow-card shadow-[#52c49d]/20' : ''}`}
    >
      {/* Single input handle */}
      <Handle
        type="target"
        position={Position.Left}
        style={{ backgroundColor: '#52c49d' }}
      />

      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="min-w-0">
          <span className="vee-glass-badge text-[9px] font-semibold uppercase tracking-[0.16em] text-[#52c49d]">
            Router
          </span>
          <p className="text-xs font-semibold text-foreground mt-1.5 truncate">
            {d.label || 'Router Logic'}
          </p>
        </div>
        <div className="vee-node-icon shrink-0">
          <RouterIcon className="h-4 w-4 text-[#52c49d]" />
        </div>
      </div>

      {/* Preview */}
      {preview ? (
        <p className="text-[10px] text-muted-foreground leading-relaxed mb-2 truncate" title={preview}>
          {preview}
        </p>
      ) : (
        <p className="text-[10px] text-muted-foreground/50 mb-2 italic">Click to configure…</p>
      )}

      {/* Route label list (left-aligned text with colour dots) */}
      <div className="flex flex-col gap-1">
        {routes.map((route, i) => (
          <div key={`label-${i}`} className="flex items-center gap-1.5 justify-end">
            <span
              className="text-[9px] font-semibold truncate max-w-[140px]"
              style={{ color: ROUTE_COLORS[i % ROUTE_COLORS.length] }}
            >
              {route}
            </span>
          </div>
        ))}
      </div>

      {/* Output handles — one per route, evenly distributed vertically */}
      {routes.map((route, i) => (
        <Handle
          key={`handle-${i}`}
          id={`route-${i}`}
          type="source"
          position={Position.Right}
          style={{
            top: `${handlePositions[i]}%`,
            background: ROUTE_COLORS[i % ROUTE_COLORS.length],
          }}
          title={route}
        />
      ))}
    </div>
  );
}

export const RouterNode = memo(RouterNodeComponent);
