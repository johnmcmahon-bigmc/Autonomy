import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { SignInButton, useUser } from '@clerk/clerk-react';

const NAV_ITEMS = [
  { label: 'How it works', href: '/#product' },
  { label: 'Agents', href: '/agents' },
  { label: 'Horizons', href: '/horizons' },
];

export function HorizonNav() {
  const { user } = useUser();

  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-white/[0.08] bg-[#10141A]/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14">
        <Link to="/" className="flex items-center gap-2">
          <img
            src="/lovable-uploads/Vee_logo-color.svg"
            alt="Vee"
            className="h-6 object-contain brightness-0 invert"
          />
        </Link>

        <div className="hidden md:flex items-center gap-6">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.label}
              to={item.href}
              className="text-sm text-corp-violet-white/60 hover:text-corp-violet-white transition-colors font-medium"
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <Link to="/workspace">
              <Button size="sm" className="text-sm bg-[#0D4BA8] hover:bg-[#0D4BA8] text-corp-violet-white border-0 rounded-ds-4 px-4">
                Workspace
                <svg width="17" height="17" viewBox="0 0 17 17" fill="none" xmlns="http://www.w3.org/2000/svg" className="ml-1">
                  <path d="M5.88025 12.7878L10.4839 8.18419L5.88025 3.58054" stroke="white" strokeWidth="1.84132" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </Button>
            </Link>
          ) : (
            <>
              <SignInButton mode="modal">
                <Button variant="ghost" size="sm" className="text-sm text-corp-violet-white/60 hover:text-corp-violet-white hover:bg-white/[0.08] border-0">
                  Sign In
                </Button>
              </SignInButton>
              <Link to="/">
                <Button size="sm" className="text-sm bg-[#0D4BA8] hover:bg-[#0D4BA8] text-corp-violet-white border-0 rounded-ds-4 px-4">
                  Get Started Free
                </Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
