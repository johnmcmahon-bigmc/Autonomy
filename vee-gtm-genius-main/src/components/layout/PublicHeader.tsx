/**
 * PublicHeader — shared across /, /agents, /horizons
 *
 * Theme: reads data-header-theme="dark|light" from the section currently
 * occupying the top 64 px of the viewport. Switches on scroll.
 *
 * Active nav: the current page's nav item gets indigo→white gradient (dark
 * theme) or solid primary colour (light theme), both at font-weight 600.
 */
import { useNavigate, useLocation } from 'react-router-dom';
import { useUser, SignInButton } from '@clerk/clerk-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { MobileMenu } from '@/components/navigation/MobileMenu';
import { useEffect, useState } from 'react';

const NAV_ITEMS = [
  { label: 'How it works', href: '/#product', match: '/',         anchor: true  },
  { label: 'Agents',       href: '/agents', match: '/agents', anchor: false },
  { label: 'Horizons',     href: '/horizons', match: '/horizons', anchor: false },
  { label: 'DNA',          href: '/dna',      match: '/dna',      anchor: false },
  { label: 'Pricing',      href: '/pricing', match: '/pricing', anchor: false },
];

// ── Active nav styles per theme ───────────────────────────────────────────────
const ACTIVE_DARK: React.CSSProperties = {
  background: 'linear-gradient(90deg, rgb(196 191 246), rgb(255 255 255))',
  WebkitBackgroundClip: 'text',
  WebkitTextFillColor: 'transparent',
  backgroundClip: 'text',
  fontWeight: 600,
};

const ACTIVE_LIGHT: React.CSSProperties = {
  color: 'hsl(var(--primary))',
  fontWeight: 600,
};

export function PublicHeader() {
  const { user }      = useUser();
  const navigate      = useNavigate();
  const { pathname }  = useLocation();
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  // ── Scroll-based theme detection ─────────────────────────────────────────
  useEffect(() => {
    const detect = () => {
      const sections = document.querySelectorAll<HTMLElement>('[data-header-theme]');
      const scrollY  = window.scrollY;
      let current: 'dark' | 'light' = 'dark';
      sections.forEach((section) => {
        const top    = section.offsetTop;
        const height = section.offsetHeight;
        // Is the header line (64 px) inside this section?
        if (scrollY + 64 >= top && scrollY + 64 < top + height) {
          const t = section.getAttribute('data-header-theme');
          if (t === 'light' || t === 'dark') current = t;
        }
      });
      setTheme(current);
    };

    window.addEventListener('scroll', detect, { passive: true });
    detect(); // run immediately on mount / route change
    return () => window.removeEventListener('scroll', detect);
  }, [pathname]); // re-run when route changes so mount detection fires

  const isDark = theme === 'dark';

  // ── Styles driven by theme ────────────────────────────────────────────────
  const headerStyle: React.CSSProperties = isDark
    ? {
        background:         'rgba(255,255,255,0.07)',
        backdropFilter:     'blur(20px)',
        WebkitBackdropFilter:'blur(20px)',
        borderBottom:       '1px solid rgba(255,255,255,0.12)',
        boxShadow:          '0 1px 40px rgba(0,0,0,0.15)',
      }
    : {
        background:         'rgba(255,255,255,0.88)',
        backdropFilter:     'blur(20px)',
        WebkitBackdropFilter:'blur(20px)',
        borderBottom:       '1px solid rgba(0,0,0,0.06)',
        boxShadow:          '0 1px 20px rgba(0,0,0,0.05)',
      };

  const inactiveNavStyle: React.CSSProperties = isDark
    ? { fontWeight: 400, color: 'rgba(255,255,255,0.75)' }
    : { fontWeight: 400, color: 'rgba(0,0,0,0.55)' };

  // ── Anchor handler ───────────────────────────────────────────────────────
  const handleAnchor = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href === '/#product' && pathname === '/') {
      e.preventDefault();
      document.getElementById('product')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 transition-all duration-300"
      style={headerStyle}
    >
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">

        {/* Logo — colour on light, white-inverted on dark */}
        <img
          src="/lovable-uploads/Vee_logo-color.svg"
          alt="Vee Logo"
          className={`h-7 transition-all duration-300 cursor-pointer ${isDark ? 'brightness-0 invert' : ''}`}
          onClick={() => navigate('/')}
          onError={(e) => {
            e.currentTarget.src = '/lovable-uploads/d4e4fd8e-0df8-426d-a33c-048f8f8aa67b.png';
          }}
        />

        {/* Right side */}
        {user ? (
          <div className="flex items-center gap-3">
            <Avatar className="h-8 w-8">
              <AvatarImage src={user.imageUrl} alt={user.fullName || ''} />
              <AvatarFallback>{user.fullName?.[0] || 'U'}</AvatarFallback>
            </Avatar>
            <Button size="sm" onClick={() => navigate('/star-registry')} className="flex items-center gap-1.5">
              Workspace
              <img
                src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACUAAAAcCAYAAADm63ZmAAAABmJLR0QA/wD/AP+gvaeTAAAACXBIWXMAAA7EAAAOxAGVKw4bAAABZElEQVRYhc3XOU4DMRiG4XeQqEKCWC5CBxICOhCk4YZcgIiCrQXCUrFdAHpoQhGUAl4KNFIIYDvCk/BJ7jyeR+PxbxuVIdq0euRn3tQddXLIMaJtWNCV37ObG5basaFe/gAq08yJmiCeBnAMLAb6FAnjJCeGKkFLgT43QDubCILTV1fPA1Omeq3O5py60D9VV9sR0I06lxv0G2pKPYuAbqsC/YSaUk8joDt1virQIKqmnkRA91WDVAoVoAYcAKuBNfEINIGnrCvta3pAp1BrwD6wVuHLUtMFtgq1BWyPW9OXbqG+k7ki/zUp28zIMwHsjRsxkG75o8dW3qjyCmz2l4RDYCXwwAOfJeG5QlQP6Py7aj5Y0VP3vZFuM2WrJ8BGuiH3w1KOLtnPUiFUCftXh7yyNdSLBNhMTlSsor8AG8BVoM8CsJyrJkDaNvMCrBOGmYdTjpb+WX+7jLYc02W0H1b5tf0D7nqP6Bkt3FEAAAAASUVORK5CYII="
                alt=""
                aria-hidden="true"
                width={18}
                height={13}
                style={{ filter: 'brightness(0) invert(1)', transform: 'rotate(180deg)' }}
              />
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-4">

            {/* Desktop nav */}
            <nav className="hidden md:flex items-center space-x-1">
              {NAV_ITEMS.map((item) => {
                const isActive = item.match === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.match);
                const activeStyle = isDark ? ACTIVE_DARK : ACTIVE_LIGHT;
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    onClick={(e) => handleAnchor(e, item.href)}
                    className="px-4 py-2 text-sm transition-colors"
                    style={isActive ? activeStyle : inactiveNavStyle}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>

            <SignInButton mode="modal">
              <Button
                size="sm"
                className={
                  isDark
                    ? 'bg-white/20 text-corp-violet-white border border-white/30 hover:bg-white/30'
                    : 'bg-primary text-corp-violet-white hover:bg-primary/90'
                }
              >
                Sign in
              </Button>
            </SignInButton>

            {/* Mobile burger */}
            <div className="md:hidden">
              <MobileMenu />
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
