import React from 'react';
import type { PlanHints } from '@/lib/semanticParser';
import { getCatalogIcon, SEMANTIC_CATALOG } from '@/lib/semanticCatalog';
import { cn } from '@/lib/utils';

interface DetectedPlanPreviewProps {
  hints: PlanHints;
  darkMode?: boolean;
}

const ROLE_CONFIG: { key: keyof PlanHints; label: string; color: string; darkColor: string }[] = [
  { key: 'trigger', label: 'Trigger', color: 'text-[#594CE8]', darkColor: 'text-[#594CE8]' },
  { key: 'data', label: 'Data', color: 'text-[#0D4BA8]', darkColor: 'text-[#0D4BA8]' },
  { key: 'intelligence', label: 'Intelligence', color: 'text-[#594CE8]', darkColor: 'text-[#594CE8]' },
  { key: 'asset', label: 'Asset', color: 'text-[#52c49d]', darkColor: 'text-[#52c49d]' },
  { key: 'logic', label: 'Logic', color: 'text-[#594CE8]', darkColor: 'text-[#594CE8]' },
  { key: 'system_update', label: 'System Update', color: 'text-[#0D4BA8]', darkColor: 'text-[#0D4BA8]' },
  { key: 'delivery', label: 'Delivery', color: 'text-[#c9201d]', darkColor: 'text-[#c9201d]' },
];

export function DetectedPlanPreview({ hints, darkMode = false }: DetectedPlanPreviewProps) {
  const activeRoles = ROLE_CONFIG.filter(r => hints[r.key].length > 0);
  if (activeRoles.length === 0) return null;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 px-1 py-1.5 text-[11px]",
        darkMode ? "text-corp-violet-white/50" : "text-muted-foreground"
      )}
    >
      {activeRoles.map((role, idx) => (
        <React.Fragment key={role.key}>
          {idx > 0 && (
            <span className={darkMode ? "text-corp-violet-white/20" : "text-border"}>|</span>
          )}
          <span className="flex items-center gap-1">
            <span className={cn("font-medium", darkMode ? role.darkColor : role.color)}>
              {role.label}:
            </span>
            {hints[role.key].map((name, ni) => {
              const entry = SEMANTIC_CATALOG.find(e => e.canonicalLabel === name);
              const icon = entry ? getCatalogIcon(entry) : null;
              return (
                <span key={ni} className="inline-flex items-center gap-0.5">
                  {ni > 0 && <span>,</span>}
                  {icon && entry?.type === 'system' && (
                    <img src={icon} alt="" className="inline-block" style={{ width: 12, height: 12 }} />
                  )}
                  <span className={darkMode ? "text-corp-violet-white/70" : "text-foreground/70"}>{name}</span>
                </span>
              );
            })}
          </span>
        </React.Fragment>
      ))}
    </div>
  );
}
