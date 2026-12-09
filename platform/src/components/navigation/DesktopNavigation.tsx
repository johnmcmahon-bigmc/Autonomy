import { Link } from 'react-router-dom';
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuList,
} from "@/components/ui/navigation-menu";

// Anchor links scroll on the landing page; /agents and /horizons are full routes
const NAV_ITEMS = [
  { name: "How it works", href: "#product",   anchor: true  },
  { name: "Agents",       href: "/agents",    anchor: false },
  { name: "Horizons",     href: "/horizons",  anchor: false, gold: true },
];

interface DesktopNavigationProps {
  navTheme?: 'dark' | 'light';
}

const scrollToAnchor = (id: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
  e.preventDefault();
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
};

export function DesktopNavigation({ navTheme = 'dark' }: DesktopNavigationProps) {
  return (
    <div className="hidden md:flex items-center space-x-8">
      <NavigationMenu>
        <NavigationMenuList>
          {NAV_ITEMS.map((item) => (
            <NavigationMenuItem key={item.name}>
              {item.anchor ? (
                <a
                  href={item.href}
                  onClick={scrollToAnchor(item.href.slice(1))}
                  className={`transition-colors px-4 py-2 text-sm font-medium ${
                    navTheme === 'dark'
                      ? 'text-corp-violet-white/80 hover:text-corp-violet-white'
                      : 'text-foreground/70 hover:text-foreground'
                  }`}
                >
                  {item.name}
                </a>
              ) : item.gold ? (
                <Link
                  to={item.href}
                  className="px-4 py-2 text-sm font-bold"
                  style={{
                    background: 'linear-gradient(90deg, #F5F3FF, #594CE8)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text',
                  }}
                >
                  {item.name}
                </Link>
              ) : (
                <Link
                  to={item.href}
                  className={`transition-colors px-4 py-2 text-sm font-medium ${
                    navTheme === 'dark'
                      ? 'text-corp-violet-white/80 hover:text-corp-violet-white'
                      : 'text-foreground/70 hover:text-foreground'
                  }`}
                >
                  {item.name}
                </Link>
              )}
            </NavigationMenuItem>
          ))}
        </NavigationMenuList>
      </NavigationMenu>
    </div>
  );
}
