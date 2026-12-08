import { useEffect, useRef } from 'react';
import { Copy, Trash2, Upload } from "@/components/icons/ds";
import { Clipboard, AlignHorizontalDistributeCenter, MousePointerSquareDashed, Keyboard, Ungroup } from "lucide-react";
import { VeeLayers } from '@/components/icons/VeeIcons';

export type ContextMenuVariant = 'node' | 'multi' | 'pane';

interface ContextMenuItem {
  label: string;
  icon: React.ReactNode;
  shortcut?: string;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}

interface CanvasContextMenuProps {
  position: { x: number; y: number };
  variant: ContextMenuVariant;
  selectedCount: number;
  /** Whether the right-clicked node is a routineNode */
  isRoutineNode?: boolean;
  onClose: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onSelectAll: () => void;
  onGroupIntoRoutine: () => void;
  onAddNode: () => void;
  onPublishRoutine?: () => void;
  onUngroupRoutine?: () => void;
  onShowKeyboardHelp?: () => void;
}

export function CanvasContextMenu({
  position,
  variant,
  selectedCount,
  isRoutineNode,
  onClose,
  onDuplicate,
  onDelete,
  onCopy,
  onPaste,
  onSelectAll,
  onGroupIntoRoutine,
  onAddNode,
  onPublishRoutine,
  onUngroupRoutine,
  onShowKeyboardHelp,
}: CanvasContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  // Click-outside to close
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as HTMLElement)) {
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

  const items: ContextMenuItem[] = [];

  if (variant === 'node') {
    if (isRoutineNode && onPublishRoutine) {
      items.push(
        { label: 'Publish to Library', icon: <Upload className="h-3.5 w-3.5" />, onClick: onPublishRoutine },
      );
    }
    if (isRoutineNode && onUngroupRoutine) {
      items.push(
        { label: 'Ungroup Routine', icon: <Ungroup className="h-3.5 w-3.5" />, onClick: onUngroupRoutine },
      );
    }
    items.push(
      { label: 'Duplicate', icon: <Copy className="h-3.5 w-3.5" />, shortcut: 'Ctrl+C/V', onClick: onDuplicate },
      { label: 'Copy', icon: <Clipboard className="h-3.5 w-3.5" />, shortcut: 'Ctrl+C', onClick: onCopy },
      { label: 'Delete', icon: <Trash2 className="h-3.5 w-3.5" />, shortcut: 'Del', onClick: onDelete, danger: true },
    );
  } else if (variant === 'multi') {
    items.push(
      { label: `Group into Routine (${selectedCount})`, icon: <VeeLayers className="h-3.5 w-3.5" />, shortcut: '\u2318G', onClick: onGroupIntoRoutine },
      { label: 'Duplicate All', icon: <Copy className="h-3.5 w-3.5" />, onClick: onDuplicate },
      { label: `Delete All (${selectedCount})`, icon: <Trash2 className="h-3.5 w-3.5" />, onClick: onDelete, danger: true },
    );
  } else {
    // pane
    items.push(
      { label: 'Add Node', icon: <AlignHorizontalDistributeCenter className="h-3.5 w-3.5" />, shortcut: '/', onClick: onAddNode },
      { label: 'Paste', icon: <Clipboard className="h-3.5 w-3.5" />, shortcut: 'Ctrl+V', onClick: onPaste },
      { label: 'Select All', icon: <MousePointerSquareDashed className="h-3.5 w-3.5" />, shortcut: 'Ctrl+A', onClick: onSelectAll },
    );
    if (onShowKeyboardHelp) {
      items.push(
        { label: 'Keyboard shortcuts', icon: <Keyboard className="h-3.5 w-3.5" />, shortcut: '?', onClick: onShowKeyboardHelp },
      );
    }
  }

  // Clamp position to viewport
  const left = Math.min(position.x, window.innerWidth - 220);
  const top = Math.min(position.y, window.innerHeight - (items.length * 40 + 16));

  return (
    <div
      ref={menuRef}
      className="fixed z-50 min-w-[200px] rounded-ds-12 border border-[#E1DBFF]/80 bg-white/90 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.12)] overflow-hidden py-1"
      style={{ left, top }}
    >
      {items.map((item, i) => (
        <button
          key={i}
          onClick={() => {
            item.onClick();
            onClose();
          }}
          disabled={item.disabled}
          className={`flex items-center gap-2.5 w-full px-3 py-2 text-left transition-colors ${
            item.danger
              ? 'text-[#c9201d] hover:bg-[#F5F3FF]'
              : 'text-[#46446C] hover:bg-[#F8F8FF]'
          } ${item.disabled ? 'opacity-30 cursor-not-allowed' : ''}`}
        >
          {item.icon}
          <span className="flex-1 text-xs font-medium">{item.label}</span>
          {item.shortcut && (
            <span className="text-[10px] text-[#C7C7DF] font-mono">{item.shortcut}</span>
          )}
        </button>
      ))}
    </div>
  );
}
