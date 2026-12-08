import { useRef, useState, useEffect } from 'react';
import { GitBranch, Archive } from "@/components/icons/ds";
import { FlaskConical } from "lucide-react";
import { CustomBoltIcon } from '@/components/stars/canvas/icons/FlowIcons';

const steps = [
  {
    icon: CustomBoltIcon,
    label: 'Trigger',
    color: '#594CE8',
    desc: 'A deal closes. A competitor moves. A product ships. Vee is watching.',
  },
  {
    icon: FlaskConical,
    label: 'Synthesise',
    color: '#0D4BA8',
    desc: 'Data from HubSpot, Linear, Productboard, and your other GTM tools is pulled, processed, and enriched.',
  },
  {
    icon: GitBranch,
    label: 'Orchestrate',
    color: '#594CE8',
    desc: 'Your AI layer drafts, refines, and routes output — through the right channels, to the right people.',
  },
  {
    icon: Archive,
    label: 'Archive',
    color: '#52c49d',
    desc: "Every run is logged, versioned, and stored. Vee remembers so your team doesn't have to.",
  },
];

function ScrollRevealItem({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true); },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(28px)',
        transition: `opacity 0.65s ease ${delay}s, transform 0.65s ease ${delay}s`,
      }}
    >
      {children}
    </div>
  );
}

export function SignalToStrategySection() {
  return (
    <section id="how-it-works" className="py-28 px-4" style={{ backgroundColor: '#0C0C1D' }}>
      <div className="container mx-auto max-w-5xl">
        <ScrollRevealItem>
          <div className="text-center mb-20">
            <p className="text-corp-violet-white/40 text-xs font-semibold tracking-widest uppercase mb-4">How It Works</p>
            <h2 className="text-4xl sm:text-5xl font-bold text-corp-violet-white mb-6 leading-tight">
              From Signal to Strategy.{' '}
              <span
                style={{
                  WebkitTextFillColor: 'transparent',
                  backgroundImage: 'linear-gradient(90deg, #594CE8 0%, #594CE8 100%)',
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                }}
              >
                In Seconds.
              </span>
            </h2>
            <p className="text-lg text-corp-violet-white/50 max-w-2xl mx-auto leading-relaxed">
              Every agent follows the same intelligent pipeline — from the moment something happens, to the moment your team has what they need to act.
            </p>
          </div>
        </ScrollRevealItem>

        {/* Flow steps */}
        <div className="flex flex-col md:flex-row gap-0 relative">
          {steps.map((step, i) => (
            <div key={step.label} className="flex-1 flex flex-col md:flex-row items-stretch">
              <ScrollRevealItem delay={i * 0.13}>
                <div
                  className="rounded-ds-16 p-7 flex flex-col h-full mx-2"
                  style={{
                    background: `linear-gradient(145deg, ${step.color}12 0%, ${step.color}06 100%)`,
                    border: `1px solid ${step.color}28`,
                  }}
                >
                  {/* Step number + icon */}
                  <div className="flex items-center gap-3 mb-4">
                    <div
                      className="w-9 h-9 rounded-ds-12 flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${step.color}22` }}
                    >
                      <step.icon className="h-4 w-4" style={{ color: step.color }} />
                    </div>
                    <span className="text-[10px] font-bold tracking-widest uppercase" style={{ color: step.color }}>
                      {String(i + 1).padStart(2, '0')} / {step.label}
                    </span>
                  </div>
                  <p className="text-corp-violet-white/60 text-sm leading-relaxed flex-1">{step.desc}</p>
                </div>
              </ScrollRevealItem>

              {/* Connector arrow between steps */}
              {i < steps.length - 1 && (
                <div className="hidden md:flex items-center justify-center w-6 shrink-0 self-center">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <path d="M4 10h12M12 6l4 4-4 4" stroke="rgba(255,255,255,0.15)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
