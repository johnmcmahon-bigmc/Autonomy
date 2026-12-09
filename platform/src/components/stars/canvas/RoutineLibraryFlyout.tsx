/**
 * RoutineLibraryFlyout — glassmorphic flyout for browsing and adding
 * published routines from the shared library onto the canvas.
 */

import { useState, useMemo, useRef, useEffect } from 'react';
import { Search } from "@/components/icons/ds";
import { Loader2 } from "lucide-react";
import { VeeLayers } from '@/components/icons/VeeIcons';
import { useRoutines, type RoutineLibraryRow } from '@/hooks/useRoutines';
import type { RoutineData } from './routineUtils';

// ── Component ───────────────────────────────────────────────────────────────

interface RoutineLibraryFlyoutProps {
  anchorY: number;
  onSelect: (type: string, data: Record<string, unknown>) => void;
  onClose: () => void;
}

export function RoutineLibraryFlyout({ anchorY, onSelect, onClose }: RoutineLibraryFlyoutProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState('');
  const { routines, routinesLoading } = useRoutines();

  // Filter routines by search
  const filtered = useMemo(() => {
    if (!search.trim()) return routines;
    const lower = search.toLowerCase();
    return routines.filter(r =>
      r.name.toLowerCase().includes(lower) ||
      r.description.toLowerCase().includes(lower) ||
      r.category.toLowerCase().includes(lower) ||
      r.tags.some(t => t.toLowerCase().includes(lower))
    );
  }, [routines, search]);

  // Click-outside to close
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as HTMLElement)) {
        onClose();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [onClose]);

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSelectRoutine = (routine: RoutineLibraryRow) => {
    const rd = routine.routine_data as Record<string, unknown>;
    const routineNodeData: RoutineData = {
      label: routine.name,
      routineNodes: (rd.routineNodes as any[]) ?? [],
      routineEdges: (rd.routineEdges as any[]) ?? [],
      inputPorts: (rd.inputPorts as any[]) ?? [],
      outputPorts: (rd.outputPorts as any[]) ?? [],
      nodeCount: (rd.nodeCount as number) ?? 0,
      routineLibraryId: routine.id,
      pinnedVersion: routine.latest_version,
    };
    onSelect('routineNode', routineNodeData as unknown as Record<string, unknown>);
  };

  const clampedY = Math.max(0, Math.min(anchorY, window.innerHeight - 440));

  return (
    <div
      ref={panelRef}
      className="w-72 max-h-[420px] flex flex-col rounded-ds-16 border border-[#E1DBFF]/80 bg-white/90 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.12)] overflow-hidden"
      style={{ marginTop: clampedY }}
    >
      {/* Header */}
      <div className="px-3 pt-3 pb-2 border-b border-[#F5F3FF]">
        <div className="flex items-center gap-2 mb-2">
          <VeeLayers className="h-3.5 w-3.5 text-[#594CE8]" />
          <span className="text-xs font-bold text-[#46446C]">Routine Library</span>
          <span className="text-[10px] text-[#918EB1] ml-auto">
            {routines.length} routine{routines.length !== 1 ? 's' : ''}
          </span>
        </div>
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-[#C7C7DF]" />
          <input
            type="text"
            placeholder="Search routines..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#F8F8FF] border border-[#E1DBFF]/80 rounded-ds-8 pl-7 pr-3 py-1.5 text-xs text-[#323052] placeholder:text-[#C7C7DF] outline-none focus:border-[#C7C7DF] transition-colors"
            autoFocus
          />
        </div>
      </div>

      {/* Routine list */}
      <div className="flex-1 overflow-y-auto overscroll-contain p-1.5">
        {routinesLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-4 w-4 text-[#C7C7DF] animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-8">
            <VeeLayers className="h-5 w-5 text-[#E1DBFF] mx-auto mb-2" />
            <p className="text-xs text-[#918EB1]">
              {routines.length === 0 ? 'No routines published yet' : 'No matching routines'}
            </p>
            {routines.length === 0 && (
              <p className="text-[10px] text-[#C7C7DF] mt-1">
                Group nodes with Cmd+G, then right-click to publish
              </p>
            )}
          </div>
        ) : (
          filtered.map(routine => (
            <button
              key={routine.id}
              onClick={() => handleSelectRoutine(routine)}
              className="flex items-start gap-2.5 w-full px-2.5 py-2 rounded-ds-8 hover:bg-[#F8F8FF] transition-colors text-left group"
            >
              {/* Icon */}
              <div className="w-8 h-8 rounded-ds-8 bg-[#594CE8]/10 border border-[#594CE8]/20 flex items-center justify-center shrink-0 mt-0.5">
                <VeeLayers className="h-3.5 w-3.5 text-[#594CE8]" />
              </div>
              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-[#323052] truncate">{routine.name}</p>
                {routine.description && (
                  <p className="text-[10px] text-[#918EB1] truncate mt-0.5">{routine.description}</p>
                )}
                <div className="flex items-center gap-2 mt-1">
                  {/* Node count */}
                  <span className="text-[9px] text-[#918EB1]">
                    {(routine.routine_data as any)?.nodeCount ?? '?'} nodes
                  </span>
                  {/* Version */}
                  <span className="text-[9px] text-[#594CE8]">
                    v{routine.latest_version}
                  </span>
                  {/* Visibility badge */}
                  <span className={`text-[8px] font-semibold uppercase tracking-wider rounded-full px-1.5 py-0.5 ${
                    routine.visibility === 'public'
                      ? 'bg-[#52c49d] text-[#F8F8FF]'
                      : routine.visibility === 'team'
                        ? 'bg-[#594CE8] text-[#F8F8FF]'
                        : 'text-[#918EB1] bg-[#F8F8FF]'
                  }`}>
                    {routine.visibility}
                  </span>
                </div>
                {/* Tags */}
                {routine.tags.length > 0 && (
                  <div className="flex gap-1 mt-1 flex-wrap">
                    {routine.tags.slice(0, 3).map(tag => (
                      <span key={tag} className="text-[8px] text-[#918EB1] bg-[#F8F8FF] rounded px-1 py-0.5">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
