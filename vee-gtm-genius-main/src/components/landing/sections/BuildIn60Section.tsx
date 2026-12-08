import { useRef, useState, useEffect } from 'react';
import { getIntegrationIcon } from '@/lib/integrationIcons';

function ScrollReveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVisible(true); }, { threshold: 0.1 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return (
    <div ref={ref} className={className} style={{
      opacity: visible ? 1 : 0,
      transform: visible ? 'translateY(0)' : 'translateY(20px)',
      transition: `opacity 0.65s ease ${delay}s, transform 0.65s ease ${delay}s`,
    }}>
      {children}
    </div>
  );
}

// ── Step visuals (pure HTML/CSS mockups) ─────────────────────────────────────

function InputMockup() {
  return (
    <div className="rounded-ds-12 p-3 text-xs" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)' }}>
      <span className="text-corp-violet-white/35">Build an agent that </span>
      <span className="text-corp-violet-white/70">drafts a launch brief when a Jira Epic is marked 'Done'</span>
      <span className="inline-block w-0.5 h-3.5 ml-0.5 bg-[#594CE8] align-middle animate-pulse" />
    </div>
  );
}

function NodeFlowMockup() {
  const nodes = [
    { label: 'Jira', sub: 'Trigger', color: '#0D4BA8' },
    { label: 'Vee AI', sub: 'Think', color: '#594CE8' },
    { label: 'Google Docs', sub: 'Create', color: '#52c49d' },
  ];
  return (
    <div className="flex items-center gap-2">
      {nodes.map((n, i) => (
        <div key={n.label} className="flex items-center gap-2">
          <div className="rounded-ds-8 px-3 py-2 text-center min-w-[80px]" style={{ background: `${n.color}18`, border: `1px solid ${n.color}35` }}>
            <p className="text-[11px] font-semibold" style={{ color: n.color }}>{n.label}</p>
            <p className="text-[9px] text-corp-violet-white/35 mt-0.5">{n.sub}</p>
          </div>
          {i < nodes.length - 1 && (
            <div className="flex items-center gap-0.5">
              <div className="h-px w-6" style={{ background: 'rgba(124,58,237,0.5)' }} />
              <div className="w-0 h-0 border-t-[4px] border-b-[4px] border-l-[6px] border-t-transparent border-b-transparent" style={{ borderLeftColor: 'rgba(124,58,237,0.5)' }} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function IntegrationsMockup() {
  const logos = ['HubSpot', 'Slack', 'Jira', 'Linear'];
  return (
    <div className="flex items-center gap-3">
      {logos.map(name => (
        <div key={name} className="flex flex-col items-center gap-1.5">
          <div className="rounded-ds-8 p-2" style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
            <img src={getIntegrationIcon(name)} alt={name} className="h-6 w-6 object-contain" />
          </div>
          <div className="flex items-center gap-1">
            <div className="h-1.5 w-1.5 rounded-full bg-[#52c49d]" />
            <span className="text-[9px] text-corp-violet-white/40">Connected</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function ApprovalToggleMockup() {
  return (
    <div className="rounded-ds-12 p-4 flex items-center justify-between gap-4" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
      <div>
        <p className="text-xs font-semibold text-corp-violet-white/80">Human approval required</p>
        <p className="text-[10px] text-corp-violet-white/35 mt-0.5">Agent pauses and waits for your sign-off</p>
      </div>
      {/* Toggle ON */}
      <div className="relative h-6 w-11 rounded-full flex items-center px-0.5 shrink-0" style={{ background: 'linear-gradient(90deg, #594CE8, #594CE8)' }}>
        <div className="h-5 w-5 rounded-full bg-white shadow-card ml-auto" />
      </div>
    </div>
  );
}

function DeployMockup() {
  return (
    <div className="flex items-center gap-4">
      <div className="rounded-ds-8 px-5 py-2 text-xs font-semibold text-corp-violet-white" style={{ background: 'linear-gradient(90deg, #594CE8 0%, #594CE8 100%)' }}>
        Deploy agent
      </div>
      <div className="flex items-center gap-2 rounded-ds-8 px-4 py-2" style={{ background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.25)' }}>
        <div className="h-2 w-2 rounded-full bg-[#52c49d] animate-pulse" />
        <span className="text-xs font-semibold text-[#52c49d]">Active</span>
      </div>
    </div>
  );
}

// ── Steps config ─────────────────────────────────────────────────────────────

const STEPS = [
  {
    time: '0:00',
    title: 'Describe your workflow',
    desc: 'Type a plain-language request — no code, no forms, no templates.',
    visual: <InputMockup />,
  },
  {
    time: '0:15',
    title: 'Vee generates the flow',
    desc: 'Vee AI maps your intent to a node graph: trigger, think, create, deliver.',
    visual: <NodeFlowMockup />,
  },
  {
    time: '0:30',
    title: 'Connect your tools',
    desc: 'Your existing stack snaps in. HubSpot, Slack, Jira, Linear — already authorised.',
    visual: <IntegrationsMockup />,
  },
  {
    time: '0:45',
    title: 'Set approval gates',
    desc: 'Keep humans in the loop where it matters. Toggle on, output waits for your sign-off.',
    visual: <ApprovalToggleMockup />,
  },
  {
    time: '0:60',
    title: 'Agent goes live',
    desc: 'One click to deploy. Your agent watches, thinks, and acts — around the clock.',
    visual: <DeployMockup />,
  },
];

// ── Component ────────────────────────────────────────────────────────────────

export function BuildIn60Section() {
  return (
    <section id="how-it-works" data-header-theme="dark" className="py-24 px-4" style={{ backgroundColor: '#0C0C1D' }}>
      <div className="container mx-auto max-w-5xl">

        {/* Heading */}
        <ScrollReveal className="text-center mb-20">
          <p className="text-corp-violet-white/40 text-xs font-semibold tracking-widest uppercase mb-4">How It Works</p>
          <h2 className="text-4xl sm:text-5xl font-bold text-corp-violet-white mb-5 leading-tight">
            Build your first agent{' '}
            <span
              style={{
                WebkitTextFillColor: 'transparent',
                backgroundImage: 'linear-gradient(90deg, #594CE8 0%, #594CE8 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
              }}
            >
              in 60 seconds.
            </span>
          </h2>
          <p className="text-lg text-corp-violet-white/50 max-w-xl mx-auto">No code. No setup. No waiting.</p>
        </ScrollReveal>

        {/* Timeline */}
        <div className="relative">
          {/* Continuous vertical line */}
          <div
            className="absolute left-[52px] top-6 bottom-6 w-px hidden sm:block"
            style={{ background: 'linear-gradient(to bottom, rgba(124,58,237,0.0), rgba(124,58,237,0.35) 15%, rgba(124,58,237,0.35) 85%, rgba(124,58,237,0.0))' }}
          />

          <div className="space-y-12">
            {STEPS.map((step, i) => (
              <ScrollReveal key={step.time} delay={i * 0.1}>
                <div className="flex gap-6 sm:gap-10 items-start">

                  {/* Left: time badge + step dot */}
                  <div className="flex flex-col items-center gap-2 shrink-0 w-[52px]">
                    <div
                      className="rounded-full px-2.5 py-1 text-[10px] font-bold tracking-wider"
                      style={{ background: 'rgba(124,58,237,0.15)', color: 'rgba(167,139,250,0.9)', border: '1px solid rgba(124,58,237,0.25)' }}
                    >
                      {step.time}
                    </div>
                    <div className="h-3 w-3 rounded-full border-2 z-10" style={{ background: '#0C0C1D', borderColor: 'rgba(124,58,237,0.6)' }} />
                  </div>

                  {/* Right: text + visual */}
                  <div className="flex-1 pb-2">
                    <div className="flex flex-col lg:flex-row lg:items-center gap-6">
                      {/* Text */}
                      <div className="lg:w-56 shrink-0">
                        <p className="text-corp-violet-white font-semibold text-base mb-1.5">{step.title}</p>
                        <p className="text-corp-violet-white/45 text-sm leading-relaxed">{step.desc}</p>
                      </div>
                      {/* Visual mockup */}
                      <div
                        className="flex-1 rounded-ds-12 p-4 flex items-center"
                        style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.07)' }}
                      >
                        {step.visual}
                      </div>
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
