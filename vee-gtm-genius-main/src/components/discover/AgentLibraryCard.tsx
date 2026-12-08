import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { integrationIcons } from '@/lib/integrationIcons';
import { getAgentGradient } from '@/components/stars/registry/AgentCardCover';
import { IntegrationConstellation } from '@/components/discover/IntegrationConstellation';

export interface StarLibraryAgent {
  id: string;
  agent_id: string;
  name: string;
  description: string | null;
  category: string;
  direction: string;
  trigger_type: string;
  primary_beneficiary: string | null;
  builder: string;
  context_scope: string[] | null;
  delivery_channels: string[] | null;
  is_featured: boolean;
  value_score: number;
  target_roles: string[] | null;
  target_metrics: string[] | null;
  semantic_synonyms: string[] | null;
  cost_of_inaction: string | null;
  jtbd_intent: string | null;
  jtbd_role: string | null;
  /** Curated collection slug e.g. "AI-Native GTM Playbooks". Optional; null
   *  for agents not part of any curated collection. */
  collection?: string | null;
  /** "Low" | "Medium" | "High" — surfaced in detail pages and used to
   *  signpost effort in the catalogue. */
  setup_complexity?: string | null;
  canvas_data?: unknown;
  cover_image_url?: string | null;
}

interface AgentLibraryCardProps {
  agent: StarLibraryAgent;
  onClick?: () => void;
  actionSlot?: React.ReactNode;
  /** Cover image to render in the right column. When omitted, falls back to
   *  the hash-based gradient + integration constellation. Typically sourced
   *  from the user's matching star_definition.cover_image_url. */
  coverImageUrl?: string | null;
}

function BenefitBoltIcon() {
  return (
    <svg width="10" height="12" viewBox="0 0 16 19" fill="none" xmlns="http://www.w3.org/2000/svg" className="shrink-0">
      <path fillRule="evenodd" clipRule="evenodd" d="M7.33253 1.11734L0.905355 9.97025C0.446743 10.6016 0.897886 11.4862 1.67781 11.4862H6.93557V17.0447C6.93557 17.9694 8.12088 18.3551 8.66443 17.605L15.0916 8.75316C15.5502 8.12177 15.0991 7.23625 14.3191 7.23625H9.06052V1.6787C9.06052 0.753066 7.87608 0.368241 7.33253 1.11734Z" fill="#52c49d" stroke="#52c49d" strokeWidth="1.44" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

/** Derive integration platform names from context_scope + delivery_channels */
function getIcons(agent: StarLibraryAgent): string[] {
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
  return result.slice(0, 6);
}

export function AgentLibraryCard({ agent, onClick, actionSlot, coverImageUrl }: AgentLibraryCardProps) {
  const navigate = useNavigate();
  const icons = getIcons(agent);
  const chipIcons = icons.slice(0, 3);
  const overflowCount = Math.max(0, icons.length - chipIcons.length);
  const hasCover = !!coverImageUrl;

  const handleBodyClick = () => {
    if (onClick) onClick();
    else navigate(`/agents/${agent.agent_id}`);
  };

  return (
    <Card
      interactive
      className={cn(
        'group relative flex flex-col cursor-pointer overflow-hidden bg-white',
      )}
      onClick={handleBodyClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleBodyClick(); } }}
    >
      {agent.is_featured && (
        <span className="absolute top-0 right-0 z-10 bg-[#594CE8] text-[#F8F8FF] text-[9px] font-[800] uppercase tracking-widest px-3 py-1 rounded-bl-[12px]">
          Featured
        </span>
      )}

      {/* Body — text on the left, cover (image or gradient) on the right */}
      <div className="flex flex-1 p-4 gap-3 min-h-[150px]">
        {/* Left column */}
        <div className="flex-1 min-w-0 flex flex-col">
          <h3 className="text-[15px] font-semibold text-corp-violet-black leading-snug line-clamp-2 pr-1">
            {agent.name}
          </h3>
          <p className="text-[12px] text-[#676597] leading-relaxed mt-1.5 line-clamp-2">
            {agent.description || 'No description provided.'}
          </p>

          <div className="flex-1 min-h-[8px]" />

          {chipIcons.length > 0 && (
            <div className="flex items-center gap-1.5 mt-2">
              {chipIcons.map((name) => (
                <TooltipProvider key={name} delayDuration={200}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="h-7 w-7 flex items-center justify-center rounded-full bg-card/55 backdrop-blur-md border border-border/40">
                        <img
                          src={integrationIcons[name]}
                          alt={name}
                          className="h-3.5 w-3.5 object-contain"
                          loading="lazy"
                        />
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="text-xs">{name}</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              ))}
              {overflowCount > 0 && (
                <span className="text-[11px] font-medium text-[#918EB1]">+{overflowCount}</span>
              )}
            </div>
          )}
        </div>

        {/* Right column — cover image (when set) or gradient + constellation */}
        <div className="w-[120px] shrink-0 self-stretch">
          <div className="h-full w-full rounded-ds-12 overflow-hidden">
            {hasCover ? (
              <img
                src={coverImageUrl ?? undefined}
                alt=""
                className="h-full w-full object-cover"
                aria-hidden="true"
              />
            ) : (
              <div
                className="relative h-full w-full flex items-center justify-center overflow-hidden pointer-events-none"
                style={{ background: getAgentGradient(agent.name) }}
                aria-hidden="true"
              >
                <div className="relative">
                  <IntegrationConstellation integrations={icons.slice(0, 2)} />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Impact footer — full-width row so the value-prop hook is readable */}
      {agent.cost_of_inaction && (
        <div
          className="px-4 py-2.5 border-t border-border/60 flex items-center"
          onClick={e => e.stopPropagation()}
        >
          <span
            title={agent.cost_of_inaction}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold min-w-0 text-[#52c49d]"
          >
            <BenefitBoltIcon />
            <span className="truncate">{agent.cost_of_inaction}</span>
          </span>
        </div>
      )}

      {/* Actions footer */}
      {actionSlot && (
        <div
          className="px-4 py-3 border-t border-border/60 flex items-center justify-center"
          style={{
            backgroundImage: 'radial-gradient(circle 329px at -2.9% 12.9%, #F8F8FF 0%, #F8F8FF 46.4%, #E1DBFF 100.7%)',
          }}
          onClick={e => e.stopPropagation()}
        >
          {actionSlot}
        </div>
      )}
    </Card>
  );
}
