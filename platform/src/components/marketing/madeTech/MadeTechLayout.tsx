import { Helmet } from 'react-helmet-async';
import type { ReactNode } from 'react';
import { MadeTechHeader } from './MadeTechHeader';
import { MadeTechFooter } from './MadeTechFooter';

/**
 * Marketing shell for every Made Tech Autonomy public page.
 * Owns per-page SEO/OG tags via Helmet, applies the [data-surface="made-tech"]
 * root marker so scoped tokens in index.css (green accent, white canvas)
 * override the app's default aurora/purple treatment.
 */
export function MadeTechLayout({
  meta,
  children,
}: {
  meta: { title: string; description: string; canonical: string; ogImage?: string };
  children: ReactNode;
}) {
  return (
    <div data-surface="made-tech" className="min-h-screen flex flex-col bg-white text-slate-900">
      <Helmet>
        <title>{meta.title}</title>
        <meta name="description" content={meta.description} />
        <link rel="canonical" href={meta.canonical} />
        <meta property="og:title" content={meta.title} />
        <meta property="og:description" content={meta.description} />
        <meta property="og:url" content={meta.canonical} />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={meta.title} />
        <meta name="twitter:description" content={meta.description} />
        {meta.ogImage && <meta property="og:image" content={meta.ogImage} />}
      </Helmet>
      <MadeTechHeader />
      <main className="flex-1">{children}</main>
      <MadeTechFooter />
    </div>
  );
}
