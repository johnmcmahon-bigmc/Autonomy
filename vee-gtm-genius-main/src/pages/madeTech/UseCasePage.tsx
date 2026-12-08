import { Link, useParams, Navigate } from 'react-router-dom';
import { SignInButton } from '@clerk/clerk-react';
import { ShieldCheck, Sparkles } from 'lucide-react';
import { ArrowRight, Target } from '@/components/icons/ds';
import { MadeTechLayout } from '@/components/marketing/madeTech/MadeTechLayout';
import { ImagePlaceholder } from '@/components/marketing/madeTech/ImagePlaceholder';
import { USE_CASE_PAGES, USE_CASE_LIST } from '@/data/publicServicesSite/useCases';
import type { UseCaseSlug } from '@/data/publicServicesSite/navigation';

export default function UseCasePage() {
  const { sector } = useParams<{ sector: UseCaseSlug }>();
  const page = sector ? USE_CASE_PAGES[sector as UseCaseSlug] : undefined;
  if (!page) return <Navigate to="/" replace />;

  const others = USE_CASE_LIST.filter((u) => u.slug !== page.slug);

  return (
    <MadeTechLayout meta={page.meta}>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-[#0F766E]/[0.06] via-white to-white pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-14 pb-12 lg:pt-20 lg:pb-16 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#0F766E]">{page.eyebrow} · {page.sector}</p>
            <h1 className="mt-3 text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.08]">
              {page.hero.headline}
            </h1>
            <p className="mt-5 text-lg text-slate-700 leading-relaxed max-w-xl">{page.hero.subhead}</p>
            <div className="mt-8">
              <SignInButton mode="modal">
                <button className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-[#0F766E] hover:bg-[#065F46] text-white text-sm font-semibold transition-colors">
                  Sign in <ArrowRight className="h-4 w-4" />
                </button>
              </SignInButton>
            </div>
          </div>
          <div className="lg:col-span-6">
            <ImagePlaceholder slot={page.heroImageSlot} />
          </div>
        </div>
      </section>

      {/* Problem */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-14 lg:py-20">
        <h2 className="text-3xl font-bold text-slate-900 tracking-tight">The sector problem</h2>
        <p className="mt-5 text-lg text-slate-700 leading-relaxed">{page.problem}</p>
      </section>

      {/* What Autonomy does */}
      <section className="bg-slate-50 border-y border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14 lg:py-20">
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">What Made Tech Autonomy does here</h2>
          <p className="mt-5 text-lg text-slate-700 leading-relaxed">{page.autonomy}</p>
          <p className="mt-8 text-base text-slate-600 italic max-w-3xl">
            Traditional systems help teams record, track and manage service activity. Made Tech Autonomy helps execute the service journey: understanding intent, collecting evidence, applying policy, updating systems, keeping people informed and escalating where judgement is needed.
          </p>
        </div>
      </section>

      {/* Routines + Lighthouses */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-20 grid lg:grid-cols-2 gap-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2 text-[#0F766E]">
            <Sparkles className="h-5 w-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">Example service routines</span>
          </div>
          <ul className="mt-5 space-y-2.5">
            {page.routines.map((r) => (
              <li key={r} className="flex items-start gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#0F766E] shrink-0" />
                <span className="text-slate-800">{r}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-2 text-[#0F766E]">
            <Target className="h-5 w-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">First lighthouse opportunities</span>
          </div>
          <ul className="mt-5 space-y-2.5">
            {page.lighthouses.map((r) => (
              <li key={r} className="flex items-start gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#0F766E] shrink-0" />
                <span className="text-slate-800">{r}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Governance */}
      <section className="bg-slate-50 border-y border-slate-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14 lg:py-20">
          <div className="flex items-center gap-2 text-[#0F766E]">
            <ShieldCheck className="h-5 w-5" />
            <span className="text-xs font-semibold uppercase tracking-wider">Governance and assurance</span>
          </div>
          <h2 className="mt-3 text-3xl font-bold text-slate-900 tracking-tight">Human accountability by design</h2>
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {page.governancePoints.map((g) => (
              <div key={g} className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800">
                {g}
              </div>
            ))}
          </div>
          {page.governanceNote && (
            <p className="mt-6 text-sm text-slate-600 italic">{page.governanceNote}</p>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-gradient-to-br from-[#0F766E] to-[#065F46] text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 lg:py-20 text-center">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">Ready to see it in your sector?</h2>
          <p className="mt-4 text-lg text-white/85">Sign in to explore the {page.sector.toLowerCase()} workspace.</p>
          <div className="mt-8">
            <SignInButton mode="modal">
              <button className="inline-flex items-center justify-center gap-2 h-12 px-8 rounded-full bg-white text-[#065F46] hover:bg-slate-100 text-sm font-semibold transition-colors">
                Sign in <ArrowRight className="h-4 w-4" />
              </button>
            </SignInButton>
          </div>
        </div>
      </section>

      {/* Other use cases */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-16">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">Other sectors</h3>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {others.map((u) => (
            <Link key={u.slug} to={`/use-cases/${u.slug}`} className="group rounded-xl border border-slate-200 bg-white p-4 hover:border-[#0F766E]/50 transition-all">
              <div className="text-xs font-semibold text-[#0F766E]">Use case</div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-base font-semibold text-slate-900">{u.sector}</span>
                <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-[#0F766E] group-hover:translate-x-0.5 transition-all" />
              </div>
            </Link>
          ))}
        </div>
      </section>
    </MadeTechLayout>
  );
}
