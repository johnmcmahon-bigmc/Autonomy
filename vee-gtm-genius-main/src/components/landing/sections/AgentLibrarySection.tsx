import { useRef, useState, useEffect } from 'react';
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';

const CARDS = [
  {
    name: 'The Win-Back Engine',
    desc: 'When a Jira epic ships, find closed-lost deals that match and draft personalised win-back emails.',
    score: 248,
    direction: 'Prod → Sales',
    trigger: 'Webhook',
    dirColor: '#52c49d',
    gifSrc: '', // TODO: '/previews/win-back-engine.gif'
  },
  {
    name: 'The Launch Pilot',
    desc: 'When a launch is created, generate a multi-channel launch checklist and distribute to GTM.',
    score: 246,
    direction: 'Prod → Mktg',
    trigger: 'Webhook',
    dirColor: '#594CE8',
    gifSrc: '', // TODO: '/previews/launch-pilot.gif'
  },
  {
    name: 'The Revenue Sentinel',
    desc: 'Monitor Stripe and HubSpot for churn risk signals and generate a risk summary.',
    score: 244,
    direction: 'Cross-func',
    trigger: 'Event',
    dirColor: '#594CE8',
    gifSrc: '', // TODO: '/previews/revenue-sentinel.gif'
  },
  {
    name: 'The Loss Analyst',
    desc: 'Summarise closed-lost themes from HubSpot and surface insights to Product.',
    score: 244,
    direction: 'Sales → Prod',
    trigger: 'Schedule',
    dirColor: '#52c49d',
    gifSrc: '', // TODO: '/previews/loss-analyst.gif'
  },
];

function ScrollReveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVisible(true); }, { threshold: 0.12 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(24px)',
        transition: `opacity 0.65s ease ${delay}s, transform 0.65s ease ${delay}s`,
      }}
    >
      {children}
    </div>
  );
}

function StarCard({ card, delay }: { card: typeof CARDS[0]; delay: number }) {
  const [hovered, setHovered] = useState(false);

  return (
    <ScrollReveal delay={delay}>
      <div
        className="relative rounded-ds-16 p-6 border flex flex-col gap-4 hover:shadow-card transition-shadow cursor-pointer"
        style={{ background: '#fff', borderColor: 'rgba(0,0,0,0.07)' }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {/* Card content */}
        <div className="flex items-start justify-between gap-3">
          <p className="font-semibold text-foreground text-sm leading-snug">{card.name}</p>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">{card.desc}</p>

        {/* Value score */}
        <div>
          <div className="flex justify-between items-center mb-1">
            <span className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">Value Score</span>
            <span className="text-sm font-bold text-foreground">{card.score}</span>
          </div>
          <div className="h-1 rounded-full bg-[#F5F3FF] overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${(card.score / 300) * 100}%`,
                background: 'linear-gradient(90deg, #594CE8 0%, #594CE8 100%)',
              }}
            />
          </div>
        </div>

        {/* Tags */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
              style={{ background: `${card.dirColor}18`, color: card.dirColor }}
            >
              {card.direction}
            </span>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#F5F3FF] text-muted-foreground">
              {card.trigger}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-6 h-3.5 rounded-full bg-primary flex-shrink-0" />
            <span className="text-[10px] text-primary font-medium">Active</span>
          </div>
        </div>

        {/* Hover overlay */}
        {hovered && (
          <div
            className="absolute inset-0 rounded-ds-16 overflow-hidden flex items-center justify-center transition-opacity"
            style={{ background: 'rgba(12,12,29,0.92)', backdropFilter: 'blur(4px)' }}
          >
            {card.gifSrc ? (
              <img
                src={card.gifSrc}
                alt={`${card.name} preview`}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="text-center px-4">
                <div
                  className="h-10 w-10 rounded-full flex items-center justify-center mx-auto mb-3"
                  style={{ border: '1px solid rgba(167,139,250,0.3)', background: 'rgba(124,58,237,0.15)' }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                    <path d="M8 5v14l11-7L8 5z" fill="rgba(167,139,250,0.8)" />
                  </svg>
                </div>
                <p className="text-corp-violet-white/60 text-xs font-medium">{card.name}</p>
                <p className="text-corp-violet-white/30 text-[10px] mt-1">Preview coming soon</p>
              </div>
            )}
          </div>
        )}
      </div>
    </ScrollReveal>
  );
}

export function AgentLibrarySection() {
  return (
    <section id="agent-library" data-header-theme="light" className="py-28 px-4 bg-white">
      <div className="container mx-auto max-w-6xl">
        {/* Heading */}
        <ScrollReveal className="text-center mb-16">
          <div className="inline-flex items-center gap-2 mb-5 px-3 py-1.5 rounded-full border border-primary/20 bg-primary/5">
            <CustomBoltIcon className="h-3 w-3" color="currentColor" />
            <span className="text-xs font-semibold tracking-widest uppercase text-primary/70">Pre-built agent library</span>
          </div>
          <h2 className="text-4xl sm:text-5xl font-bold text-foreground mb-6 leading-tight">
            Your best GTM playbooks.{' '}
            <span
              style={{
                WebkitTextFillColor: 'transparent',
                backgroundImage: 'linear-gradient(90deg, #594CE8 0%, #594CE8 100%)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
              }}
            >
              Now running themselves.
            </span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Vee includes a growing library of pre-built agents — autonomous workflows that watch your tools and take action.
            Deploy one in seconds. Or customise it for your stack.
          </p>
        </ScrollReveal>

        {/* Card grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {CARDS.map((card, i) => (
            <StarCard key={card.name} card={card} delay={0.1 + i * 0.08} />
          ))}
        </div>

        {/* Ghost bottom row hint */}
        <ScrollReveal delay={0.5} className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="rounded-ds-16 h-16 border"
              style={{
                background: 'rgba(124,58,237,0.03)',
                borderColor: 'rgba(124,58,237,0.08)',
                opacity: 1 - i * 0.22,
              }}
            />
          ))}
        </ScrollReveal>
      </div>
    </section>
  );
}
