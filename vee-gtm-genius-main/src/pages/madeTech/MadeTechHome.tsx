import { Link, useNavigate } from 'react-router-dom';
import { SignInButton, useUser } from '@clerk/clerk-react';
import { useEffect } from 'react';
import { ArrowRight, Check } from '@/components/icons/ds';
import { MadeTechLayout } from '@/components/marketing/madeTech/MadeTechLayout';
import { ImagePlaceholder } from '@/components/marketing/madeTech/ImagePlaceholder';
import { WestminsterScape } from '@/components/publicServices/WestminsterScape';
import { ScrambleHeadline } from '@/components/publicServices/ScrambleHeadline';
import { HOMEPAGE } from '@/data/publicServicesSite/homepage';
import { USE_CASE_LIST } from '@/data/publicServicesSite/useCases';
import { FEATURES } from '@/lib/features';
import agentFlowsAsset from '@/assets/agent-flows.png.asset.json';
import saasToAutonomousAsset from '@/assets/saas-to-autonomous.png.asset.json';
import heroVideoAsset from '@/assets/hero-video.mp4.asset.json';
import londonSkylineAsset from '@/assets/london-skyline.png.asset.json';
import platformLifecycleAsset from '@/assets/platform-lifecycle.png.asset.json';
import whyMadeTechAsset from '@/assets/why-made-tech.png.asset.json';


export default function MadeTechHome() {
  const { user, isLoaded } = useUser();
  const navigate = useNavigate();

  // PRD 11 — signed-in users default straight into the Public Sector product.
  useEffect(() => {
    if (isLoaded && user && FEATURES.PUBLIC_SECTOR_DEFAULT_AUTH_ROUTE) {
      navigate('/public-services', { replace: true });
    }
  }, [isLoaded, user, navigate]);
  return (
    <MadeTechLayout meta={HOMEPAGE.meta}>
      {/* ── Hero ──────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-[#0F766E]/[0.06] via-white to-white pointer-events-none" />
        {/* 3D Westminster particle scape — full-bleed hero visual. Camera
            starts elevated (~24°) looking down over the estate and settles
            to the straight-on riverfront view as the page scrolls ~40% of a
            viewport height (see WestminsterScape). Height is kept to ~66vh
            so the headline below clears the fold on load. */}
        {/* data-hero-rev is a deploy diagnostic: inspect this element on the
            live site — if the marker is present but the hero looks old, the
            problem is browser cache; if it's absent, the deploy isn't
            building from this repo's main. Bump the value when re-delivering
            hero changes so each deploy is distinguishable. */}
        <div data-hero-rev="653" className="relative w-full h-[58vh] sm:h-[64vh] lg:h-[66vh] min-h-[440px] max-h-[720px]">
          <WestminsterScape />
        </div>
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-2 pb-14 lg:pb-20">
          <div className="relative z-10 max-w-3xl mx-auto text-center mt-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#0F766E]">{HOMEPAGE.hero.eyebrow}</p>
            <ScrambleHeadline
              line1="AI that helps the public sector"
              line2Phrases={[
                "build future-proof services.",
                "adopt AI with trust.",
                "unlock its data's potential.",
              ]}
              scrambleMs={3720}
              holdMs={2600}
            />


            <p className="mt-5 text-lg text-slate-700 leading-relaxed max-w-2xl mx-auto">{HOMEPAGE.hero.subhead}</p>
            <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-2xl mx-auto whitespace-pre-wrap">{HOMEPAGE.hero.body}</p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
              <SignInButton mode="modal">
                <button className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-[#0F766E] hover:bg-[#065F46] text-white text-sm font-semibold transition-colors">
                  {HOMEPAGE.hero.ctaLabel} <ArrowRight className="h-4 w-4" />
                </button>
              </SignInButton>
              <a href="#platform" className="inline-flex items-center justify-center h-12 px-6 rounded-full border border-slate-300 text-slate-800 hover:border-[#0F766E] hover:text-[#0F766E] text-sm font-semibold transition-colors">
                See how it works
              </a>
            </div>
            <p className="mt-5 text-sm text-slate-500">{HOMEPAGE.hero.proofLine}</p>
          </div>
          <div className="mt-12 lg:mt-16 -mx-4 sm:-mx-6 lg:mx-0">
            <video
              src={heroVideoAsset.url}
              autoPlay
              muted
              loop
              playsInline
              controls
              className="w-full h-auto rounded-none lg:rounded-2xl lg:border lg:border-slate-200 lg:shadow-sm"
            />
            <p className="mt-3 text-xs text-slate-500 text-center">{HOMEPAGE.hero.videoCaption}</p>
          </div>
        </div>

      </section>

      {/* ── Problem ───────────────────────────────────────────────────── */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
        <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">{HOMEPAGE.problem.heading}</h2>
        <div className="mt-6 space-y-4 text-base sm:text-lg text-slate-700 leading-relaxed">
          {HOMEPAGE.problem.body.map((p, i) => <p key={i}>{p}</p>)}
        </div>
      </section>

      {/* ── Comparison ────────────────────────────────────────────────── */}
      <section className="bg-slate-50 border-y border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 lg:py-20">
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight text-center whitespace-pre-line">
            {HOMEPAGE.comparison.heading}
          </h2>
          <div className="mt-10 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="grid grid-cols-2 bg-slate-100 border-b border-slate-200 text-xs sm:text-sm font-semibold uppercase tracking-wider">
              <div className="p-4 sm:p-5 text-slate-600">TRADITIONAL SYSTEMS</div>
              <div className="p-4 sm:p-5 text-[#0F766E] border-l border-slate-200">MADE TECH AUTONOMY</div>
            </div>
            <div className="divide-y divide-slate-200">
              {HOMEPAGE.comparison.rows.map((r, i) => (
                <div key={i} className="grid grid-cols-2 text-sm sm:text-base">
                  <div className="p-4 sm:p-5 text-slate-700">{r.saas}</div>
                  <div className="p-4 sm:p-5 text-slate-900 border-l border-slate-200 font-medium">{r.aps}</div>
                </div>
              ))}
            </div>
          </div>
          <p className="mt-8 text-center text-lg font-semibold text-slate-900">{HOMEPAGE.comparison.summary}</p>
          <div className="mt-10 max-w-4xl mx-auto">
            <img
              src={saasToAutonomousAsset.url}
              alt="Traditional case management on the left transitioning to Autonomous Public Services on the right."
              className="w-full h-auto rounded-2xl border border-slate-200 shadow-sm"
            />

          </div>
        </div>
      </section>

      {/* ── How it works ──────────────────────────────────────────────── */}
      <section id="platform" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-24">
        <div className="max-w-3xl">
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight whitespace-pre-line">{HOMEPAGE.howItWorks.heading}</h2>
        </div>
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {HOMEPAGE.howItWorks.cards.map((c) => (
            <div key={c.title} className="rounded-2xl border border-slate-200 bg-white p-6 hover:border-[#0F766E]/40 hover:shadow-sm transition-all">
              <div className="w-10 h-10 rounded-xl bg-[#0F766E]/10 text-[#0F766E] flex items-center justify-center mb-4">
                <Check className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">{c.title}</h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">{c.body}</p>
            </div>
          ))}
        </div>
        <div className="mt-12 max-w-5xl mx-auto">
          <img
            src={agentFlowsAsset.url}
            alt="A resident conversation flowing into governed procedures, connectors, evidence handling and human review."
            className="w-full h-auto rounded-2xl border border-slate-200 shadow-sm"
          />

        </div>
      </section>

      {/* ── Platform lifecycle ────────────────────────────────────────── */}
      <section className="bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-24">
          <div className="max-w-3xl">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">{HOMEPAGE.lifecycle.heading}</h2>
          </div>
          <div className="mt-10 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {HOMEPAGE.lifecycle.cards.map((c, i) => (
              <div key={c.title} className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-[#0F766E]/40 transition-colors">
                <div className="text-xs font-semibold text-[#0F766E]">Step {i + 1}</div>
                <h3 className="mt-1 text-base font-semibold text-slate-900">{c.title}</h3>
                <p className="mt-2 text-xs text-slate-600 leading-relaxed">{c.body}</p>
              </div>
            ))}
          </div>
          <div className="mt-12 max-w-5xl mx-auto">
            <img
              src={platformLifecycleAsset.url}
              alt="Autonomy OS lifecycle: Train, Canvas, Test, Publish, Monitor, Understand."
              className="w-full h-auto rounded-2xl border border-slate-200 shadow-sm bg-white"
            />
          </div>
        </div>
      </section>

      {/* ── Use cases ─────────────────────────────────────────────────── */}
      <section id="use-cases" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-24">
        <div className="max-w-3xl">
          <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">{HOMEPAGE.useCases.heading}</h2>
        </div>
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {USE_CASE_LIST.map((u) => (
            <Link
              key={u.slug}
              to={`/use-cases/${u.slug}`}
              className="group rounded-2xl border border-slate-200 bg-white p-6 hover:border-[#0F766E]/50 hover:shadow-md transition-all flex flex-col"
            >
              <div className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">Use case</div>
              <h3 className="mt-2 text-xl font-semibold text-slate-900">{u.sector}</h3>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed flex-1">{u.hero.subhead}</p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E]">
                Explore <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ── Why Made Tech ─────────────────────────────────────────────── */}
      <section id="why-made-tech" className="bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-24 grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">{HOMEPAGE.whyMadeTech.heading}</h2>
            <div className="mt-6 space-y-4 text-base text-slate-700 leading-relaxed">
              {HOMEPAGE.whyMadeTech.body.map((p, i) => <p key={i}>{p}</p>)}
            </div>
            <div className="mt-8">
              <img
                src={whyMadeTechAsset.url}
                alt="Made Tech public sector capabilities: UK expertise, sovereign architecture, accountability, safeguarding and more."
                className="w-full h-auto rounded-2xl border border-slate-200 shadow-sm bg-white"
              />
            </div>
          </div>
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 self-start">
            {HOMEPAGE.whyMadeTech.trustCards.map((t) => (
              <div key={t.title} className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <h3 className="text-base font-semibold text-slate-900">{t.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{t.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Closing CTA ───────────────────────────────────────────────── */}
      <section className="relative bg-slate-900 text-white overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${londonSkylineAsset.url})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#0F766E]/70 to-[#065F46]/80" />
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 py-16 lg:py-20 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-white whitespace-pre-line">{HOMEPAGE.closingCta.heading}</h2>
          <p className="mt-4 text-lg text-white/85 max-w-2xl mx-auto whitespace-pre-line">{HOMEPAGE.closingCta.body}</p>
          <div className="mt-8">
            <SignInButton mode="modal">
              <button className="inline-flex items-center justify-center gap-2 h-12 px-8 rounded-full bg-white text-[#065F46] hover:bg-slate-100 text-sm font-semibold transition-colors">
                {HOMEPAGE.closingCta.ctaLabel} <ArrowRight className="h-4 w-4" />
              </button>
            </SignInButton>
          </div>
        </div>
      </section>
    </MadeTechLayout>
  );
}
