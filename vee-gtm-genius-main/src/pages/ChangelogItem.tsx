import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Clock } from "@/components/icons/ds";
import SEO from '@/components/SEO';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { CHANGELOG_DATA, MONTH_HERO_IMAGES } from './ChangelogMonth';
import { renderMarkdown } from '@/lib/renderMarkdown';

export default function ChangelogItem() {
  const { month, slug } = useParams<{ month: string; slug: string }>();

  const monthData = month ? CHANGELOG_DATA[month] : undefined;
  const entry = monthData?.entries.find((e) => e.slug === slug);
  const heroImage = month ? MONTH_HERO_IMAGES[month] : undefined;

  if (!monthData || !entry) {
    return (
      <div className="min-h-screen bg-background font-jakarta flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Release note not found</h1>
          <Link to="/horizons" className="text-primary hover:underline text-sm">← Back to Horizons</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background font-jakarta antialiased">
      <SEO title={`${entry.title} — Vee`} description={entry.description} />
      <PublicHeader />

      {/* ── Full-width galaxy hero with title overlaid ────────────────────── */}
      <div data-header-theme="dark" className="relative w-full overflow-hidden" style={{ height: '60vh', minHeight: 360 }}>
        {/* Month's galaxy image as full-bleed background */}
        {heroImage && (
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `url(${heroImage})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
            }}
            aria-hidden="true"
          />
        )}
        {/* Fallback dark base if image is missing */}
        {!heroImage && (
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(135deg, #0c0c1d 0%, #0c0c1d 100%)' }}
            aria-hidden="true"
          />
        )}
        {/* Darkening veil — solid base layer for guaranteed legibility */}
        <div
          className="absolute inset-0"
          style={{ background: 'rgba(12, 12, 29, 0.55)' }}
          aria-hidden="true"
        />
        {/* Vertical gradient — stronger contrast near the byline at the bottom */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to bottom, rgba(45,27,110,0.25) 0%, rgba(12,12,29,0.10) 35%, rgba(12,12,29,0.55) 80%, rgba(12,12,29,0.80) 100%)',
          }}
          aria-hidden="true"
        />
        {/* Brand accent — radial bloom from top-right */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse at 85% 15%, rgba(89,76,232,0.22) 0%, rgba(89,76,232,0) 55%)',
          }}
          aria-hidden="true"
        />

        {/* Text — centered */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 sm:px-10 max-w-4xl mx-auto w-full">
          {/* Breadcrumb */}
          <p className="text-corp-violet-white/75 text-xs uppercase tracking-widest font-semibold mb-4">
            Now&nbsp;/&nbsp;{monthData.label}
          </p>
          {/* Tag */}
          {entry.tag && (
            <span className="inline-block text-[10px] font-bold uppercase tracking-widest text-white bg-[#594CE8] border border-[#594CE8]/60 px-2.5 py-1 rounded-ds-4 mb-4 shadow-[0_2px_8px_rgba(89,76,232,0.35)]">
              {entry.tag}
            </span>
          )}
          {/* Title */}
          <h1
            className="text-3xl sm:text-4xl lg:text-5xl font-bold text-corp-violet-white leading-tight max-w-3xl"
            style={{ textShadow: '0 2px 24px rgba(12, 12, 29, 0.55)' }}
          >
            {entry.title}
          </h1>
          {/* Author + reading time */}
          <div className="flex items-center justify-center gap-2.5 mt-6 text-corp-violet-white/85 text-sm">
            <span className="flex items-center justify-center w-7 h-7 rounded-full bg-white/20 backdrop-blur-sm text-corp-violet-white text-xs font-bold shrink-0">
              {(entry.author ?? 'John McMahon').split(' ').map(n => n[0]).join('')}
            </span>
            <a
              href={entry.authorLinkedIn ?? 'https://www.linkedin.com/in/johnmcmahon2/'}
              target="_blank"
              rel="noopener noreferrer"
              className="text-corp-violet-white hover:text-white transition-colors font-medium"
            >
              {entry.author ?? 'John McMahon'}
            </a>
            <span className="text-corp-violet-white/60">·</span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {entry.readTime ?? 2} min read
            </span>
          </div>
        </div>
      </div>

      {/* ── Content ──────────────────────────────────────────────────────── */}
      <div data-header-theme="light" className="max-w-3xl mx-auto px-4 sm:px-6 pt-12 pb-20">
        <Link
          to={`/changelog/${month}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-10"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {monthData.label}
        </Link>

        {entry.content ? (
          <div className="prose prose-neutral dark:prose-invert max-w-none text-foreground prose-headings:text-foreground prose-headings:font-bold prose-p:text-muted-foreground prose-p:leading-relaxed prose-li:text-muted-foreground prose-strong:text-foreground prose-h2:text-xl prose-h2:mt-10 prose-h2:mb-4 prose-h3:text-lg prose-h3:mt-8 prose-h3:mb-3">
            {renderMarkdown(entry.content)}
          </div>
        ) : (
          <p className="text-base sm:text-lg text-foreground leading-relaxed">
            {entry.description}
          </p>
        )}
      </div>
    </div>
  );
}
