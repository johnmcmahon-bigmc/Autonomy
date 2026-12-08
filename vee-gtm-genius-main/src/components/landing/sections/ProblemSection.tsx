import { useRef, useState, useEffect } from 'react';


function ScrollRevealText({ children, className, delay = 0, style }: { children: React.ReactNode; className?: string; delay?: number; style?: React.CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true); },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={className}
      style={{
        ...style,
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(20px)',
        transition: `opacity 0.7s ease ${delay}s, transform 0.7s ease ${delay}s`,
      }}
    >
      {children}
    </div>
  );
}

export function ProblemSection() {
  return (
    <section id="problem" data-header-theme="dark" className="py-28 px-4" style={{ backgroundColor: '#0C0C1D' }}>
      <div className="container mx-auto max-w-4xl">

        {/* Cinematic headline block */}
        <div className="mb-20">
          <ScrollRevealText>
            <p className="text-corp-violet-white/40 text-xs font-semibold tracking-widest uppercase mb-10">The Problem</p>
          </ScrollRevealText>

          <ScrollRevealText delay={0.05}>
            <h2
              className="font-bold text-corp-violet-white leading-[1.1] mb-8"
              style={{ fontSize: 'clamp(2rem, 4.5vw, 3.5rem)' }}
            >
              GTM alignment{' '}
              <span
                style={{
                  WebkitTextFillColor: 'transparent',
                  backgroundImage: 'linear-gradient(90deg, #594CE8 0%, #594CE8 100%)',
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                }}
              >
                shouldn&apos;t be this hard.
              </span>
            </h2>
          </ScrollRevealText>

          <div className="space-y-6 border-l-2 pl-8" style={{ borderColor: 'rgba(217,35,217,0.25)' }}>
            <ScrollRevealText delay={0.1}>
              <p className="text-corp-violet-white/55 text-lg leading-relaxed">
                Companies are rushing to build AI agents.
              </p>
            </ScrollRevealText>

            <ScrollRevealText delay={0.18}>
              <p className="text-corp-violet-white/75 text-xl font-medium leading-relaxed">
                But GTM signals live everywhere.<br />
                <span className="text-corp-violet-white/45 text-base font-normal">CRM. Product. Market. Docs.</span>
              </p>
            </ScrollRevealText>

            <ScrollRevealText delay={0.26}>
              <p className="text-corp-violet-white/55 text-lg leading-relaxed">
                Context fragments.<br />
                Automation breaks.
              </p>
            </ScrollRevealText>

            <ScrollRevealText delay={0.34}>
              <p
                className="text-lg leading-relaxed font-medium"
                style={{
                  WebkitTextFillColor: 'transparent',
                  backgroundImage: 'linear-gradient(90deg, #594CE8 0%, #594CE8 100%)',
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                }}
              >
                So most &ldquo;agents&rdquo; become experiments &mdash;<br />
                not an agentic operating system.
              </p>
            </ScrollRevealText>

            <ScrollRevealText delay={0.42}>
              <p className="text-corp-violet-white/40 text-base leading-relaxed italic">
                Meanwhile the signals that drive revenue are missed.
              </p>
            </ScrollRevealText>
          </div>
        </div>

        {/* Single high-impact stat */}
        <ScrollRevealText delay={0.5} className="mt-16 text-center">
          <div
            className="text-7xl font-black mb-4"
            style={{
              WebkitTextFillColor: 'transparent',
              backgroundImage: 'linear-gradient(135deg, #594CE8 0%, #594CE8 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
            }}
          >
            $1T
          </div>
          <p className="text-corp-violet-white/55 text-lg max-w-sm mx-auto leading-relaxed">
            lost annually to wasted spend and broken GTM alignment.
          </p>
          <p className="text-corp-violet-white/25 text-xs font-semibold tracking-widest uppercase mt-3">
            &mdash; Harvard Business Review
          </p>
        </ScrollRevealText>
      </div>
    </section>
  );
}
