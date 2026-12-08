import { useNavigate } from 'react-router-dom';
import { ArrowRight } from "@/components/icons/ds";
import { VeeClipboardList, VeeRocket, VeeSettings, VeeTrendingUp } from '@/components/icons/VeeIcons';
import type { Playbook } from '@/data/playbooks';

/** Placeholder icon map — these will be replaced with custom SVGs */
const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  ClipboardList: VeeClipboardList,
  Rocket: VeeRocket,
  Settings: VeeSettings,
  TrendingUp: VeeTrendingUp,
};

interface PlaybookCardProps {
  playbook: Playbook;
}

export function PlaybookCard({ playbook }: PlaybookCardProps) {
  const navigate = useNavigate();
  const Icon = ICON_MAP[playbook.iconPlaceholder] ?? VeeClipboardList;

  return (
    <button
      onClick={() => navigate(`/agents/playbook/${playbook.id}`)}
      className="group relative text-left w-full rounded-ds-12 border border-white/[0.08] overflow-hidden transition-all duration-300 hover:border-white/[0.18] hover:shadow-card hover:shadow-[#594CE8]/5"
      style={{ minHeight: '240px' }}
    >
      {/* Gradient background */}
      <div
        className="absolute inset-0"
        style={{ background: playbook.gradient }}
      />

      {/* Content */}
      <div className="relative z-10 flex flex-col h-full p-6">
        {/* Top row: badge + icon */}
        <div className="flex items-start justify-between mb-4">
          <span className="inline-flex items-center rounded-full bg-white/[0.12] backdrop-blur-sm border border-white/[0.15] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-corp-violet-white/90">
            Playbook Stack
          </span>
          <Icon className="w-6 h-6 text-corp-violet-white/30" />
        </div>

        {/* Title */}
        <h3 className="text-lg font-bold text-corp-violet-white leading-tight mb-2">
          {playbook.name}
        </h3>

        {/* Intent */}
        <p className="text-xs text-corp-violet-white/60 leading-relaxed line-clamp-3 mb-auto">
          {playbook.intent}
        </p>

        {/* Footer: agent count + CTA */}
        <div className="flex items-center justify-between mt-6">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-white/[0.12] flex items-center justify-center text-[11px] font-bold text-corp-violet-white">
              {playbook.agents.length}
            </span>
            <span className="text-xs text-corp-violet-white/60 font-medium">Agents Included</span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-ds-8 bg-white/[0.08] backdrop-blur-sm border border-white/[0.12] px-3 py-1.5 text-xs font-medium text-corp-violet-white/80 group-hover:bg-white/[0.14] transition-colors">
            View Stack
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </div>
    </button>
  );
}
