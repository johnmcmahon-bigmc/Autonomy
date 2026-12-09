import { useRef, useState, useEffect } from 'react';
import { Mail } from "@/components/icons/ds";
import { getIntegrationIcon } from '@/lib/integrationIcons';

const steps = [
  {
    number: '01',
    title: 'Signal',
    tagline: 'Any trigger across your stack.',
    lines: [
      'From closed-lost deals in HubSpot to feature ships in Jira.',
      'Every GTM signal is captured in real-time — no market movement goes unnoticed.',
    ],
    logos: ['Linear', 'Jira', 'Productboard', 'ProdPad', 'HubSpot', 'Anthropic', 'Vee'],
    color: '#594CE8',
  },
  {
    number: '02',
    title: 'Think',
    tagline: 'AI that understands context.',
    lines: [
      'Agentic models parse raw data into strategic intelligence —',
      'research, talking points, competitive teardowns. Vee identifies exactly what matters.',
    ],
    logos: ['Anthropic', 'OpenAI', 'Gemini', 'Clay'],
    color: '#0D4BA8',
  },
  {
    number: '03',
    title: 'Create',
    tagline: 'Assets built automatically.',
    lines: [
      'Vee generates video via HeyGen, slides via Gamma, or drafts documents and talking points.',
      'Every output is tailored to your workflow and ready to use.',
    ],
    logos: ['HeyGen', 'Gamma', 'OpenAI', 'Anthropic'],
    color: '#594CE8',
  },
  {
    number: '04',
    title: 'Gate',
    tagline: 'You define the autonomy.',
    lines: [
      'Human-in-the-loop for high-stakes approvals. Full autonomy for high-speed execution.',
      'You remain the architect; the agents do the legwork.',
    ],
    logos: ['Slack', 'Teams', 'Email', 'Notion'],
    color: '#c9201d',
  },
  {
    number: '05',
    title: 'Deliver',
    tagline: 'Output lands where your teams work.',
    lines: [
      'Results are pushed directly to Slack, Teams, Notion, Confluence, or HubSpot.',
      'Zero manual handoffs. Strategy executes itself.',
    ],
    logos: ['Slack', 'Teams', 'Notion', 'Confluence', 'HubSpot', 'Vee'],
    color: '#52c49d',
  },
];

// Maps any name we pass to integrationIcons key
const iconKeyMap: Record<string, string> = {
  Anthropic: 'https://cdn.simpleicons.org/anthropic',
  Clay: 'https://cdn.simpleicons.org/clay',
};

function getLogoUrl(name: string): string | null {
  if (iconKeyMap[name]) return iconKeyMap[name];
  return getIntegrationIcon(name) || null;
}

function LogoChip({ name }: { name: string }) {
  const [errored, setErrored] = useState(false);
  const src = getLogoUrl(name);
  const isEmail = name === 'Email';

  return (
    <div
      title={name}
      className="flex items-center justify-center rounded-ds-8 flex-shrink-0"
      style={{
        width: 30,
        height: 30,
        background: 'white',
        border: '1px solid rgba(0,0,0,0.08)',
        boxShadow: '0 1px 3px rgba(0,0,0,0.07)',
      }}
    >
      {isEmail || errored ? (
        <Mail className="h-3.5 w-3.5 text-muted-foreground" />
      ) : (
        <img
          src={src!}
          alt={name}
          className="w-4 h-4 object-contain"
          onError={() => setErrored(true)}
        />
      )}
    </div>
  );
}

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
        transition: `opacity 0.6s ease ${delay}s, transform 0.6s ease ${delay}s`,
      }}
    >
      {children}
    </div>
  );
}

export function SolutionSection() {
  return (
    <section id="solution" data-header-theme="light" className="py-28 px-4 bg-white">
      <div className="container mx-auto max-w-5xl">

        {/* Heading */}
        <ScrollRevealItem>
          <div className="text-center mb-16">
            <p className="text-primary/60 text-xs font-semibold tracking-widest uppercase mb-4">How It Works</p>
            <h2 className="text-4xl sm:text-5xl font-bold text-foreground mb-6 leading-tight">
              Strategy sets the direction.{' '}
              <span
                style={{
                  WebkitTextFillColor: 'transparent',
                  backgroundImage: 'linear-gradient(90deg, #594CE8 0%, #594CE8 100%)',
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                }}
              >
                Agents run the mission.
              </span>
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
              Wire up any signal to any action — in minutes. Vee's visual canvas watches your entire GTM stack and turns data into coordinated execution. No code. No consultants.
            </p>
          </div>
        </ScrollRevealItem>

        {/* Step cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {steps.map((step, i) => (
            <ScrollRevealItem key={step.number} delay={i * 0.08}>
              <div
                className="rounded-ds-16 p-8 border border-border relative overflow-hidden hover:shadow-card transition-all duration-300 h-full flex flex-col"
                style={{ background: `linear-gradient(135deg, #ffffff 0%, ${step.color}08 100%)` }}
              >
                {/* Ghost number — decorative */}
                <span
                  className="absolute -top-2 right-4 text-[7rem] font-black leading-none select-none pointer-events-none"
                  style={{ color: `${step.color}0C` }}
                >
                  {step.number}
                </span>

                {/* Step pill */}
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-bold tracking-widest uppercase px-2.5 py-1 rounded-full mb-5 self-start"
                  style={{ background: `${step.color}14`, color: step.color }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ background: step.color }}
                  />
                  {step.number}
                </span>

                {/* Title */}
                <h3 className="text-2xl font-bold text-foreground mb-1">{step.title}</h3>

                {/* Tagline */}
                <p className="text-sm font-semibold text-foreground/60 mb-3">{step.tagline}</p>

                {/* Body lines */}
                <div className="mb-6 flex-1">
                  {step.lines.map((line, li) => (
                    <p key={li} className="text-sm text-muted-foreground leading-relaxed">{line}</p>
                  ))}
                </div>

                {/* Logo strip */}
                <div className="flex items-center gap-2 flex-wrap">
                  {step.logos.map((name) => (
                    <LogoChip key={name} name={name} />
                  ))}
                </div>
              </div>
            </ScrollRevealItem>
          ))}
        </div>
      </div>
    </section>
  );
}
