import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';
import { NewAgentIcon } from '@/components/stars/AgentButtonIcons';
import { useIntegrations } from '@/hooks/useIntegrations';
import { useCurrentProduct } from '@/hooks/useCurrentProduct';
import { useValueProposition } from '@/hooks/useValueProposition';
import { HeroPanel } from './HeroPanel';
import { JourneyStrip } from './JourneyStrip';
import { RecommendedAgentsRow } from './RecommendedAgentsRow';
import { ConnectStackPanel } from './ConnectStackPanel';

interface Props {
  onBuildWithChat: () => void;
  onBuildOnCanvas: () => void;
}

/** Inline SVG mirroring the Workspace "Build an agent" tab icon. Five
 *  concentric arcs forming an open ring — same paths as
 *  WorkspaceLanding.tsx line 521-526, kept consistent so users see one
 *  agent-builder glyph across surfaces. */
function BuildAgentIcon({ className }: { className?: string }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M4.77637 6.63133C5.19627 6.0582 5.68482 5.5388 6.2281 5.0791" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3.32681 9.5459C3.06413 10.5091 2.9497 11.528 3.02831 12.5797" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.85181 19.3612C5.4956 18.4239 4.41003 17.1174 3.73242 15.5791" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M17.5634 19.0859C16.2072 20.1486 14.5325 20.8362 12.6848 20.9745C11.7743 21.0421 10.8868 20.9705 10.041 20.7805" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.6446 16.7241C20.554 15.2555 21.0615 13.5192 20.9898 11.6635C20.7988 6.69133 16.6137 2.81573 11.6406 3.00677" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Inline magnifier icon. The DS `Search` icon hard-codes `stroke="#594CE8"`
 *  so it stays purple even when the parent button hovers to a white-text
 *  state — the icon then disappears against the solid-violet hover fill.
 *  This inline version honours `currentColor` so it follows the label. */
function DiscoverIcon({ className }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="9.17" cy="9.17" r="8.42" />
      <path d="M14.9 15.33L18.32 18.75" />
    </svg>
  );
}

export function AgentsEmptyHero({ onBuildWithChat, onBuildOnCanvas }: Props) {
  const navigate = useNavigate();
  const { product } = useCurrentProduct();
  const { connectedTypes } = useIntegrations(product?.id);
  const { activeValueProposition } = useValueProposition(product?.id ?? null);

  // Value proposition is the proxy for "GTM HQ is set up" — once the user
  // has saved a value prop record for the active product, step 2 flips to
  // done. We track activation separately so the journey strip can show all
  // three states (apps connected → GTM HQ → first agent activated).
  const gtmHqSetup = !!activeValueProposition;
  const [agentActivated, setAgentActivated] = useState(false);

  // Keep the existing localStorage-driven activation signal so a freshly
  // promoted template still flips step 3 on next render.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    setAgentActivated(localStorage.getItem('vee.empty-state.agents.template-opened') === '1');
    const onStorage = () =>
      setAgentActivated(localStorage.getItem('vee.empty-state.agents.template-opened') === '1');
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return (
    <div className="space-y-4">
      <HeroPanel
        title={
          <>
            Build, discover, and activate{' '}
            <span className="block">
              Vee agents that{' '}
              <span className="bg-gradient-to-r from-[#7B6CFF] to-[#594CE8] bg-clip-text text-transparent">
                drive results
              </span>
            </span>
          </>
        }
        description="Vee agents work 24/7 across your stack — turning data, context, and goals into action."
        primaryCta={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button className="rounded-full bg-gradient-to-r from-[#7B6CFF] to-[#594CE8] text-white hover:opacity-95 gap-2 px-5 h-10">
                <BuildAgentIcon className="h-4 w-4" />
                Build an agent
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="min-w-[180px]">
              <DropdownMenuItem onClick={onBuildWithChat} className="gap-2 text-sm">
                <CustomBoltIcon className="h-4 w-4 text-primary" color="currentColor" />
                Build with Chat
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onBuildOnCanvas} className="gap-2 text-sm">
                <NewAgentIcon className="text-primary" />
                Build on Canvas
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
        secondaryCta={
          <Button
            variant="outline"
            onClick={() => navigate('/agentstore')}
            className="rounded-full border-[#E1DBFF] gap-2 px-5 h-10 bg-white"
          >
            <DiscoverIcon className="h-4 w-4" />
            Browse AgentStore
          </Button>
        }
        illustrationSrc="/empty-states/Agents.png"
        illustrationAlt="Vee agents"
      />

      <JourneyStrip
        appsConnected={connectedTypes.size > 0}
        gtmHqSetup={gtmHqSetup}
        agentActivated={agentActivated}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,300px)] gap-4">
        <RecommendedAgentsRow />
        <ConnectStackPanel />
      </div>
    </div>
  );
}
