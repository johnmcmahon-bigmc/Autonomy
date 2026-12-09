import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight } from "@/components/icons/ds";
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';
import ParticleGalaxy from '@/components/horizons/ParticleGalaxy';

// ── Thoughts section data ────────────────────────────────────────────────────
const STRATEGY_ARTICLES = [
  { title: 'Why Alignment is the New Growth Hack: The Trillion-Dollar Secret GTM Leaders Are Missing', href: '/articles/strategy/why-alignment-is-the-new-growth-hack' },
  { title: 'Humans on the Loop: A TOM for 2026', href: '/articles/strategy/humans-on-the-loop-tom' },
  { title: 'Humans on the Loop: The 100x Organisation', href: '/articles/strategy/humans-on-the-loop-100x' },
  { title: 'Humans on the Loop: SaaS to Agent-Led Economics', href: '/articles/strategy/humans-on-the-loop-saas' },
];

const SIGNALS_ARTICLES = [
  { title: 'Lost in Translation: Why Product Marketing should be your company\'s ultimate superpower', href: '/articles/signals/lost-in-translation' },
  { title: 'The Interface Everything', href: '/articles/signals/the-interface-everything' },
  { title: 'Generative AI in Product Management', href: '/articles/signals/generative-ai-product-management' },
];

// ── Stars data (deterministic) ───────────────────────────────────────────────
const STARS = [
  { w: 2.95, h: 2.15, top: 2.52,  left: 95.06, op: 0.47, delay: 1.44, dur: 2.49 },
  { w: 2.47, h: 1.99, top: 31.34, left: 95.52, op: 0.64, delay: 1.57, dur: 2.96 },
  { w: 2.97, h: 1.09, top: 47.84, left: 50.06, op: 0.59, delay: 0.76, dur: 2.33 },
  { w: 1.19, h: 1.12, top: 27.93, left: 16.21, op: 0.56, delay: 1.70, dur: 3.43 },
  { w: 1.93, h: 2.60, top: 5.50,  left: 12.16, op: 0.62, delay: 0.29, dur: 3.63 },
  { w: 2.84, h: 2.50, top: 16.97, left: 68.34, op: 0.20, delay: 1.41, dur: 2.68 },
  { w: 2.94, h: 2.43, top: 45.01, left: 13.51, op: 0.49, delay: 1.57, dur: 3.21 },
  { w: 1.55, h: 1.66, top: 49.08, left: 65.81, op: 0.27, delay: 2.85, dur: 3.31 },
  { w: 1.04, h: 2.17, top: 35.93, left: 80.86, op: 0.79, delay: 2.83, dur: 2.85 },
  { w: 2.56, h: 1.03, top: 15.42, left: 27.74, op: 0.73, delay: 0.68, dur: 2.24 },
  { w: 1.85, h: 1.48, top: 3.27,  left: 94.83, op: 0.77, delay: 1.53, dur: 3.39 },
  { w: 1.71, h: 2.22, top: 17.25, left: 29.49, op: 0.67, delay: 2.89, dur: 3.37 },
  { w: 1.92, h: 2.51, top: 3.57,  left: 91.11, op: 0.74, delay: 0.67, dur: 2.59 },
  { w: 2.76, h: 1.50, top: 40.11, left: 65.85, op: 0.79, delay: 0.48, dur: 3.15 },
  { w: 2.53, h: 2.27, top: 45.61, left: 93.41, op: 0.42, delay: 1.07, dur: 3.77 },
  { w: 2.32, h: 2.90, top: 47.24, left: 33.66, op: 0.78, delay: 1.96, dur: 3.21 },
  { w: 1.93, h: 2.81, top: 17.81, left: 31.16, op: 0.38, delay: 2.38, dur: 2.48 },
  { w: 2.00, h: 1.50, top: 9.75,  left: 71.86, op: 0.22, delay: 0.45, dur: 2.45 },
  { w: 1.33, h: 2.33, top: 46.59, left: 14.71, op: 0.23, delay: 2.81, dur: 3.26 },
  { w: 2.17, h: 2.94, top: 25.00, left: 8.48,  op: 0.59, delay: 2.01, dur: 3.47 },
  { w: 1.35, h: 1.26, top: 49.48, left: 85.16, op: 0.69, delay: 0.77, dur: 2.85 },
  { w: 1.47, h: 1.87, top: 9.58,  left: 66.21, op: 0.69, delay: 1.07, dur: 3.70 },
  { w: 2.95, h: 2.24, top: 11.81, left: 75.23, op: 0.54, delay: 2.09, dur: 2.85 },
  { w: 1.45, h: 2.36, top: 12.12, left: 40.66, op: 0.49, delay: 1.02, dur: 3.29 },
  { w: 1.38, h: 1.43, top: 1.39,  left: 94.50, op: 0.63, delay: 2.96, dur: 2.45 },
  { w: 2.59, h: 2.28, top: 32.51, left: 46.59, op: 0.79, delay: 0.78, dur: 3.36 },
  { w: 1.20, h: 1.08, top: 40.13, left: 64.85, op: 0.79, delay: 1.65, dur: 2.29 },
  { w: 1.98, h: 1.23, top: 33.88, left: 77.64, op: 0.28, delay: 1.96, dur: 3.45 },
  { w: 1.83, h: 1.39, top: 2.22,  left: 42.57, op: 0.60, delay: 1.87, dur: 2.57 },
  { w: 2.87, h: 2.52, top: 9.43,  left: 36.68, op: 0.31, delay: 2.43, dur: 3.78 },
];

// ── Page ─────────────────────────────────────────────────────────────────────
export default function Horizons() {
  const roadmapRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: roadmapRef,
    offset: ['start end', 'end start'],
  });
  const parallaxY = useTransform(scrollYProgress, [0, 1], ['-15%', '15%']);

  return (
    <div className="min-h-screen font-jakarta antialiased" style={{ backgroundColor: '#10141A' }}>
      <PublicHeader />

      {/* ══ SECTION 1: HERO ══════════════════════════════════════════════════ */}
      <section
        data-header-theme="dark"
        className="relative pt-28 pb-12 px-4 sm:px-6 flex flex-col items-center justify-start overflow-hidden"
        style={{
          height: '100vh',
          backgroundColor: '#323052',
          backgroundImage: "url('/agents-hero-bg.svg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center top',
          backgroundRepeat: 'no-repeat',
        }}
      >
        {/* 3D particle galaxy — fills the entire hero section */}
        <ParticleGalaxy />

        {/* Text — sits above the galaxy with z-10 */}
        <div className="relative z-10 max-w-5xl mx-auto text-center w-full">
          <h1
            className="text-4xl sm:text-5xl lg:text-6xl text-corp-violet-white tracking-tight leading-[1.08] mb-4"
            style={{ fontWeight: 100 }}
          >
            Horizons
          </h1>
          <p className="text-corp-violet-white/70 text-base max-w-lg mx-auto flex justify-center gap-6">
            <a href="#changelog" className="hover:text-corp-violet-white transition-colors">Changelog</a>
            <a href="#roadmap" className="hover:text-corp-violet-white transition-colors">Roadmap</a>
            <a href="#thoughts" className="hover:text-corp-violet-white transition-colors">Thoughts</a>
          </p>
        </div>
      </section>

      {/* ══ SECTION 2: NOW (CHANGELOG) ═══════════════════════════════════════ */}
      <section
        data-header-theme="dark"
        className="py-16 px-4 sm:px-6"
        style={{
          background: 'rgb(8, 9, 12)',
          backdropFilter: 'blur(20px)',
          boxShadow: '0 1px 40px rgba(0,0,0,0.15)',
          paddingTop: '100px',
        }}
      >
        <div className="max-w-5xl mx-auto">
          <div className="flex items-baseline gap-3 mb-8" id="changelog">
            <h2 className="text-2xl font-bold text-corp-violet-white">Now</h2>
            <span className="text-xs text-corp-violet-white/30 uppercase tracking-widest font-semibold">Changelog</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CHANGELOG_TILES.map((tile, i) => (
              <motion.div
                key={tile.href}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: i * 0.07 }}
              >
                <a
                  className="group relative block rounded-ds-12 overflow-hidden border border-white/[0.08] hover:border-[#0D4BA8]/30 transition-all duration-300"
                  href={tile.href}
                  style={{
                    height: '350px',
                    background: 'linear-gradient(145deg, rgba(99,102,241,0.06) 0%, rgba(139,92,246,0.03) 100%)',
                    backgroundImage: `url(${tile.image})`,
                    backgroundSize: 'cover',
                    backgroundRepeat: 'no-repeat',
                    backgroundPosition: '-100px -130px',
                  }}
                >
                  {/* Dark gradient overlay so text stays readable */}
                  <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/80" />
                  <div className="relative p-6" style={{ paddingTop: '150px' }}>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-bold text-[#0D4BA8] uppercase tracking-widest">{tile.tag}</span>
                      <ArrowRight className="h-4 w-4 text-corp-violet-white/20 group-hover:text-[#0D4BA8] group-hover:translate-x-1 transition-all" />
                    </div>
                    <h3 className="text-xl font-bold text-corp-violet-white mb-2">{tile.month}</h3>
                    <p className="text-sm text-corp-violet-white/60 leading-relaxed">{tile.summary}</p>
                  </div>
                </a>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ SECTION 3: NEXT (ROADMAP) ════════════════════════════════════════ */}
      <section data-header-theme="dark" className="relative overflow-hidden" style={{ backgroundColor: '#10141A' }}>
        <div className="max-w-5xl mx-auto px-4 sm:px-6"
          style={{
            marginTop: '50px',
            borderTop: '1px solid rgba(255,255,255,0.1)',
            paddingTop: '50px',
          }}
        >
          <div className="flex items-baseline gap-3 mb-8" id="roadmap">
            <h2 className="text-2xl font-bold text-corp-violet-white">Next</h2>
            <span className="text-xs text-corp-violet-white/30 uppercase tracking-widest font-semibold">Roadmap</span>
          </div>
        </div>

        {/* Full-viewport parallax gradient */}
        <div ref={roadmapRef} className="relative overflow-hidden" style={{ height: '100vh' }}>
          <motion.div
            className="absolute inset-0"
            style={{
              y: parallaxY,
              background: 'linear-gradient(rgb(8,9,11) 0%, rgb(8,9,11) 15%, rgb(59,7,100) 30%, rgb(109,40,217) 45%, rgb(168,85,247) 55%, rgb(236,72,153) 65%, rgb(249,115,22) 78%, rgb(251,191,36) 88%, rgb(254,243,199) 100%)',
            }}
          />

          {/* Horizon line */}
          <div className="absolute left-0 right-0 bottom-[22%] h-px z-10"
            style={{ background: 'linear-gradient(90deg, transparent 5%, rgba(251,191,36,0.5) 50%, transparent 95%)' }}
          />

          {/* Sun glow */}
          <div className="absolute left-1/2 -translate-x-1/2 bottom-[18%] w-48 h-48 rounded-full z-10"
            style={{
              background: 'radial-gradient(circle, rgb(251,191,36) 0%, rgb(249,115,22) 40%, rgb(236,158,72) 80%, transparent 100%)',
              filter: 'blur(18px)',
              opacity: 0.7,
            }}
          />

          {/* Stars */}
          {STARS.map((s, i) => (
            <div
              key={i}
              className="absolute rounded-full bg-white animate-pulse"
              style={{
                width: `${s.w}px`,
                height: `${s.h}px`,
                top: `${s.top}%`,
                left: `${s.left}%`,
                opacity: s.op,
                animationDelay: `${s.delay}s`,
                animationDuration: `${s.dur}s`,
              }}
            />
          ))}

          {/* Content */}
          <div className="relative max-w-4xl mx-auto text-center z-10 flex flex-col items-center justify-center h-full px-4">
            <h2
              className="text-4xl sm:text-5xl text-corp-violet-white mb-3 drop-shadow-card"
              style={{ fontWeight: 100 }}
            >
              Next Horizon:{' '}
              <span className="font-bold text-transparent bg-clip-text bg-gradient-to-r from-[#E1DBFF] to-[#594CE8]">
                Agentic Integrations
              </span>
            </h2>
            <p className="text-corp-violet-white/50 text-base max-w-xl mx-auto mb-10">
              Expanding the Vee ecosystem with native, AI-powered integrations.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              {ROADMAP_ITEMS.map((item, i) => (
                <a
                  key={item.href}
                  className="group flex items-center gap-3 px-6 py-4 rounded-ds-12 border border-white/20 bg-white/10 backdrop-blur-sm hover:bg-white/20 transition-all"
                  href={item.href}
                >
                  <span className="text-2xl font-bold text-corp-violet-white">{i + 1}.</span>
                  <span className="text-lg font-semibold text-corp-violet-white">{item.label}</span>
                  <ArrowRight className="h-4 w-4 text-corp-violet-white/40 group-hover:text-corp-violet-white group-hover:translate-x-1 transition-all" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ══ SECTION 4: THOUGHTS ══════════════════════════════════════════════ */}
      <section
        data-header-theme="dark"
        className="py-20 px-4 sm:px-6"
        id="thoughts"
        style={{ backgroundColor: '#10141A' }}
      >
        <div className="max-w-5xl mx-auto"
          style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '50px' }}
        >
          {/* Strategy */}
          <div className="mb-14">
            <div className="flex items-baseline gap-3 mb-8">
              <h2 className="text-2xl font-bold text-corp-violet-white">Later</h2>
              <span className="text-xs text-corp-violet-white/30 uppercase tracking-widest font-semibold">Strategy</span>
            </div>
            <div className="space-y-0">
              {STRATEGY_ARTICLES.map((a) => (
                <a
                  key={a.href}
                  href={a.href}
                  className="group flex items-center justify-between py-4 border-b border-white/[0.06] hover:border-white/20 transition-colors"
                >
                  <span className="text-sm text-corp-violet-white/70 group-hover:text-corp-violet-white transition-colors font-medium leading-relaxed pr-6">
                    {a.title}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-corp-violet-white/20 group-hover:text-[#0D4BA8] group-hover:translate-x-0.5 transition-all shrink-0" />
                </a>
              ))}
            </div>
          </div>

          {/* Signals */}
          <div>
            <div className="flex items-baseline gap-3 mb-8">
              <h2 className="text-2xl font-bold text-corp-violet-white">Signals</h2>
              <span className="text-xs text-corp-violet-white/30 uppercase tracking-widest font-semibold">Thought Leadership</span>
            </div>
            <div className="space-y-0">
              {SIGNALS_ARTICLES.map((a) => (
                <a
                  key={a.href}
                  href={a.href}
                  className="group flex items-center justify-between py-4 border-b border-white/[0.06] hover:border-white/20 transition-colors"
                >
                  <span className="text-sm text-corp-violet-white/70 group-hover:text-corp-violet-white transition-colors font-medium leading-relaxed pr-6">
                    {a.title}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-corp-violet-white/20 group-hover:text-[#0D4BA8] group-hover:translate-x-0.5 transition-all shrink-0" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}

// ── Data ──────────────────────────────────────────────────────────────────────
const CHANGELOG_TILES = [
  {
    href: '/changelog/may-2026',
    tag: 'GTM Operating System',
    month: 'May 2026',
    summary: 'GTM HQ command centre, Launch Plan & Insights workspaces with Mission Control, AI-assisted artefacts, daily digest, Gatekeeper × XFlow unified, Apollo native canvas, and PowerPoint generation.',
    image: '/assets/images/changelog/galaxy-may-2026.png',
  },
  {
    href: '/changelog/apr-2026',
    tag: 'Intelligence & Scale',
    month: 'Apr 2026',
    summary: 'Analyse module, flow trace debugger, competitor intelligence orchestrator, ElevenLabs voice synthesis, Twilio SMS & WhatsApp, and LinkedIn social automation.',
    image: '/assets/images/changelog/galaxy-0.png',
  },
  {
    href: '/changelog/mar-2026',
    tag: 'Media & Enablement',
    month: 'Mar 2026',
    summary: 'HeyGen video integration, STAR Registry, Enablement Hub with AI Packs and Buyer Rooms, loop iteration nodes, and per-channel delivery.',
    image: '/assets/images/changelog/galaxy-1.png',
  },
  {
    href: '/changelog/feb-2026',
    tag: 'Governance & Enrichment',
    month: 'Feb 2026',
    summary: 'Human-in-the-loop Gatekeeper nodes, Stripe revenue intelligence, ZoomInfo & Apollo sales enrichment, Zendesk and Intercom support integrations, and Magic Import.',
    image: '/assets/images/changelog/galaxy-2.png',
  },
  {
    href: '/changelog/jan-2026',
    tag: 'Connected Workspace',
    month: 'Jan 2026',
    summary: 'Conversational workspace UX with intelligent intent routing, Productboard and ProdPad syncing, Google Workspace and Outlook integrations, and GTM positioning tools.',
    image: '/assets/images/changelog/galaxy-3.png',
  },
  {
    href: '/changelog/dec-2025',
    tag: 'Intelligence Layer',
    month: 'Dec 2025',
    summary: 'Discover agent marketplace with pre-built templates, agent pipeline architecture, Gemini model support, engineering integrations for Linear, Jira, GitHub, and Azure DevOps.',
    image: '/assets/images/changelog/galaxy-4.png',
  },
  {
    href: '/changelog/nov-2025',
    tag: 'Foundation',
    month: 'Nov 2025',
    summary: 'Visual canvas builder, chat-based agent creation, schedule and webhook triggers, conditional and router logic nodes, plus launch integrations for HubSpot, Stripe, Slack, and OpenAI.',
    image: '/assets/images/changelog/galaxy-5.png',
  },
];

const ROADMAP_ITEMS = [
  { label: 'Cursor Cloud Agent',  href: '/articles/roadmap/cursor-cloud-agent'  },
];
