import { useState, useRef, useEffect, useCallback } from 'react';
import { Search, Flag } from "@/components/icons/ds";
import { VeeLayers } from '@/components/icons/VeeIcons';
import { cn } from '@/lib/utils';
import {
  TriggerIcon, DataIcon, IntelligenceIcon, AssetsIcon,
  LogicIcon, SystemUpdatesIcon, DeliveryIcon, PaymentIcon,
} from './icons/FlowIcons';
import { CATEGORY_META, type NodeCategory } from './nodeLibrary';
import { ToolbarFlyout } from './ToolbarFlyout';
import { RoutineLibraryFlyout } from './RoutineLibraryFlyout';
import { ConversationCategoryIcon } from './conversationIcons';
import { useWorkspaceMode } from '@/hooks/useWorkspaceMode';

// ── Category config ─────────────────────────────────────────────────────────

// The Conversation category is Public-Sector only, so it is inserted
// conditionally below rather than living in this base list.
const TOOLBAR_CATEGORIES: { id: NodeCategory; icon: React.ReactNode }[] = [
  { id: 'triggers',       icon: <TriggerIcon className="h-4 w-4" /> },
  { id: 'data',           icon: <DataIcon className="h-4 w-4" /> },
  { id: 'think',          icon: <IntelligenceIcon className="h-4 w-4" /> },
  { id: 'assets',         icon: <AssetsIcon className="h-4 w-4" /> },
  { id: 'logic',          icon: <LogicIcon className="h-4 w-4" /> },
  { id: 'system_updates', icon: <SystemUpdatesIcon className="h-4 w-4" /> },
  { id: 'delivery',       icon: <DeliveryIcon className="h-4 w-4" /> },
  { id: 'payment',        icon: <PaymentIcon className="h-4 w-4" /> },
  { id: 'end',            icon: <Flag className="h-4 w-4" /> },
];

// ── Component ───────────────────────────────────────────────────────────────

interface CanvasToolbarProps {
  onAddNode: (type: string, data: Record<string, unknown>) => void;
  onOpenFullModal: () => void;
}

export function CanvasToolbar({ onAddNode, onOpenFullModal }: CanvasToolbarProps) {
  const { isPublicSector } = useWorkspaceMode();
  // Surface the citizen-facing Conversation category only in Public Sector mode.
  const toolbarCategories = isPublicSector
    ? [
        TOOLBAR_CATEGORIES[0],
        { id: 'conversation' as NodeCategory, icon: <ConversationCategoryIcon className="h-4 w-4" /> },
        ...TOOLBAR_CATEGORIES.slice(1),
      ]
    : TOOLBAR_CATEGORIES;
  const [activeCategory, setActiveCategory] = useState<NodeCategory | null>(null);
  const [showRoutineLibrary, setShowRoutineLibrary] = useState(false);
  const [flyoutAnchorY, setFlyoutAnchorY] = useState(0);
  const [routineFlyoutAnchorY, setRoutineFlyoutAnchorY] = useState(0);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Map<NodeCategory, HTMLButtonElement>>(new Map());

  const handleCategoryHover = useCallback((category: NodeCategory, button: HTMLButtonElement) => {
    setShowRoutineLibrary(false);
    // Position flyout relative to toolbar container
    const toolbarRect = toolbarRef.current?.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    if (toolbarRect) {
      setFlyoutAnchorY(buttonRect.top - toolbarRect.top);
    }
    setActiveCategory(category);
  }, []);

  const handleRoutineLibraryClick = useCallback((button: HTMLButtonElement) => {
    setActiveCategory(null);
    if (showRoutineLibrary) {
      setShowRoutineLibrary(false);
      return;
    }
    const toolbarRect = toolbarRef.current?.getBoundingClientRect();
    const buttonRect = button.getBoundingClientRect();
    if (toolbarRect) {
      setRoutineFlyoutAnchorY(buttonRect.top - toolbarRect.top);
    }
    setShowRoutineLibrary(true);
  }, [showRoutineLibrary]);

  const handleCloseFlyout = useCallback(() => {
    setActiveCategory(null);
  }, []);

  const handleNodeSelect = useCallback((type: string, data: Record<string, unknown>) => {
    onAddNode(type, data);
    setActiveCategory(null);
  }, [onAddNode]);

  // Close flyout on Escape
  useEffect(() => {
    if (!activeCategory) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveCategory(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeCategory]);

    // Close flyout when mouse leaves the entire toolbar + flyout area
    const handleMouseLeave = useCallback(() => {
      // Small delay so moving between toolbar and flyout doesn't flicker
      const timeout = setTimeout(() => {
        setActiveCategory(null);
      }, 200);
      return timeout;
    }, []);

    const leaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const onAreaMouseEnter = useCallback(() => {
      if (leaveTimerRef.current) {
        clearTimeout(leaveTimerRef.current);
        leaveTimerRef.current = null;
      }
    }, []);

    const onAreaMouseLeave = useCallback(() => {
      leaveTimerRef.current = handleMouseLeave();
    }, [handleMouseLeave]);

    // Cleanup timer on unmount
    useEffect(() => {
      return () => {
        if (leaveTimerRef.current) clearTimeout(leaveTimerRef.current);
      };
    }, []);

    return (
    <div
      ref={toolbarRef}
      className="absolute left-3 top-1/2 -translate-y-1/2 z-30"
      onMouseEnter={onAreaMouseEnter}
      onMouseLeave={onAreaMouseLeave}
    >
      {/* Toolbar strip — fixed in place, never shifts */}
      <div className="flex flex-col items-center gap-1 rounded-ds-16 border border-[#E1DBFF]/80 bg-white/80 backdrop-blur-xl p-1.5 shadow-[0_8px_32px_rgba(0,0,0,0.08)]">
        {toolbarCategories.map(({ id, icon }) => {
          const meta = CATEGORY_META[id];
          const isActive = activeCategory === id;
          return (
            <button
              key={id}
              ref={(el) => { if (el) buttonRefs.current.set(id, el); }}
              onMouseEnter={(e) => handleCategoryHover(id, e.currentTarget)}
              title={meta.label}
              className={cn(
                'w-9 h-9 flex items-center justify-center rounded-ds-12 transition-all duration-150',
                isActive
                  ? 'bg-[#F5F3FF] shadow-[0_0_12px_rgba(89,76,232,0.15)]'
                  : 'text-[#918EB1] hover:text-[#676597] hover:bg-[#F8F8FF]'
              )}
            >
              <span style={isActive ? { color: meta.color } : undefined}>
                {icon}
              </span>
            </button>
          );
        })}

        {/* Divider */}
        <div className="w-5 h-px bg-[#E1DBFF] my-0.5" />

        {/* Routines Library */}
        <button
          onClick={(e) => handleRoutineLibraryClick(e.currentTarget)}
          title="Routine Library"
          className={cn(
            'w-9 h-9 flex items-center justify-center rounded-ds-12 transition-all duration-150',
            showRoutineLibrary
              ? 'bg-[#F5F3FF] text-[#594CE8] shadow-[0_0_12px_rgba(89,76,232,0.15)]'
              : 'text-[#918EB1] hover:text-[#676597] hover:bg-[#F8F8FF]'
          )}
        >
          <VeeLayers className="h-4 w-4" />
        </button>

        {/* Search — opens full modal */}
        <button
          onClick={onOpenFullModal}
          title="Search all nodes"
          className="w-9 h-9 flex items-center justify-center rounded-ds-12 text-[#918EB1] hover:text-[#676597] hover:bg-[#F8F8FF] transition-all duration-150"
        >
          <Search className="h-4 w-4" />
        </button>
      </div>

      {/* Category flyout popover — positioned absolutely so it doesn't shift the toolbar */}
      {activeCategory && (
        <div className="absolute left-full ml-2" style={{ top: 0 }}>
          <ToolbarFlyout
            category={activeCategory}
            anchorY={flyoutAnchorY}
            onSelect={handleNodeSelect}
            onClose={handleCloseFlyout}
          />
        </div>
      )}

      {/* Routine Library flyout — positioned absolutely */}
      {showRoutineLibrary && (
        <div className="absolute left-full ml-2" style={{ top: 0 }}>
          <RoutineLibraryFlyout
            anchorY={routineFlyoutAnchorY}
            onSelect={(type, data) => {
              onAddNode(type, data);
              setShowRoutineLibrary(false);
            }}
            onClose={() => setShowRoutineLibrary(false)}
          />
        </div>
      )}
    </div>
  );
}
