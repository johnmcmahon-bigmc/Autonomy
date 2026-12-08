import { useNavigate } from 'react-router-dom';
import { integrationIcons } from '@/lib/integrationIcons';
import { IntegrationConstellation } from './IntegrationConstellation';
import type { StarLibraryAgent } from './AgentLibraryCard';

/**
 * Agent gradient themes — mapped by a hash of agent name to ensure consistency.
 * Each gradient uses colours from the approved palette.
 */
const CARD_GRADIENTS = [
  'linear-gradient(135deg, rgba(201,30,28,0.45) 0%, rgba(244,170,80,0.35) 100%)',   // warm coral
  'linear-gradient(135deg, rgba(89,76,232,0.45) 0%, rgba(138,222,99,0.2) 100%)',     // purple-green
  'linear-gradient(135deg, rgba(83,197,157,0.45) 0%, rgba(206,220,102,0.3) 100%)',   // teal-lime
  'linear-gradient(135deg, rgba(89,76,232,0.5) 0%, rgba(201,30,28,0.35) 100%)',      // purple-red
  'linear-gradient(135deg, rgba(138,222,99,0.4) 0%, rgba(13,75,168,0.35) 100%)',     // lime-blue
  'linear-gradient(135deg, rgba(244,170,80,0.4) 0%, rgba(89,76,232,0.3) 100%)',      // amber-purple
  'linear-gradient(135deg, rgba(13,75,168,0.5) 0%, rgba(83,197,157,0.35) 100%)',     // blue-teal
  'linear-gradient(135deg, rgba(115,206,134,0.45) 0%, rgba(65,224,161,0.3) 100%)',   // green-mint
];

function getGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0;
  }
  return CARD_GRADIENTS[Math.abs(hash) % CARD_GRADIENTS.length];
}

/** Extract integration names that have known icons */
function getIconNames(agent: StarLibraryAgent): string[] {
  const sources = (agent.context_scope ?? []) as string[];
  const channels = (agent.delivery_channels ?? []) as string[];
  const all = [...sources, ...channels];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const name of all) {
    if (!seen.has(name) && integrationIcons[name]) {
      seen.add(name);
      result.push(name);
    }
  }
  return result;
}

/** Derive ROI text from cost_of_inaction or a default */
function deriveRoi(agent: StarLibraryAgent): string {
  const coi = agent.cost_of_inaction;
  if (!coi) return 'Automated';
  // If it already starts with "Saves" or similar, use as-is
  if (/^(saves|prevents|reduces|continuous|automated)/i.test(coi)) return coi;
  return coi;
}

/** Derive Impact text from target_metrics */
function deriveImpact(agent: StarLibraryAgent): string {
  const metrics = (agent.target_metrics ?? []) as string[];
  if (metrics.length > 0) return metrics[0];
  return agent.category ?? 'GTM Value';
}

interface AgentDiscoverCardProps {
  agent: StarLibraryAgent;
}

export function AgentDiscoverCard({ agent }: AgentDiscoverCardProps) {
  const navigate = useNavigate();
  const icons = getIconNames(agent);
  const gradient = getGradient(agent.name);
  const roi = deriveRoi(agent);
  const impact = deriveImpact(agent);

  return (
    <button
      onClick={() => navigate(`/agents/${agent.agent_id}`)}
      className="group text-left w-full rounded-ds-12 border border-white/[0.08] bg-[#10141A]/80 backdrop-blur-xl overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:border-white/[0.18] hover:shadow-card hover:shadow-[#594CE8]/5 flex flex-col"
    >
      {/* ── Visual header (top 40%) — gradient + constellation ── */}
      <div
        className="relative px-5 pt-5 pb-4 flex items-center justify-center"
        style={{ background: gradient, minHeight: '120px' }}
      >
        <IntegrationConstellation integrations={icons.slice(0, 3)} />
      </div>

      {/* ── Content area ── */}
      <div className="px-5 pt-4 pb-2 flex flex-col flex-1">
        {/* Title */}
        <h3 className="text-sm font-semibold text-corp-violet-white leading-tight group-hover:text-[#E1DBFF] transition-colors">
          {agent.name}
        </h3>

        {/* Description */}
        {agent.description && (
          <p className="text-xs text-[#918EB1] mt-1.5 line-clamp-2 leading-relaxed">
            {agent.description}
          </p>
        )}

        {/* Spacer */}
        <div className="flex-1" />

        {/* Integration logo cluster — overlapping circles */}
        {icons.length > 0 && (
          <div className="flex items-center mt-3 -space-x-1.5">
            {icons.slice(0, 4).map((name, i) => (
              <div
                key={name}
                className="w-7 h-7 rounded-full bg-[#10141A] border-2 border-[#10141A] flex items-center justify-center"
                style={{ zIndex: icons.length - i }}
                title={name}
              >
                <img
                  src={integrationIcons[name]}
                  alt={name}
                  className="w-3.5 h-3.5 object-contain"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── "Oomph" footer — ROI + Impact ── */}
      <div className="px-5 py-3 mt-auto border-t border-white/[0.06] flex items-center justify-between">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-[#594CE8]">ROI</p>
          <p className="text-[11px] font-medium text-corp-violet-white/80 mt-0.5">{roi}</p>
        </div>
        <div className="text-right">
          <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-[#52c49d]">Impact</p>
          <p className="text-[11px] font-medium text-corp-violet-white/80 mt-0.5">{impact}</p>
        </div>
      </div>
    </button>
  );
}
