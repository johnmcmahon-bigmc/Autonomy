import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { HelpCircleViolet } from '@/components/icons/HelpCircleViolet';

/**
 * CanvasHeroOverlay — first-visit hero moment that overlays ambient hints
 * (right-click to add, drag to pan, scroll/pinch to zoom, `/` to quick-add)
 * directly on the live canvas. Non-blocking: pointer-events pass through to
 * the canvas everywhere except the dismiss panel and individual hint cards.
 *
 * Shown once per browser. Tracked under the same localStorage key as the
 * coachmark hint so the two never appear simultaneously.
 */

const STORAGE_KEY = 'vee.canvas.heroSeen';

interface CanvasHeroOverlayProps {
  onShowHelp: () => void;
  /** Force-show (e.g. from Help Panel "Replay tour"). When true, ignore localStorage. */
  forceVisible?: boolean;
  onDismiss?: () => void;
}

interface HintProps {
  className: string;
  badge: string;
  title: string;
  body: string;
  delay?: number;
}

function Hint({ className, badge, title, body, delay = 0 }: HintProps) {
  return (
    <div
      className={`absolute pointer-events-auto rounded-ds-12 border border-[#E1DBFF]/80 bg-white/92 backdrop-blur-2xl shadow-[0_12px_40px_rgba(89,76,232,0.18)] p-3 w-[220px] animate-in fade-in-0 slide-in-from-bottom-2 ${className}`}
      style={{ animationDelay: `${delay}ms`, animationFillMode: 'both' }}
    >
      <div className="inline-flex items-center justify-center min-w-[20px] h-[20px] bg-[#F5F3FF] border border-[#E1DBFF] text-[#46446C] text-[10px] font-mono px-1.5 rounded-md mb-1.5">
        {badge}
      </div>
      <p className="text-xs font-semibold text-[#1a1825] leading-tight">{title}</p>
      <p className="text-[11px] text-[#46446C] leading-snug mt-0.5">{body}</p>
    </div>
  );
}

export function CanvasHeroOverlay({ onShowHelp, forceVisible = false, onDismiss }: CanvasHeroOverlayProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (forceVisible) {
      setVisible(true);
      return;
    }
    try {
      if (typeof window === 'undefined') return;
      const seen = window.localStorage.getItem(STORAGE_KEY);
      if (!seen) {
        const t = setTimeout(() => setVisible(true), 400);
        return () => clearTimeout(t);
      }
    } catch {
      /* private mode — fail silent */
    }
  }, [forceVisible]);

  const dismiss = () => {
    setVisible(false);
    try {
      window.localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      /* noop */
    }
    onDismiss?.();
  };

  if (!visible) return null;

  return (
    <div
      className="absolute inset-0 z-30 pointer-events-none animate-in fade-in-0"
      aria-label="Canvas onboarding hints"
    >
      {/* Soft vignette so hints read clearly without blocking interaction */}
      <div className="absolute inset-0 bg-gradient-to-b from-white/20 via-transparent to-white/20" />

      {/* Ambient hint cards — positioned around the canvas */}
      <Hint
        className="top-6 left-1/2 -translate-x-1/2"
        badge="Right-click"
        title="Add nodes anywhere"
        body="Right-click empty canvas to open the add-node menu — or just double-click."
        delay={150}
      />
      <Hint
        className="top-1/2 left-20 -translate-y-1/2"
        badge="Drag"
        title="Pan the canvas"
        body="Right-click + drag, or middle-mouse drag, to move around."
        delay={300}
      />
      <Hint
        className="top-1/2 right-6 -translate-y-1/2"
        badge="Scroll"
        title="Zoom in & out"
        body="Pinch your trackpad or hold Ctrl/⌘ and scroll. Use the +/− toolbar too."
        delay={450}
      />
      <Hint
        className="bottom-24 left-1/2 -translate-x-1/2"
        badge="/"
        title="Quick-add a node"
        body="Press / anywhere on the canvas to open the quick-add menu."
        delay={600}
      />

      {/* Dismiss panel — bottom center */}
      <div
        className="absolute bottom-6 left-1/2 -translate-x-1/2 pointer-events-auto rounded-full border border-[#E1DBFF]/80 bg-white/95 backdrop-blur-2xl shadow-[0_16px_48px_rgba(89,76,232,0.22)] flex items-center gap-2 pl-4 pr-2 py-2 animate-in fade-in-0 slide-in-from-bottom-2"
        style={{ animationDelay: '750ms', animationFillMode: 'both' }}
      >
        <HelpCircleViolet width={18} height={18} />
        <p className="text-xs font-medium text-[#1a1825]">Welcome to your canvas</p>
        <button
          type="button"
          onClick={() => {
            dismiss();
            onShowHelp();
          }}
          className="h-8 px-3 rounded-full bg-[#594CE8] text-white text-[11px] font-semibold hover:bg-[#4a3fd1] transition-colors"
        >
          Show me everything
        </button>
        <button
          type="button"
          onClick={dismiss}
          className="h-8 px-3 rounded-full border border-[#E1DBFF] text-[#46446C] text-[11px] font-medium hover:bg-[#F5F3FF] transition-colors"
        >
          Got it
        </button>
        <button
          type="button"
          onClick={dismiss}
          className="h-8 w-8 rounded-full text-[#918EB1] hover:text-[#46446C] hover:bg-[#F5F3FF] transition-colors flex items-center justify-center"
          aria-label="Dismiss"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
