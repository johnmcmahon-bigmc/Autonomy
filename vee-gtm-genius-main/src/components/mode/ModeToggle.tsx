import { useWorkspaceMode, type WorkspaceMode } from '@/hooks/useWorkspaceMode';
import { cn } from '@/lib/utils';
import { Landmark, Rocket } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * Pill toggle between GTM and Public Sector demo modes. Sits in the top-right
 * of the shell so it's always reachable while walking someone through a demo.
 *
 * On switch we also *navigate* — flipping to Public Sector jumps to the
 * `/public-sector` landing (unless we're already inside a PS route); flipping
 * back to GTM returns to `/workspace`. This makes the toggle produce an
 * obvious, immediate change instead of silently repainting the current page.
 */
export function ModeToggle({ className }: { className?: string }) {
  const { mode, setMode } = useWorkspaceMode();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const handleSelect = (next: WorkspaceMode) => {
    if (next === mode) return;
    setMode(next);
    const inPsRoute =
      pathname.startsWith('/public-services') ||
      pathname.startsWith('/public-sector') ||
      pathname.startsWith('/policies');
    if (next === 'public_sector') {
      if (!inPsRoute) navigate('/public-services');
    } else if (inPsRoute) {
      navigate('/workspace');
    }
  };

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-white/40 bg-white/60 backdrop-blur-md p-1 shadow-sm',
        className
      )}
      role="group"
      aria-label="Workspace mode"
    >
      <button
        type="button"
        onClick={() => handleSelect('gtm')}
        aria-pressed={mode === 'gtm'}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-all',
          mode === 'gtm'
            ? 'bg-gradient-to-r from-[#d923d9] to-[#ac24cb] text-[#F8F8FF] shadow-sm'
            : 'text-muted-foreground hover:text-foreground'
        )}
      >
        <Rocket className="h-3 w-3" />
        GTM
      </button>
      <button
        type="button"
        onClick={() => handleSelect('public_sector')}
        aria-pressed={mode === 'public_sector'}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium transition-all',
          mode === 'public_sector'
            ? 'bg-gradient-to-r from-[#0F766E] to-[#065F46] text-[#F8F8FF] shadow-sm'
            : 'text-muted-foreground hover:text-foreground'
        )}
      >
        <Landmark className="h-3 w-3" />
        Public Sector
      </button>
    </div>
  );
}
