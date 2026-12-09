import { useMemo, useState } from 'react';
import type { Edge, Node } from '@xyflow/react';
import { AvailableDataHeaderIcon, AvailableDataPanel } from './SidebarDataTokens';
import { connectorAncestorVariables } from './connectorModalUtils';

interface AncestorDataSidebarProps {
  node: Node | null;
  nodes?: Node[];
  edges?: Edge[];
  /** Called with the raw {{token}} when a variable is inserted. */
  onInsertToken?: (token: string) => void;
}

/**
 * Shared "Available data" sidebar panel. Any node modal that consumes upstream
 * output can drop this in so ancestor tokens are discoverable and insertable,
 * instead of static explanatory prose.
 */
export function AncestorDataSidebar({ node, nodes = [], edges = [], onInsertToken }: AncestorDataSidebarProps) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const grouped = useMemo(() => {
    const variables = connectorAncestorVariables(node, nodes, edges);
    return variables.reduce<Record<string, { label: string; token: string }[]>>((acc, variable) => {
      (acc[variable.group] ??= []).push({ label: variable.label, token: variable.token });
      return acc;
    }, {});
  }, [node, nodes, edges]);

  return (
    <div>
      <div className="flex items-center gap-1.5 mb-2">
        <AvailableDataHeaderIcon />
        <span className="text-[10px] font-black tracking-[0.12em] uppercase text-[#323052]">Available data</span>
      </div>
      <AvailableDataPanel
        groupedVars={grouped}
        openGroups={openGroups}
        onToggleGroup={(group) => setOpenGroups((prev) => ({ ...prev, [group]: !prev[group] }))}
        onInsertVariable={(variable) => onInsertToken?.(variable.token)}
      />
    </div>
  );
}
