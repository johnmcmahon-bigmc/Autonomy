import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { ChevronRight } from "@/components/icons/ds";
import { ArrowUpCircle } from "lucide-react";
import { VeeLayers } from '@/components/icons/VeeIcons';
import type { RoutineData } from '../routineUtils';

function RoutineNodeComponent({ data, selected }: NodeProps) {
  const routineData = data as unknown as RoutineData;
  const { label, inputPorts, outputPorts, nodeCount, pinnedVersion, routineLibraryId } = routineData;
  const latestVersion = (routineData as any).latestVersion as number | undefined;
  const hasUpdate = routineLibraryId && pinnedVersion != null && latestVersion != null && pinnedVersion < latestVersion;

  return (
    <div
      className={`rounded-ds-12 border-2 min-w-[180px] max-w-[240px] transition-all bg-white
        ${selected
          ? 'border-[#594CE8] shadow-[0_0_0_4px_rgba(89,76,232,0.18)]'
          : hasUpdate
            ? 'border-[#594CE8]/70 shadow-[0_0_0_2px_rgba(245,158,11,0.12)]'
            : 'border-[#594CE8]/50 shadow-[0_20px_50px_rgba(0,0,0,0.08)]'
        }`}
    >
      {/* Gradient accent bar */}
      <div className={`h-1.5 rounded-t-[10px] ${hasUpdate ? 'bg-gradient-to-r from-[#594CE8] via-[#594CE8] to-[#594CE8]' : 'bg-gradient-to-r from-[#594CE8] via-[#594CE8] to-[#0D4BA8]'}`} />

      {/* Update Available badge */}
      {hasUpdate && (
        <div className="mx-2 mt-1.5 flex items-center gap-1 rounded-md bg-[#F5F3FF] border border-[#E1DBFF] px-2 py-1">
          <ArrowUpCircle className="h-3 w-3 text-[#594CE8] shrink-0" />
          <span className="text-[9px] font-semibold text-[#594CE8]">Update Available</span>
          <span className="text-[9px] text-[#594CE8] ml-auto">v{latestVersion}</span>
        </div>
      )}

      {/* Header */}
      <div className="px-3 pt-2.5 pb-2">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-ds-8 bg-[#594CE8]/10 border border-[#594CE8]/20 flex items-center justify-center shrink-0">
            <VeeLayers className="h-3.5 w-3.5 text-[#594CE8]" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-[#323052] truncate leading-tight">{label || 'Routine'}</p>
            <p className="text-[10px] text-[#918EB1] leading-tight">
              {nodeCount} node{nodeCount !== 1 ? 's' : ''}
              {pinnedVersion != null && (
                <span className={`ml-1 ${hasUpdate ? 'text-[#594CE8]' : 'text-[#594CE8]'}`}>v{pinnedVersion}</span>
              )}
            </p>
          </div>
          <ChevronRight className="h-3.5 w-3.5 text-[#C7C7DF] shrink-0" />
        </div>
      </div>

      {/* Port indicators */}
      {(inputPorts.length > 0 || outputPorts.length > 0) && (
        <div className="px-3 pb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {inputPorts.map((_, i) => (
              <div key={`in-${i}`} className="w-1.5 h-1.5 rounded-full bg-[#594CE8]/40" />
            ))}
            {inputPorts.length > 0 && (
              <span className="text-[9px] text-[#918EB1] ml-0.5">{inputPorts.length} in</span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {outputPorts.length > 0 && (
              <span className="text-[9px] text-[#918EB1] mr-0.5">{outputPorts.length} out</span>
            )}
            {outputPorts.map((_, i) => (
              <div key={`out-${i}`} className="w-1.5 h-1.5 rounded-full bg-[#0D4BA8]/40" />
            ))}
          </div>
        </div>
      )}

      {/* Dynamic input handles */}
      {inputPorts.map((port, i) => (
        <Handle
          key={port.id}
          id={port.id}
          type="target"
          position={Position.Left}
          style={{
            top: `${30 + (i * 20)}%`,
            backgroundColor: '#594CE8',
          }}
        />
      ))}

      {/* Fallback single input handle if no ports */}
      {inputPorts.length === 0 && (
        <Handle
          type="target"
          position={Position.Left}
          style={{ backgroundColor: '#594CE8' }}
        />
      )}

      {/* Dynamic output handles */}
      {outputPorts.map((port, i) => (
        <Handle
          key={port.id}
          id={port.id}
          type="source"
          position={Position.Right}
          style={{
            top: `${30 + (i * 20)}%`,
            backgroundColor: '#0D4BA8',
          }}
        />
      ))}

      {/* Fallback single output handle if no ports */}
      {outputPorts.length === 0 && (
        <Handle
          type="source"
          position={Position.Right}
          style={{ backgroundColor: '#0D4BA8' }}
        />
      )}
    </div>
  );
}

export const RoutineNode = memo(RoutineNodeComponent);
