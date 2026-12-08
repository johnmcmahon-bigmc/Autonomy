import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Menu } from "lucide-react";
import { Link } from "react-router-dom";
import { SignInButton, UserButton, useUser } from "@clerk/clerk-react";

const navigationItems = [
  { name: "How it works", href: "#product",   anchor: true  },
  { name: "Agents",       href: "/agents",  anchor: false },
  { name: "Horizons",     href: "/horizons",  anchor: false },
  { name: "DNA",          href: "/dna",       anchor: false },
  { name: "Pricing",      href: "/pricing", anchor: false },
];

const goldGradientStyle: React.CSSProperties = {
  background: 'linear-gradient(90deg, #F5F3FF, #594CE8)',
  WebkitBackgroundClip: 'text',
  WebkitTextFillColor: 'transparent',
  backgroundClip: 'text',
};

const scrollTo = (href: string, close: () => void) => (e: React.MouseEvent) => {
  if (href.startsWith('#')) {
    e.preventDefault();
    document.getElementById(href.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }
  close();
};

export function MobileMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const { user } = useUser();
  const close = () => setIsOpen(false);

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="sm" className="text-corp-violet-white/70 hover:text-corp-violet-white p-2">
          <Menu className="h-6 w-6" strokeWidth={3} />
        </Button>
      </SheetTrigger>

      <SheetContent
        side="right"
        className="w-[300px] border-white/10 p-0"
        style={{
          background: 'rgba(10, 8, 28, 0.75)',
          backdropFilter: 'blur(32px)',
          WebkitBackdropFilter: 'blur(32px)',
        }}
      >
        {/* Logo */}
        <div className="flex items-center px-6 pt-6 pb-8">
          <img
            src="/lovable-uploads/Vee_logo-white.svg"
            alt="Vee"
            className="h-7 object-contain"
            onError={(e) => {
              e.currentTarget.src = "/lovable-uploads/Vee_logo-color.svg";
            }}
          />
        </div>

        {/* Nav links */}
        <nav className="flex flex-col px-4 space-y-1 mb-10">
          {navigationItems.map((item) => (
            item.anchor ? (
              <a
                key={item.name}
                href={item.href}
                onClick={scrollTo(item.href, close)}
                className="px-4 py-3 text-lg font-bold rounded-ds-12 hover:bg-white/10 transition-colors"
                style={goldGradientStyle}
              >
                {item.name}
              </a>
            ) : (
              <Link
                key={item.name}
                to={item.href}
                onClick={close}
                className="px-4 py-3 text-lg font-bold rounded-ds-12 hover:bg-white/10 transition-colors"
                style={goldGradientStyle}
              >
                {item.name}
              </Link>
            )
          ))}
        </nav>

        {/* Divider */}
        <div className="mx-6 border-t border-white/10 mb-6" />

        {/* Sign in / user */}
        <div className="px-4">
          {user ? (
            <div className="flex items-center px-4 py-3">
              <UserButton afterSignOutUrl="/" />
              <span className="ml-3 text-corp-violet-white/80 text-sm font-medium">Account</span>
            </div>
          ) : (
            <SignInButton mode="modal">
              <Button
                variant="ghost"
                className="w-full justify-start hover:bg-white/10 text-lg font-bold py-3 px-4 rounded-ds-12"
                style={goldGradientStyle}
                onClick={close}
              >
                Sign In
              </Button>
            </SignInButton>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
