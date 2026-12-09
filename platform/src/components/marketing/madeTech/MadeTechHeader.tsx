import { Link, NavLink } from 'react-router-dom';
import { SignInButton, SignedIn, SignedOut, useUser, useClerk } from '@clerk/clerk-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Menu, X, ArrowRight, LogOut } from 'lucide-react';
import { USE_CASE_NAV, PRIMARY_NAV } from '@/data/publicServicesSite/navigation';
import { cn } from '@/lib/utils';

export function MadeTechHeader() {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 backdrop-blur-md border-b border-slate-200" style={{ backgroundColor: '#ffffff33' }}>
      <div className="max-w-7xl mx-auto flex items-center justify-between px-4 sm:px-6 h-16">
        <Link to="/" className="flex items-center gap-2.5 group" aria-label="Made Tech Autonomy">
          <img
            src="/made-tech-logo.svg"
            alt="Made Tech"
            className="h-5 w-auto"
          />
          <span className="text-[15px] font-semibold text-[#0F766E] tracking-tight">
            Autonomy
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-1" aria-label="Primary">
          {PRIMARY_NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="px-3 py-2 text-sm font-medium text-slate-700 hover:text-[#0F766E] rounded-md transition-colors"
            >
              {item.label}
            </a>
          ))}
          <UseCasesDropdown />
          <SignedIn>
            <Link
              to="/public-services"
              className="ml-2 inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#0F766E] hover:bg-[#065F46] text-white text-sm font-semibold transition-colors"
            >
              Workspace <ArrowRight className="h-4 w-4" />
            </Link>
          </SignedIn>
          <SignedOut>
            <SignInButton mode="modal">
              <button className="ml-2 inline-flex items-center h-9 px-4 rounded-full bg-[#0F766E] hover:bg-[#065F46] text-white text-sm font-semibold transition-colors">
                Sign in
              </button>
            </SignInButton>
          </SignedOut>
        </nav>

        <button
          onClick={() => setMobileOpen(true)}
          className="md:hidden inline-flex items-center justify-center h-11 w-11 rounded-md text-slate-900 hover:bg-slate-100"
          aria-label="Open menu"
          aria-expanded={mobileOpen}
        >
          <Menu className="h-6 w-6" />
        </button>
      </div>

      {mobileOpen && <MobileMenuOverlay onClose={() => setMobileOpen(false)} />}

    </header>
  );
}

function MobileMenuOverlay({ onClose }: { onClose: () => void }) {
  const { user } = useUser();
  const { signOut } = useClerk();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const itemClass = 'flex items-center min-h-[48px] px-4 py-3 text-base font-medium text-slate-900 rounded-lg hover:bg-slate-100 active:bg-slate-100';

  return createPortal(
    <div className="md:hidden fixed inset-0 z-[100] bg-white flex flex-col overscroll-contain">
      <div className="flex items-center justify-between px-4 h-16 border-b border-slate-200 bg-white">
        <span className="text-[15px] font-semibold text-slate-900">Made Tech Autonomy</span>
        <button
          onClick={onClose}
          className="inline-flex items-center justify-center h-11 w-11 rounded-md text-slate-900 hover:bg-slate-100"
          aria-label="Close menu"
        >
          <X className="h-6 w-6" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1 bg-white" aria-label="Mobile primary">
        <SignedIn>
          <Link to="/public-services" onClick={onClose} className="flex items-center justify-center gap-2 min-h-[48px] rounded-full bg-[#0F766E] text-white text-base font-semibold mb-3">
            Go to workspace <ArrowRight className="h-4 w-4" />
          </Link>
        </SignedIn>

        {PRIMARY_NAV.map((item) => (
          <a key={item.href} href={item.href} onClick={onClose} className={itemClass}>
            {item.label}
          </a>
        ))}

        <div className="px-4 pt-4 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-500">Use cases</div>
        {USE_CASE_NAV.map((item) => (
          <NavLink
            key={item.slug}
            to={item.href}
            onClick={onClose}
            className={({ isActive }) => cn(itemClass, isActive && 'bg-[#0F766E]/10 text-[#0F766E] font-semibold')}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-slate-200 p-3 bg-white">
        <SignedOut>
          <SignInButton mode="modal">
            <button onClick={onClose} className="w-full inline-flex items-center justify-center min-h-[48px] rounded-full bg-[#0F766E] hover:bg-[#065F46] text-white text-base font-semibold">
              Sign in
            </button>
          </SignInButton>
        </SignedOut>
        <SignedIn>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-slate-600 truncate">
              {user?.primaryEmailAddress?.emailAddress ?? user?.fullName ?? 'Signed in'}
            </span>
            <button
              onClick={() => { onClose(); signOut(); }}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full border border-slate-300 text-sm font-semibold text-slate-900 hover:bg-slate-100"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </SignedIn>
      </div>
    </div>,
    document.body,
  );
}


function UseCasesDropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-slate-700 hover:text-[#0F766E] rounded-md transition-colors"
      >
        Use cases <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1 w-64 rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden"
        >
          {USE_CASE_NAV.map((item) => (
            <NavLink
              key={item.slug}
              to={item.href}
              role="menuitem"
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                cn(
                  'block px-4 py-2.5 text-sm transition-colors',
                  isActive ? 'bg-[#0F766E]/10 text-[#0F766E] font-semibold' : 'text-slate-700 hover:bg-slate-50 hover:text-[#0F766E]',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}
