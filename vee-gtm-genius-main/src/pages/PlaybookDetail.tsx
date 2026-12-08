import { useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from "@/components/icons/ds";
import { VeeRocket } from '@/components/icons/VeeIcons';
import { Button } from '@/components/ui/button';
import { integrationIcons } from '@/lib/integrationIcons';
import { PLAYBOOKS } from '@/data/playbooks';

export default function PlaybookDetail() {
  const { playbookId } = useParams<{ playbookId: string }>();
  const navigate = useNavigate();

  const playbook = useMemo(() => PLAYBOOKS.find(p => p.id === playbookId), [playbookId]);

  // Collect all unique integrations across the stack
  const allIntegrations = useMemo(() => {
    if (!playbook) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const agent of playbook.agents) {
      for (const name of agent.integrations) {
        if (!seen.has(name) && integrationIcons[name]) {
          seen.add(name);
          result.push(name);
        }
      }
    }
    return result;
  }, [playbook]);

  if (!playbook) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-center px-4 font-jakarta" style={{ backgroundColor: '#0c0c1d' }}>
        <p className="text-lg font-semibold text-corp-violet-white">Playbook not found</p>
        <p className="text-sm text-[#918EB1]">The playbook "{playbookId}" doesn't exist.</p>
        <Button onClick={() => navigate('/agents')} variant="outline" className="border-white/[0.12] text-corp-violet-white hover:bg-white/[0.06]">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Agents
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen font-jakarta" style={{ backgroundColor: '#0c0c1d' }}>
      {/* ── Header ── */}
      <header className="sticky top-0 z-50 border-b border-white/[0.08] backdrop-blur-xl" style={{ backgroundColor: 'rgba(5,5,10,0.8)' }}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-14">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/agents')}
              className="flex items-center gap-1.5 text-sm text-[#918EB1] hover:text-corp-violet-white transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Agents
            </button>
            <span className="text-[#676597]">/</span>
            <span className="text-sm font-medium text-corp-violet-white truncate max-w-[240px]">{playbook.name}</span>
          </div>
          <Link to="/">
            <img
              src="/lovable-uploads/Vee_logo-color.svg"
              alt="Vee"
              className="h-6 object-contain"
              onError={(e) => { e.currentTarget.src = '/lovable-uploads/Vee_logo-color.jpg'; }}
            />
          </Link>
        </div>
      </header>

      {/* ── Content: two-column layout ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col lg:flex-row gap-0">

        {/* LEFT COLUMN — Playbook overview */}
        <div className="flex-1 flex flex-col gap-6 lg:pr-10">
          {/* Badge */}
          <span className="inline-flex items-center self-start rounded-full bg-[#594CE8]/15 border border-[#594CE8]/30 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#594CE8]">
            Playbook Stack
          </span>

          {/* Title + logo cluster */}
          <div className="flex items-start gap-4">
            <h1 className="text-3xl sm:text-4xl font-bold text-corp-violet-white leading-tight flex-1">
              {playbook.name}
            </h1>
            {/* Floating Logo Cluster */}
            <div className="flex items-center -space-x-2 shrink-0 mt-1">
              {allIntegrations.slice(0, 6).map((name, i) => (
                <div
                  key={name}
                  className="w-9 h-9 rounded-full bg-[#10141A] border-2 border-[#0c0c1d] flex items-center justify-center"
                  style={{ zIndex: allIntegrations.length - i }}
                  title={name}
                >
                  <img
                    src={integrationIcons[name]}
                    alt={name}
                    className="w-4 h-4 object-contain"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Intent */}
          <p className="text-sm text-[#918EB1] leading-relaxed max-w-lg">
            {playbook.intent}
          </p>

          {/* Metrics */}
          <div className="flex gap-8 mt-2">
            <div>
              <p className="text-3xl font-bold text-corp-violet-white">{playbook.agents.length}</p>
              <p className="text-xs text-[#676597] mt-0.5">Agents in Stack</p>
            </div>
            <div>
              <p className="text-3xl font-bold text-corp-violet-white">1-Click</p>
              <p className="text-xs text-[#676597] mt-0.5">Deployment</p>
            </div>
          </div>

          {/* Deploy CTA */}
          <Button
            className="w-fit gap-2 text-sm font-semibold bg-[#594CE8] hover:bg-[#594CE8] text-corp-violet-white mt-4"
            size="lg"
          >
            <VeeRocket className="h-4 w-4" />
            Deploy Entire Stack
          </Button>
        </div>

        {/* RIGHT COLUMN — Stack breakdown */}
        <div className="w-full lg:w-[48%] shrink-0 lg:pl-10 border-l-0 lg:border-l-2 border-l-[#594CE8]/40 mt-8 lg:mt-0 pt-8 lg:pt-0 border-t lg:border-t-0 border-white/[0.08]">
          <h2 className="text-lg font-bold text-corp-violet-white mb-6">Playbook Stack</h2>

          {/* Vertical pipeline */}
          <div className="relative">
            {/* Continuous connecting line */}
            <div className="absolute left-5 top-6 bottom-6 w-px bg-gradient-to-b from-[#594CE8]/60 via-[#594CE8]/30 to-transparent" />

            <div className="space-y-4">
              {playbook.agents.map((agent, index) => (
                <button
                  key={agent.agent_id}
                  onClick={() => navigate(`/agents/${agent.agent_id}`)}
                  className="group relative w-full text-left flex gap-4 items-start pl-2"
                >
                  {/* Step number node */}
                  <div className="relative z-10 w-7 h-7 rounded-full bg-[#594CE8]/20 border border-[#594CE8]/40 flex items-center justify-center shrink-0 mt-4">
                    <span className="text-xs font-bold text-[#594CE8]">{index + 1}</span>
                  </div>

                  {/* Agent card */}
                  <div className="flex-1 rounded-ds-12 border border-white/[0.08] bg-[#10141A]/60 backdrop-blur-xl p-4 transition-all duration-200 group-hover:border-white/[0.18] group-hover:bg-[#10141A]/80">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <h3 className="text-sm font-semibold text-corp-violet-white group-hover:text-[#E1DBFF] transition-colors">
                          {agent.name}
                        </h3>
                        <p className="text-xs text-[#918EB1] mt-1 leading-relaxed">
                          {agent.intent}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#676597] group-hover:text-corp-violet-white transition-colors mt-0.5 shrink-0" />
                    </div>

                    {/* Bottom row: logos + ROI */}
                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-white/[0.06]">
                      {/* Integration logos */}
                      <div className="flex items-center -space-x-1">
                        {agent.integrations.map((name, i) => {
                          const url = integrationIcons[name];
                          if (!url) return null;
                          return (
                            <div
                              key={name}
                              className="w-6 h-6 rounded-full bg-[#10141A] border-2 border-[#10141A] flex items-center justify-center"
                              style={{ zIndex: agent.integrations.length - i }}
                              title={name}
                            >
                              <img src={url} alt={name} className="w-3 h-3 object-contain" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                            </div>
                          );
                        })}
                      </div>

                      {/* ROI chip */}
                      <span className="text-[10px] font-semibold text-[#594CE8]">
                        {agent.roi}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
