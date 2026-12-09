import type { ReactNode } from 'react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { X } from '@/components/icons/ds';
import { cn } from '@/lib/utils';

/**
 * Shared scaffolding for the conversation-node-family modals (PRD 6/7/8/10).
 * Mirrors the two-column layout used by GatekeeperNodeModal / SystemUpdate:
 * a main form on the left and a context sidebar on the right, with a branded
 * header squircle and a Cancel / Save footer.
 */

export const MetaLabel = ({ children }: { children: ReactNode }) => (
  <span className="text-[10px] font-black tracking-[0.15em] text-[#918EB1] uppercase select-none">
    {children}
  </span>
);

export function ModalCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-ds-12 border border-border/60 bg-white p-4 flex flex-col gap-2', className)}>
      {children}
    </div>
  );
}

export function SidebarNote({
  accent, title, children,
}: { accent: string; title: string; children: ReactNode }) {
  return (
    <div className="rounded-ds-12 border p-3" style={{ borderColor: `${accent}40`, backgroundColor: `${accent}0D` }}>
      <div className="flex items-center gap-1.5 mb-2">
        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: accent }} />
        <span className="text-[10px] font-black tracking-[0.12em] uppercase" style={{ color: accent }}>{title}</span>
      </div>
      <div className="text-[11px] leading-snug" style={{ color: accent }}>{children}</div>
    </div>
  );
}

export interface ConversationModalShellProps {
  open: boolean;
  onClose: () => void;
  onSave: () => void;
  accent: string;
  icon: ReactNode;
  title: string;
  badge: string;
  subtitle: string;
  sidebar: ReactNode;
  children: ReactNode;
}

export function ConversationModalShell({
  open, onClose, onSave, accent, icon, title, badge, subtitle, sidebar, children,
}: ConversationModalShellProps) {
  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent
        hideCloseButton
        className={cn(
          'sm:max-w-[960px] p-0 gap-0 overflow-hidden rounded-ds-16 border-0 bg-white',
          'shadow-[0_2px_4px_rgba(0,0,0,0.04),_0_8px_20px_rgba(0,0,0,0.08),_0_24px_56px_rgba(0,0,0,0.14)]',
        )}
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <DialogDescription className="sr-only">{subtitle}</DialogDescription>

        <div className="flex h-full">
          {/* ── Left: main form ─────────────────────────────────────────── */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* Header */}
            <div className="px-6 pt-5 pb-4 border-b border-border/30 relative shrink-0">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-ds-12 bg-white shadow-[0_2px_8px_rgba(0,0,0,0.10)] flex items-center justify-center shrink-0" style={{ color: accent }}>
                  {icon}
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  <p className="text-[15px] font-black text-foreground tracking-tight">{title}</p>
                  <span
                    className="text-[10px] font-bold tracking-[0.12em] rounded-full px-2 py-0.5 uppercase"
                    style={{ color: accent, backgroundColor: `${accent}1A`, border: `1px solid ${accent}40` }}
                  >
                    {badge}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5 hidden sm:block truncate">{subtitle}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="absolute right-4 top-4 w-7 h-7 rounded-full border border-border/60 bg-white flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors shadow-sm"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="overflow-y-auto flex-1" style={{ maxHeight: '72vh' }}>
              <div className="px-6 py-5 flex flex-col gap-5">{children}</div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-border/30 bg-white/80 backdrop-blur-sm flex items-center justify-end gap-3 shrink-0">
              <Button variant="outline" size="sm" onClick={onClose} className="h-9 text-xs">Cancel</Button>
              <Button
                size="sm"
                onClick={onSave}
                className="text-primary-foreground font-semibold min-w-[130px] h-9 rounded-[999px] text-xs"
                style={{ backgroundColor: accent }}
              >
                Save Node
              </Button>
            </div>
          </div>

          {/* ── Right: context sidebar ──────────────────────────────────── */}
          <div className="w-64 shrink-0 border-l border-border/30 bg-[#F8F8FF] flex flex-col gap-4 px-5 py-5 overflow-y-auto">
            {sidebar}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Output field names are raw identifiers (e.g. "service_area") — fine as a
// programmatic key, but reads like code in a UI meant for non-engineers.
// Only reshapes strings that actually look like an identifier (lowercase,
// underscores, no spaces already); anything already human-written (a field
// label, a policy rule sentence) passes through untouched.
function humanizeLabel(label: string): string {
  if (!/^[a-z0-9]+(_[a-z0-9]+)*$/.test(label)) return label;
  return label.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

/** Reusable field-token list row (mirrors the "Available Data" sidebar). */
export function TokenRow({ label, hint, color = '#676597' }: { label: string; hint?: string; color?: string }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-border/40 last:border-0">
      <div className="min-w-0">
        <p className="text-xs font-medium text-foreground truncate">{humanizeLabel(label)}</p>
        {hint && <p className="text-[10px] text-muted-foreground truncate">{hint}</p>}
      </div>
      <span className="w-1.5 h-1.5 rounded-full shrink-0 ml-2" style={{ backgroundColor: color }} />
    </div>
  );
}
