import { ReactNode } from 'react';
import { Link, Star, Play } from '@/components/icons/ds';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface AppsHeroProps {
  connected: number;
  recommended: number;
  ready: number;
  onExplore?: () => void;
  onLearnMore?: () => void;
}

interface StatCardProps {
  icon: ReactNode;
  value: number;
  label: string;
  sublabel: string;
}

function StatCard({ icon, value, label, sublabel }: StatCardProps) {
  return (
    <div className="rounded-[16px] bg-white/80 backdrop-blur-sm border border-white p-3 shadow-[0_2px_12px_rgba(89,76,232,0.06)] min-w-[112px]">
      <div className="h-9 w-9 rounded-[10px] bg-[#F0EBFF] grid place-items-center text-[#594CE8] mb-2">
        {icon}
      </div>
      <p className="text-[22px] font-extrabold text-foreground leading-none">{value}</p>
      <p className="text-[11px] font-semibold text-foreground mt-1">{label}</p>
      <p className="text-[10px] text-muted-foreground">{sublabel}</p>
    </div>
  );
}

export function AppsHero({ connected, recommended, ready, onExplore, onLearnMore }: AppsHeroProps) {
  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-[24px] border border-[#E1DBFF] bg-gradient-to-br from-white via-[#F8F8FF] to-[#EFEAFF] p-6 sm:p-8',
        'shadow-[0_4px_24px_rgba(89,76,232,0.08)]',
      )}
    >
      <div className="relative z-10 space-y-4 max-w-2xl">
        <p className="text-xs font-semibold text-[#594CE8] uppercase tracking-wider">
          Connect. Automate. Accelerate.
        </p>
        <h2 className="text-[26px] sm:text-[32px] font-extrabold leading-[1.1] tracking-tight text-foreground">
          Power your agents with your stack
        </h2>
        <p className="text-sm text-muted-foreground max-w-lg">
          Connect the tools your teams rely on to unlock context, automate work, and drive outcomes
          across your go-to-market motion.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          {onExplore && (
            <Button
              onClick={onExplore}
              className="rounded-full bg-gradient-to-r from-[#7B6CFF] to-[#594CE8] text-white hover:opacity-95 gap-2 px-5 h-10"
            >
              Explore recommended setup
            </Button>
          )}
          {onLearnMore && (
            <button
              type="button"
              onClick={onLearnMore}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#594CE8] hover:underline"
            >
              <span className="h-7 w-7 grid place-items-center rounded-full bg-[#F0EBFF]">
                <Play className="h-3.5 w-3.5" />
              </span>
              Learn more
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-3 pt-3 max-w-lg">
          <StatCard icon={<Link className="h-4 w-4" />} value={connected} label="Connected" sublabel="Apps in use" />
          <StatCard icon={<Star className="h-4 w-4" />} value={recommended} label="Recommended" sublabel="Best for your team" />
          <StatCard icon={<span className="text-base">⚡</span>} value={ready} label="Ready for automation" sublabel="With your agents" />
        </div>
      </div>
    </section>
  );
}
